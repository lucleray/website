import * as THREE from 'three'
import { Sketch } from './sketch'

type Point = [number, number, number]

interface Tools {
  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tilt?: number,
  ): THREE.Matrix4
  cylinder(
    x: number,
    y: number,
    z: number,
    radius: number,
    height: number,
  ): void
  line(points: Point[], closed?: boolean): void
  sketch: Sketch
  at(x: number, y: number, z: number): THREE.Vector3
}

const APPLE: [number, number][] = [
  [0, 0.27],
  [0.12, 0.34],
  [0.27, 0.33],
  [0.38, 0.25],
  [0.3, 0.14],
  [0.27, 0.02],
  [0.31, -0.1],
  [0.4, -0.18],
  [0.33, -0.36],
  [0.22, -0.48],
  [0.1, -0.5],
  [0, -0.46],
  [-0.1, -0.5],
  [-0.22, -0.48],
  [-0.34, -0.34],
  [-0.41, -0.14],
  [-0.41, 0.06],
  [-0.34, 0.24],
  [-0.22, 0.33],
  [-0.1, 0.33],
]
const LEAF: [number, number][] = [
  [0.02, 0.4],
  [0.05, 0.52],
  [0.15, 0.6],
  [0.12, 0.48],
]

// My desk, in meters: x runs along the table, y goes up and z comes to the
// front. Each piece is a separate rigid body, placed around its own origin.
export function buildDesk(scale: number) {
  const pieces: { sketch: Sketch; origin: THREE.Vector3 }[] = []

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
        const contour: THREE.Vector2[] = []
        for (let i = 0; i < 32; i++) {
          const angle = (i / 32) * Math.PI * 2
          contour.push(
            new THREE.Vector2(Math.cos(angle), Math.sin(angle)).multiplyScalar(
              radius * scale,
            ),
          )
        }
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
    })

    pieces.push({
      sketch,
      origin: new THREE.Vector3(...origin).multiplyScalar(scale),
    })
  }

  // rug
  piece([0, 0.01, 0.05], ({ box, line }) => {
    box(0, 0.01, 0.05, 2.5, 0.02, 1.9)
    for (let i = 0; i < 12; i++) {
      const z = -0.82 + i * 0.158
      ;[-1, 1].forEach((side) => {
        line([
          [side * 1.25, 0.01, z],
          [side * 1.31, 0.01, z + 0.03],
          [side * 1.37, 0.01, z - 0.01],
          [side * 1.43, 0.01, z + 0.02],
        ])
      })
    }
  })

  // table
  piece([0, 0.4, 0], ({ box, line }) => {
    box(0, 0.74, 0, 1.6, 0.04, 0.8)
    ;[-1, 1].forEach((x) => {
      ;[-1, 1].forEach((z) => box(x * 0.75, 0.375, z * 0.35, 0.05, 0.69, 0.05))
    })
    // power strip under the front edge
    box(0.5, 0.695, 0.39, 0.16, 0.04, 0.02)
    ;[0.46, 0.5, 0.54].forEach((x) => {
      line([
        [x - 0.01, 0.695, 0.402],
        [x + 0.01, 0.695, 0.402],
      ])
    })
  })

  // monitor
  piece([0, 1, -0.2], ({ box, line }) => {
    box(0, 0.774, -0.2, 0.22, 0.012, 0.15)
    box(0, 0.83, -0.23, 0.05, 0.11, 0.02)
    box(0, 1.07, -0.2, 0.68, 0.4, 0.025)
    line(
      [
        [-0.315, 0.895, -0.185],
        [0.315, 0.895, -0.185],
        [0.315, 1.245, -0.185],
        [-0.315, 1.245, -0.185],
      ],
      true,
    )
  })

  // laptop on its stand, seen from the back of its lid
  piece([-0.55, 0.88, -0.2], ({ box, sketch, at }) => {
    const lid = box(-0.55, 0.9, -0.22, 0.32, 0.22, 0.012, -0.3)
    const logo = (points: [number, number][]) =>
      points.map(([x, y]) =>
        new THREE.Vector3(
          x * 0.085 * scale,
          y * 0.085 * scale,
          0.008 * scale,
        ).applyMatrix4(lid),
      )
    sketch.line(logo(APPLE), true)
    sketch.line(logo(LEAF), true)

    const wedge = [
      [0, 0],
      [0.13, 0],
      [0, 0.05],
    ].map(([u, v]) => new THREE.Vector2(u * scale, v * scale))
    const matrix = new THREE.Matrix4()
      .makeRotationY(-Math.PI / 2)
      .setPosition(at(-0.55, 0.768, -0.2))
    sketch.prism(wedge, -0.1 * scale, 0.1 * scale, matrix)
  })

  // cup
  piece([-0.3, 0.8, 0.12], ({ cylinder, line }) => {
    cylinder(-0.3, 0.773, 0.12, 0.075, 0.01)
    cylinder(-0.3, 0.815, 0.12, 0.04, 0.07)

    const handle: Point[] = []
    for (let i = 0; i <= 8; i++) {
      const angle = (-0.4 + (i / 8) * 0.8) * Math.PI
      handle.push([
        -0.262 + 0.03 * Math.cos(angle),
        0.815 + 0.024 * Math.sin(angle),
        0.12,
      ])
    }
    line(handle)

    const steam: Point[] = []
    for (let i = 0; i <= 28; i++) {
      const t = i / 28
      const radius = 0.01 + 0.022 * t
      steam.push([
        -0.3 + radius * Math.cos(t * 4.5 * Math.PI),
        0.87 + t * 0.17,
        0.12 + radius * Math.sin(t * 4.5 * Math.PI),
      ])
    }
    line(steam)
  })

  // plant
  piece([0.62, 0.9, -0.22], ({ cylinder, line, sketch, at }) => {
    cylinder(0.62, 0.838, -0.22, 0.065, 0.14)
    ;[0.8, 0.838, 0.876].forEach((y) => {
      const rib: Point[] = []
      for (let i = 0; i < 32; i++) {
        const angle = (i / 32) * Math.PI * 2
        rib.push([
          0.62 + 0.066 * Math.cos(angle),
          y,
          -0.22 + 0.066 * Math.sin(angle),
        ])
      }
      line(rib, true)
    })

    const top: Point = [0.63, 1.2, -0.22]
    line([[0.62, 0.908, -0.22], [0.615, 1.05, -0.22], top])
    for (let i = 0; i < 9; i++) {
      const angle = (i / 9) * Math.PI * 2 + 0.3
      const reach = 0.15 + 0.05 * ((i * 7) % 3)
      const rise = 0.1 - 0.06 * ((i * 5) % 4)
      const x = Math.cos(angle) * reach
      const z = Math.sin(angle) * reach
      line([
        top,
        [top[0] + x * 0.45, top[1] + rise * 0.5 + 0.07, top[2] + z * 0.45],
        [top[0] + x * 0.8, top[1] + rise + 0.04, top[2] + z * 0.8],
        [top[0] + x, top[1] + rise - 0.03, top[2] + z],
      ])
    }

    // the leaves collide as one rough ball
    const leaves: number[] = []
    ;[
      [1, 0, 0],
      [-1, 0, 0],
      [0, 1, 0],
      [0, -1, 0],
      [0, 0, 1],
      [0, 0, -1],
    ].forEach(([x, y, z]) => {
      leaves.push(
        ...at(
          top[0] + x * 0.15,
          top[1] + 0.03 + y * 0.12,
          top[2] + z * 0.15,
        ).toArray(),
      )
    })
    sketch.hulls.push(new Float32Array(leaves))
  })

  return pieces
}
