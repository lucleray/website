import * as THREE from 'three'
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js'
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// How a piece is shown: as a line drawing, as a drawing with colors, or as
// the real object, built from photos.
export type Style = 'drawn' | 'color' | 'photo'

// what covers a part of the real object: a photo, or one color
export interface Surface {
  photo?: string
  // for a photo taken on a light background: drops that background
  cutout?: boolean
  // for the photo of a material: it repeats over the part
  tiled?: boolean
  // Whether the photo takes the light, like a plain color does. Without it,
  // it shows just as it was taken.
  lit?: boolean
  // for what shines by itself, like a screen: the light does not change it
  glow?: boolean
  color?: string
}

// what bends in the wind: the point it bends around, and a number that
// makes it move a little differently from the other parts
export interface Sway {
  pivot: THREE.Vector3
  phase: number
}

// what a piece is made with
export interface Materials {
  // the color of the background: it hides what is behind the piece
  fill: THREE.Material
  // the colors of the piece itself, when the drawing is colored
  paint: THREE.Material
  line: LineMaterial
  photo(surface: Surface): THREE.Material
  solid(color: string, glow: boolean): THREE.Material
}

// the outline of a prism
interface Ring {
  points: THREE.Vector2[]
  normals: THREE.Vector2[]
  z0: number
  z1: number
  matrix: THREE.Matrix4
  inverse: THREE.Matrix4
  smooth: number[]
}

// below this angle between two sides, the corner counts as part of a curve
const SMOOTH = Math.cos((30 * Math.PI) / 180)
// how a line is drawn by hand: in short steps, never quite straight, and a
// little too far past the corners. In pixels.
const HAND = { step: 8, shake: 1, past: 2.5 }

// where the light comes from, for the colors: above, a little to the front
const LIGHT = new THREE.Vector3(-0.35, 0.8, 0.5).normalize()

const local = new THREE.Vector3()
const normal = new THREE.Vector3()
const eye = new THREE.Vector3()
const start = new THREE.Vector3()
const end = new THREE.Vector3()
let sketches = 0

// A rigid piece of line art: extruded outlines ("prisms") filled with the
// background color so they hide what is behind them, and drawn with lines
// that look like they were made by hand.
export class Sketch {
  // convex hulls (x, y, z triplets) the piece collides with
  hulls: Float32Array[] = []
  object = new THREE.Group()

  // how heavy each hull is next to the other ones (1 when not said), and
  // how heavy what is added next is
  densities: number[] = []
  density = 1

  // where the light of the piece comes from, when it is a lamp
  light: THREE.Vector3 | null = null

  // the color of what is added next, when the drawing is colored: without
  // one, it keeps the color of the background
  paint: string | null = null

  private plain: THREE.BufferGeometry[] = []
  private painted: THREE.BufferGeometry[] = []
  private solids: {
    geometry: THREE.BufferGeometry
    surface: Surface
    sway?: Sway
  }[] = []
  private swaying: { part: THREE.Mesh; phase: number }[] = []
  private materials?: Materials
  private fills: THREE.Mesh[] = []
  private paintedFill?: THREE.Mesh
  private drawing: THREE.Object3D[] = []
  private photo?: THREE.Group
  private segments: number[] = []
  // the lines that stay when the piece is shown as the real object
  private kept: number[] = []
  private into = this.segments
  private rings: Ring[] = []
  private lines?: LineSegmentsGeometry
  private seed = ++sketches * 7919

