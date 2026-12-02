import * as THREE from 'three'
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js'
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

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

const local = new THREE.Vector3()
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

  private fills: THREE.BufferGeometry[] = []
  private segments: number[] = []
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
    this.fills.push(fill)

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

    this.hulls.push(new Float32Array(hull))
    if (smooth.length > 0) {
      const inverse = matrix.clone().invert()
      this.rings.push({ points, normals, z0, z1, matrix, inverse, smooth })
    }
  }

  // a line that is only drawn: it hides nothing and touches nothing
  line(points: THREE.Vector3[], closed = false) {
    this.stroke(points, closed)
  }

  build(fill: THREE.Material, line: LineMaterial) {
    this.object.add(new THREE.Mesh(mergeGeometries(this.fills), fill))
    this.fills.forEach((geometry) => geometry.dispose())

    // room at the end for the lines that depend on the point of view
    const spare = this.rings.reduce((sum, ring) => sum + ring.smooth.length, 0)
    const positions = new Float32Array(this.segments.length + spare * 6)
    positions.set(this.segments)

    this.lines = new LineSegmentsGeometry()
    this.lines.setPositions(positions)
    this.lines.instanceCount = this.segments.length / 6

    const lines = new LineSegments2(this.lines, line)
    lines.frustumCulled = false
    this.object.add(lines)

    return this.object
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
        this.segments.push(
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
