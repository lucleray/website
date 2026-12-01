import * as THREE from 'three'
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js'
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

interface Prism {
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

const local = new THREE.Vector3()
const eye = new THREE.Vector3()
const start = new THREE.Vector3()
const end = new THREE.Vector3()

// A rigid piece of line art: extruded outlines ("prisms") filled with the
// background color so they hide what is behind them, and drawn with lines.
export class Sketch {
  // convex hulls (x, y, z triplets) the piece collides with
  hulls: Float32Array[] = []
  object = new THREE.Group()

  private fills: THREE.BufferGeometry[] = []
  private segments: number[] = []
  private prisms: Prism[] = []
  private lines?: LineSegmentsGeometry

  prism(
    contour: THREE.Vector2[],
    z0: number,
    z1: number,
    matrix = new THREE.Matrix4(),
    solid = true,
  ) {
    const points = contour.slice()
    if (THREE.ShapeUtils.area(points) < 0) points.reverse()

    const count = points.length
    const normals = points.map((point, i) => {
      const next = points[(i + 1) % count]
      return new THREE.Vector2(next.y - point.y, point.x - next.x).normalize()
    })

    const fill = new THREE.ExtrudeGeometry(new THREE.Shape(points), {
      depth: z1 - z0,
      bevelEnabled: false,
    })
    fill.translate(0, 0, z0)
    fill.applyMatrix4(matrix)
    this.fills.push(fill)

    const corner = (i: number, z: number) =>
      new THREE.Vector3(points[i].x, points[i].y, z).applyMatrix4(matrix)

    const smooth: number[] = []
    const hull: number[] = []
    for (let i = 0; i < count; i++) {
      const next = (i + 1) % count
      this.segment(corner(i, z0), corner(next, z0))
      this.segment(corner(i, z1), corner(next, z1))
      if (normals[(i + count - 1) % count].dot(normals[i]) < SMOOTH) {
        this.segment(corner(i, z0), corner(i, z1))
      } else {
        smooth.push(i)
      }
      hull.push(...corner(i, z0).toArray(), ...corner(i, z1).toArray())
    }

    if (solid) this.hulls.push(new Float32Array(hull))
    if (smooth.length > 0) {
      const inverse = matrix.clone().invert()
      this.prisms.push({ points, normals, z0, z1, matrix, inverse, smooth })
    }
  }

  line(points: THREE.Vector3[], closed = false) {
    const count = closed ? points.length : points.length - 1
    for (let i = 0; i < count; i++) {
      this.segment(points[i], points[(i + 1) % points.length])
    }
  }

  build(fill: THREE.Material, line: LineMaterial) {
    this.object.add(new THREE.Mesh(mergeGeometries(this.fills), fill))
    this.fills.forEach((geometry) => geometry.dispose())

    // room at the end for the lines that depend on the point of view
    const spare = this.prisms.reduce(
      (sum, prism) => sum + prism.smooth.length,
      0,
    )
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
    if (!this.lines || this.prisms.length === 0) return

    const buffer = (
      this.lines.attributes.instanceStart as THREE.InterleavedBufferAttribute
    ).data
    const array = buffer.array as Float32Array
    let offset = this.segments.length

    this.object.worldToLocal(local.copy(camera))

    this.prisms.forEach((prism) => {
      eye.copy(local).applyMatrix4(prism.inverse)
      const count = prism.points.length

      prism.smooth.forEach((i) => {
        const point = prism.points[i]
        const before = prism.normals[(i + count - 1) % count]
        const after = prism.normals[i]
        const x = eye.x - point.x
        const y = eye.y - point.y
        if (before.x * x + before.y * y > 0 === after.x * x + after.y * y > 0) {
          return
        }

        start.set(point.x, point.y, prism.z0).applyMatrix4(prism.matrix)
        end.set(point.x, point.y, prism.z1).applyMatrix4(prism.matrix)
        start.toArray(array, offset)
        end.toArray(array, offset + 3)
        offset += 6
      })
    })

    buffer.needsUpdate = true
    this.lines.instanceCount = offset / 6
  }

  private segment(a: THREE.Vector3, b: THREE.Vector3) {
    this.segments.push(a.x, a.y, a.z, b.x, b.y, b.z)
  }
}