  prism(
    contour: THREE.Vector2[],
    z0: number,
    z1: number,
    matrix = new THREE.Matrix4(),
  ) {
    // counterclockwise, so that the right of each side is the outside
    const points = contour.slice()
    if (THREE.ShapeUtils.area(points) < 0) points.reverse()
    const count = points.length

    const fill = new THREE.ExtrudeGeometry(new THREE.Shape(points), {
      depth: z1 - z0,
      bevelEnabled: false,
    })
    fill.translate(0, 0, z0)
    fill.applyMatrix4(matrix)
    if (this.paint) {
      tint(fill, this.paint, true)
      this.painted.push(fill)
    } else {
      this.plain.push(fill)
    }

    const corner = (i: number, z: number) =>
      new THREE.Vector3(points[i].x, points[i].y, z).applyMatrix4(matrix)
    const normals = points.map((point, i) => {
      const next = points[(i + 1) % count]
      return new THREE.Vector2(next.y - point.y, point.x - next.x).normalize()
    })

    this.stroke(
      points.map((_, i) => corner(i, z0)),
      true,
    )
    this.stroke(
      points.map((_, i) => corner(i, z1)),
      true,
    )

    const smooth: number[] = []
    const hull: number[] = []
    for (let i = 0; i < count; i++) {
      if (normals[(i + count - 1) % count].dot(normals[i]) < SMOOTH) {
        this.stroke([corner(i, z0), corner(i, z1)])
      } else {
        smooth.push(i)
      }
      hull.push(...corner(i, z0).toArray(), ...corner(i, z1).toArray())
    }

    this.densities[this.hulls.length] = this.density
    this.hulls.push(new Float32Array(hull))
    if (smooth.length > 0) {
      const inverse = matrix.clone().invert()
      this.rings.push({ points, normals, z0, z1, matrix, inverse, smooth })
    }
  }

