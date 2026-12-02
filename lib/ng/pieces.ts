import * as THREE from 'three'
import { Sketch } from './sketch'

export type Point = [number, number, number]
export type Flat = [number, number]

// one rigid body of a drawing, and where it goes in the drawing
export interface Piece {
  sketch: Sketch
  origin: THREE.Vector3
}

export interface Tools {
  sketch: Sketch
  at(x: number, y: number, z: number): THREE.Vector3
  // a box around (x, y, z), optionally tilted to the back
  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tilt?: number,
  ): THREE.Matrix4
  // a cylinder standing around (x, y, z)
  cylinder(
    x: number,
    y: number,
    z: number,
    radius: number,
    height: number,
  ): void
  // a flat shape facing the front, `depth` thick around `z`, optionally turned
  slab(points: Flat[], z: number, depth: number, turn?: THREE.Euler): void
  line(points: Point[], closed?: boolean): void
}

export function circle(x: number, y: number, radius: number, count = 24) {
  return arc(x, y, radius, 0, Math.PI * 2 * (1 - 1 / count), count - 1)
}

export function arc(
  x: number,
  y: number,
  radius: number,
  from: number,
  to: number,
  count = 10,
) {
  const points: Flat[] = []
  for (let i = 0; i <= count; i++) {
    const angle = from + ((to - from) * i) / count
    points.push([x + radius * Math.cos(angle), y + radius * Math.sin(angle)])
  }
  return points
}

export function rect(x0: number, y0: number, x1: number, y1: number): Flat[] {
  return [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ]
}

// a rectangle with round corners
export function rounded(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  radius: number,
) {
  const quarter = Math.PI / 2
  return arc(x1 - radius, y0 + radius, radius, -quarter, 0, 3).concat(
    arc(x1 - radius, y1 - radius, radius, 0, quarter, 3),
    arc(x0 + radius, y1 - radius, radius, quarter, quarter * 2, 3),
    arc(x0 + radius, y0 + radius, radius, quarter * 2, quarter * 3, 3),
  )
}

// a straight bar from a to b
export function limb(a: Flat, b: Flat, width: number): Flat[] {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1])
  const x = (((a[1] - b[1]) / length) * width) / 2
  const y = (((b[0] - a[0]) / length) * width) / 2
  return [
    [a[0] + x, a[1] + y],
    [a[0] - x, a[1] - y],
    [b[0] - x, b[1] - y],
    [b[0] + x, b[1] + y],
  ]
}

export function lift(points: Flat[], z: number): Point[] {
  return points.map(([x, y]) => [x, y, z])
}

// Drawings are described in their own unit: x goes right, y goes up and z
// comes to the front. `scale` is the size of that unit in pixels.
export function createPieces(scale: number) {
  const pieces: Piece[] = []

  function piece(origin: Point, build: (tools: Tools) => void) {
    const sketch = new Sketch()
    const at = (x: number, y: number, z: number) =>
      new THREE.Vector3(
        x - origin[0],
        y - origin[1],
        z - origin[2],
      ).multiplyScalar(scale)

    build({
      sketch,
      at,
      box(x, y, z, w, h, d, tilt = 0) {
        const matrix = new THREE.Matrix4()
          .makeRotationX(tilt)
          .setPosition(at(x, y, z))
        const a = (w * scale) / 2
        const b = (h * scale) / 2
        const contour = [
          [-a, -b],
          [a, -b],
          [a, b],
          [-a, b],
        ].map(([u, v]) => new THREE.Vector2(u, v))
        sketch.prism(contour, (-d * scale) / 2, (d * scale) / 2, matrix)
        return matrix
      },
      cylinder(x, y, z, radius, height) {
        const contour = circle(0, 0, radius * scale, 32).map(
          ([u, v]) => new THREE.Vector2(u, v),
        )
        const matrix = new THREE.Matrix4()
          .makeRotationX(-Math.PI / 2)
          .setPosition(at(x, y, z))
        sketch.prism(
          contour,
          (-height * scale) / 2,
          (height * scale) / 2,
          matrix,
        )
      },
      slab(points, z, depth, turn) {
        const contour = points.map(([x, y]) => {
          const point = at(x, y, 0)
          return new THREE.Vector2(point.x, point.y)
        })
        const middle = (z - origin[2]) * scale
        const matrix = turn
          ? new THREE.Matrix4().makeRotationFromEuler(turn)
          : undefined
        sketch.prism(
          contour,
          middle - (depth * scale) / 2,
          middle + (depth * scale) / 2,
          matrix,
        )
      },
      line(points, closed) {
        sketch.line(
          points.map((p) => at(p[0], p[1], p[2])),
          closed,
        )
      },
    })

    pieces.push({
      sketch,
      origin: new THREE.Vector3(...origin).multiplyScalar(scale),
    })
  }

  return { pieces, piece }
}
