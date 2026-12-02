import * as THREE from 'three'
import type { Part } from './models'
import { Sketch } from './sketch'

export type Point = [number, number, number]
type Flat = [number, number]

// one rigid body of a drawing, and where it goes in the drawing
export interface Piece {
  name: string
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
  // a straight bar from a to b
  bar(a: Point, b: Point, thickness: number): void
  // a line; when `kept`, it stays when the piece is shown as the real object
  line(points: Point[], closed?: boolean, kept?: boolean): void
  // the color of what is built next, when the drawing is colored
  paint(color: string | null): void
  // a patch of color on a surface, only there when the drawing is colored
  patch(points: Point[], color: string): void
  // a photo between four corners, clockwise from the top left of the photo
  picture(src: string, corners: Point[], crop?: number): void
  // the parts of the real object, see models.ts
  model(parts: Part[]): void
  // where the light of the piece comes from, when it is a lamp
  light(from: Point): void
  // how heavy what is built next is, next to the rest
  weigh(density: number): void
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

  function piece(name: string, origin: Point, build: (tools: Tools) => void) {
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
      bar(a, b, thickness) {
        const from = at(a[0], a[1], a[2])
        const to = at(b[0], b[1], b[2])
        const half = (thickness * scale) / 2
        const contour = [
          [-half, -half],
          [half, -half],
          [half, half],
          [-half, half],
        ].map(([u, v]) => new THREE.Vector2(u, v))
        // the bar is built along z, then turned towards b
        const matrix = new THREE.Matrix4()
          .makeRotationFromQuaternion(
            new THREE.Quaternion().setFromUnitVectors(
              new THREE.Vector3(0, 0, 1),
              to.clone().sub(from).normalize(),
            ),
          )
          .setPosition(from)
        sketch.prism(contour, 0, from.distanceTo(to), matrix)
      },
      line(points, closed, kept) {
        sketch.line(
          points.map((p) => at(p[0], p[1], p[2])),
          closed,
          kept,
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
      picture(src, corners, crop) {
        sketch.picture(
          src,
          corners.map((p) => at(p[0], p[1], p[2])),
          crop,
        )
      },
      weigh(density) {
        sketch.density = density
      },
      light(from) {
        sketch.light = at(from[0], from[1], from[2])
      },
      model(parts) {
        parts.forEach(({ geometry, surface, sway }) => {
          geometry.translate(-origin[0], -origin[1], -origin[2])
          geometry.scale(scale, scale, scale)
          sketch.solid(
            geometry,
            surface,
            sway && {
              pivot: at(sway.pivot[0], sway.pivot[1], sway.pivot[2]),
              phase: sway.phase,
            },
          )
        })
      },
    })

    pieces.push({
      name,
      sketch,
      origin: new THREE.Vector3(...origin).multiplyScalar(scale),
    })
  }

  return { pieces, piece }
}