  // A patch of color laid on a surface, given by its corners. It only shows
  // when the drawing is colored.
  patch(points: THREE.Vector3[], color: string) {
    const positions: number[] = []
    for (let i = 1; i < points.length - 1; i++) {
      positions.push(
        ...points[0].toArray(),
        ...points[i].toArray(),
        ...points[i + 1].toArray(),
      )
    }
    const count = positions.length / 3
    const patch = new THREE.BufferGeometry()
    patch.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(positions, 3),
    )
    patch.setAttribute(
      'uv',
      new THREE.BufferAttribute(new Float32Array(count * 2), 2),
    )
    patch.computeVertexNormals()
    tint(patch, color, false)
    this.painted.push(patch)
  }

  // A part of the real object, in the shape of `geometry`. When the piece is
  // shown as a photo, these parts replace its drawing.
  solid(geometry: THREE.BufferGeometry, surface: Surface, sway?: Sway) {
    this.solids.push({ geometry, surface, sway })
  }

  // A photo stretched between four corners, given clockwise from the top
  // left of the photo, as a part of the real object. `crop` removes the
  // margins of the photo.
  picture(src: string, corners: THREE.Vector3[], crop = 0) {
    const quad = new THREE.BufferGeometry()
    quad.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        corners.reduce((all, corner) => all.concat(corner.toArray()), []),
        3,
      ),
    )
    quad.setAttribute(
      'uv',
      new THREE.Float32BufferAttribute(
        [crop, 1 - crop, 1 - crop, 1 - crop, 1 - crop, crop, crop, crop],
        2,
      ),
    )
    quad.setIndex([0, 3, 2, 0, 2, 1])
    this.solid(quad, { photo: src })
  }

  // A line that is only drawn: it hides nothing and touches nothing. A line
  // that is `kept` stays there when the piece is shown as the real object.
  line(points: THREE.Vector3[], closed = false, kept = false) {
    this.into = kept ? this.kept : this.segments
    this.stroke(points, closed)
    this.into = this.segments
  }

  build(materials: Materials) {
    this.materials = materials
    if (this.plain.length > 0) {
      this.fills.push(
        new THREE.Mesh(mergeGeometries(this.plain), materials.fill),
      )
    }
    if (this.painted.length > 0) {
      this.paintedFill = new THREE.Mesh(
        mergeGeometries(this.painted),
        materials.fill,
      )
      this.fills.push(this.paintedFill)
    }
    this.plain.concat(this.painted).forEach((geometry) => geometry.dispose())

    // room at the end for the lines that depend on the point of view
    const spare = this.rings.reduce((sum, ring) => sum + ring.smooth.length, 0)
    const positions = new Float32Array(this.segments.length + spare * 6)
    positions.set(this.segments)

    this.lines = new LineSegmentsGeometry()
    this.lines.setPositions(positions)
    this.lines.instanceCount = this.segments.length / 6

    const lines = new LineSegments2(this.lines, materials.line)
    lines.frustumCulled = false

    this.drawing = (this.fills as THREE.Object3D[]).concat(lines)
    this.drawing.forEach((part) => this.object.add(part))

    if (this.kept.length > 0) {
      const geometry = new LineSegmentsGeometry()
      geometry.setPositions(this.kept)
      const kept = new LineSegments2(geometry, materials.line)
      kept.frustumCulled = false
      this.object.add(kept)
    }

    if (this.solids.length > 0) {
      this.photo = new THREE.Group()
      this.photo.visible = false
      this.solids.forEach(({ geometry, surface, sway }) => {
        const material = surface.photo
          ? materials.photo(surface)
          : materials.solid(surface.color, Boolean(surface.glow))
        const part = new THREE.Mesh(geometry, material)
        part.castShadow = part.receiveShadow = true
        if (sway) {
          // it turns around its pivot
          geometry.translate(-sway.pivot.x, -sway.pivot.y, -sway.pivot.z)
          part.position.copy(sway.pivot)
          this.swaying.push({ part, phase: sway.phase })
        }
        this.photo.add(part)
      })
      this.object.add(this.photo)
    }

    return this.object
  }

  // whether the piece is shown as a drawing, and so needs its lines
  get drawn() {
    return !this.photo || !this.photo.visible
  }

  look(style: Style) {
    // a piece that was not built as a real object stays a colored drawing
    const photo = style === 'photo' && Boolean(this.photo)
    if (this.paintedFill) {
      this.paintedFill.material =
        style === 'drawn' ? this.materials.fill : this.materials.paint
    }
    if (this.photo) this.photo.visible = photo
    this.drawing.forEach((part) => {
      part.visible = !photo
    })
  }

  // Moves what bends in the wind, slowly: `gust` is how strong it blows,
  // from 0 to 1, and `push` which way, from -1 (to the left) to 1. Says
  // whether anything moved.
  sway(time: number, gust: number, push: number) {
    if (!this.photo || !this.photo.visible) return false
    this.swaying.forEach(({ part, phase }) => {
      part.rotation.set(
        gust * 0.06 * Math.sin(time * 0.9 + phase * 1.7),
        0,
        -push * 0.07 + gust * 0.07 * Math.sin(time * 1.2 + phase),
      )
    })
    return this.swaying.length > 0
  }

  // makes a box as large as needed to hold the piece
  bounds(box: THREE.Box3) {
    this.fills.forEach((fill) => box.expandByObject(fill))
  }

  // Curved sides have no edge to draw: their outline is where the surface
  // turns away from the eye, which changes as the piece or the camera moves.
  outline(camera: THREE.Vector3) {
    if (!this.lines || this.rings.length === 0) return

    const buffer = (
      this.lines.attributes.instanceStart as THREE.InterleavedBufferAttribute
    ).data
    const array = buffer.array as Float32Array
    let offset = this.segments.length

    this.object.worldToLocal(local.copy(camera))

    this.rings.forEach((ring) => {
      eye.copy(local).applyMatrix4(ring.inverse)
      const count = ring.points.length

      ring.smooth.forEach((i) => {
        const point = ring.points[i]
        const before = ring.normals[(i + count - 1) % count]
        const after = ring.normals[i]
        const x = eye.x - point.x
        const y = eye.y - point.y
        if (before.x * x + before.y * y > 0 === after.x * x + after.y * y > 0) {
          return
        }

        start.set(point.x, point.y, ring.z0).applyMatrix4(ring.matrix)
        end.set(point.x, point.y, ring.z1).applyMatrix4(ring.matrix)
        start.toArray(array, offset)
        end.toArray(array, offset + 3)
        offset += 6
      })
    })

    buffer.needsUpdate = true
    this.lines.instanceCount = offset / 6
  }

  // Draws through the points: every sharp corner starts a new pen stroke.
  private stroke(points: THREE.Vector3[], closed = false) {
    const count = points.length
    if (count < 2) return

    const sharp = (i: number) => {
      const before = points[(i + count - 1) % count]
      const after = points[(i + 1) % count]
      const a = points[i].clone().sub(before).normalize()
      return a.dot(after.clone().sub(points[i]).normalize()) < SMOOTH
    }

    // a closed outline starts at one of its corners, if it has any
    let first = 0
    if (closed) {
      for (let i = 0; i < count; i++) {
        if (sharp(i)) {
          first = i
          break
        }
      }
    }

    let run = [points[first]]
    const last = closed ? count : count - 1
    for (let k = 1; k <= last; k++) {
      const i = (first + k) % count
      run.push(points[i])
      if (k < last && sharp(i)) {
        this.draw(run)
        run = [points[i]]
      }
    }
    this.draw(run)
  }

  // one pen stroke
  private draw(run: THREE.Vector3[]) {
    const waves = [0, 1, 2].map(() => ({
      phase: this.random() * Math.PI * 2,
      rate: (Math.PI * 2) / (45 + this.random() * 65),
    }))
    const shaken = (point: THREE.Vector3, at: number) =>
      new THREE.Vector3(
        point.x + HAND.shake * Math.sin(at * waves[0].rate + waves[0].phase),
        point.y + HAND.shake * Math.sin(at * waves[1].rate + waves[1].phase),
        point.z + HAND.shake * Math.sin(at * waves[2].rate + waves[2].phase),
      )

    let total = 0
    for (let i = 1; i < run.length; i++) total += run[i].distanceTo(run[i - 1])

    const points = run.slice()
    if (total > 30) {
      const n = points.length - 1
      points[0] = points[0]
        .clone()
        .addScaledVector(
          points[0].clone().sub(points[1]).normalize(),
          this.random() * HAND.past,
        )
      points[n] = points[n].clone().addScaledVector(
        points[n]
          .clone()
          .sub(points[n - 1])
          .normalize(),
        this.random() * HAND.past,
      )
    }

    let at = 0
    let previous = shaken(points[0], 0)
    for (let i = 1; i < points.length; i++) {
      const length = points[i].distanceTo(points[i - 1])
      const steps = Math.max(1, Math.ceil(length / HAND.step))
      for (let step = 1; step <= steps; step++) {
        const point = points[i - 1].clone().lerp(points[i], step / steps)
        const next = shaken(point, at + (length * step) / steps)
        this.into.push(
          previous.x,
          previous.y,
          previous.z,
          next.x,
          next.y,
          next.z,
        )
        previous = next
      }
      at += length
    }
  }

  // always the same numbers for the same piece, so it is drawn the same way
  private random() {
    this.seed = (this.seed + 0x6d2b79f5) | 0
    let t = Math.imul(this.seed ^ (this.seed >>> 15), 1 | this.seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Gives a color to a surface, a little darker where it turns away from the
// light.
function tint(geometry: THREE.BufferGeometry, color: string, shaded: boolean) {
  const { r, g, b } = new THREE.Color(color)
  const normals = geometry.attributes.normal
  const colors = new Float32Array(normals.count * 3)
  for (let i = 0; i < normals.count; i++) {
    const facing = Math.max(
      0,
      normal.fromBufferAttribute(normals, i).dot(LIGHT),
    )
    const light = shaded ? 0.72 + 0.28 * facing : 1
    colors.set([r * light, g * light, b * light], i * 3)
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
}
