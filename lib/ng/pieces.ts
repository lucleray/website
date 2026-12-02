import * as THREE from 'three'
import { Sketch } from './sketch'

export type Point = [number, number, number]
type Flat = [number, number]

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
  line(points: Point[], closed?: boolean): void
  // the color of what is built next, when the drawing is colored
  paint(color: string | null): void
  // a patch of color on a surface, only there when the drawing is colored
  patch(points: Point[], color: string): void
  // a photo between four corners, clockwise from the top left of the photo
  picture(
    src: string,
    corners: Point[],
    options?: { cutout?: boolean; crop?: number },
  ): void
}

function circle(x: number, y: number, radius: number, count = 24) {
  return arc(x, y, radius, 0, Math.PI * 2 * (1 - 1 / count), count - 1)
}

function arc(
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

// A drawing is described in its own unit: x goes right, y goes up and z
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
      line(points, closed) {
        sketch.line(
          points.map((p) => at(p[0], p[1], p[2])),
          closed,
        )
      },
      paint(color) {
        sketch.paint = color
      },
      patch(points, color) {
        sketch.patch(
          points.map((p) => at(p[0], p[1], p[2])),
          color,
        )
      },
      picture(src, corners, options) {
        sketch.picture(
          src,
          corners.map((p) => at(p[0], p[1], p[2])),
          options,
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
