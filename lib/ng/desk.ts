import * as THREE from 'three'
import { Point, createPieces } from './pieces'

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

// the colors of the desk, when its drawing is colored
const COLORS = {
  rug: {
    border: '#7b4a33',
    band: '#262a4a',
    field: '#9e2a20',
    medallion: '#2b1c18',
    motif: '#8fa0b3',
  },
  wood: '#b78d64',
  legs: '#9b7552',
  plastic: '#d8d4cb',
  metal: '#c3c5c9',
  frame: '#2a2b2f',
  screen: '#1d2b45',
  ceramic: '#e9e3d6',
  coffee: '#4b2f20',
  pot: '#4b4f55',
  soil: '#3a2a1f',
  leaves: ['#3f8f4a', '#2f7a3f'],
}

// a disc lying flat, for what fills a cup or a pot
function disc(x: number, y: number, z: number, radius: number) {
  const points: Point[] = []
  for (let i = 0; i < 20; i++) {
    const angle = (i / 20) * Math.PI * 2
    points.push([x + radius * Math.cos(angle), y, z + radius * Math.sin(angle)])
  }
  return points
}

// My desk, in meters: x runs along the table, y goes up and z comes to the
// front. Each piece is a separate rigid body, placed around its own origin.
export function buildDesk(scale: number) {
  const { pieces, piece } = createPieces(scale)

  // rug
  piece([0, 0.01, 0.05], ({ box, line, paint, patch, picture }) => {
    paint(COLORS.rug.border)
    box(0, 0.01, 0.05, 2.5, 0.02, 1.9)

    // its pattern, in layers of color laid on top of each other
    let layer = 0
    const lay = (points: [number, number][], color: string) => {
      layer++
      patch(
        points.map(([x, z]): Point => [x, 0.021 + layer * 0.002, z]),
        color,
      )
    }
    const frame = (inset: number): [number, number][] => [
      [-1.25 + inset, -0.9 + inset],
      [1.25 - inset, -0.9 + inset],
      [1.25 - inset, 1 - inset],
      [-1.25 + inset, 1 - inset],
    ]
    lay(frame(0.06), COLORS.rug.band)
    lay(frame(0.17), COLORS.rug.border)
    lay(frame(0.21), COLORS.rug.field)
    lay(
      [
        [-0.8, 0.05],
        [-0.5, -0.44],
        [0.5, -0.44],
        [0.8, 0.05],
        [0.5, 0.54],
        [-0.5, 0.54],
      ],
      COLORS.rug.medallion,
    )
    lay(
      [
        [-0.48, 0.05],
        [-0.28, -0.22],
        [0.28, -0.22],
        [0.48, 0.05],
        [0.28, 0.32],
        [-0.28, 0.32],
      ],
      COLORS.rug.field,
    )
    lay(
      [
        [-0.11, -0.04],
        [0.11, -0.04],
        [0.11, 0.14],
        [-0.11, 0.14],
      ],
      COLORS.rug.motif,
    )
    ;[-1, 1].forEach((x) => {
      ;[-0.5, 0.6].forEach((z) => {
        lay(
          [
            [x * 0.84 - 0.1, z - 0.08],
            [x * 0.84 + 0.1, z - 0.08],
            [x * 0.84 + 0.1, z + 0.08],
            [x * 0.84 - 0.1, z + 0.08],
          ],
          COLORS.rug.motif,
        )
      })
    })

    // the real one, seen from above: its top is the right end of the rug
    picture(
      '/assets/ng/carpet.jpg',
      [
        [1.25, 0.022, -0.79],
        [1.25, 0.022, 0.89],
        [-1.25, 0.022, 0.89],
        [-1.25, 0.022, -0.79],
      ],
      { crop: 0.03 },
    )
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
  piece([0, 0.4, 0], ({ box, line, paint }) => {
    paint(COLORS.wood)
    box(0, 0.74, 0, 1.6, 0.04, 0.8)
    paint(COLORS.legs)
    ;[-1, 1].forEach((x) => {
      ;[-1, 1].forEach((z) => box(x * 0.75, 0.375, z * 0.35, 0.05, 0.69, 0.05))
    })
    // power strip under the front edge
    paint(COLORS.plastic)
    box(0.5, 0.695, 0.39, 0.16, 0.04, 0.02)
    ;[0.46, 0.5, 0.54].forEach((x) => {
      line([
        [x - 0.01, 0.695, 0.402],
        [x + 0.01, 0.695, 0.402],
      ])
    })
  })

  // monitor
  piece([0, 1, -0.2], ({ box, line, paint, patch }) => {
    paint(COLORS.metal)
    box(0, 0.774, -0.2, 0.22, 0.012, 0.15)
    box(0, 0.83, -0.23, 0.05, 0.11, 0.02)
    paint(COLORS.frame)
    box(0, 1.07, -0.2, 0.68, 0.4, 0.025)

    const screen: Point[] = [
      [-0.315, 0.895, -0.185],
      [0.315, 0.895, -0.185],
      [0.315, 1.245, -0.185],
      [-0.315, 1.245, -0.185],
    ]
    patch(screen, COLORS.screen)
    line(screen, true)
  })

  // laptop on its stand, seen from the back of its lid
  piece([-0.55, 0.88, -0.2], ({ box, sketch, at, paint }) => {
    paint(COLORS.metal)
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
  piece([-0.3, 0.8, 0.12], ({ cylinder, line, paint, patch }) => {
    paint(COLORS.ceramic)
    cylinder(-0.3, 0.773, 0.12, 0.075, 0.01)
    cylinder(-0.3, 0.815, 0.12, 0.04, 0.07)
    patch(disc(-0.3, 0.852, 0.12, 0.033), COLORS.coffee)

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
  piece([0.62, 0.9, -0.22], (tools) => {
    const { cylinder, line, sketch, at, paint, patch, picture } = tools
    paint(COLORS.pot)
    cylinder(0.62, 0.838, -0.22, 0.065, 0.14)
    patch(disc(0.62, 0.91, -0.22, 0.056), COLORS.soil)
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
      const stem: Point[] = [
        top,
        [top[0] + x * 0.45, top[1] + rise * 0.5 + 0.07, top[2] + z * 0.45],
        [top[0] + x * 0.8, top[1] + rise + 0.04, top[2] + z * 0.8],
        [top[0] + x, top[1] + rise - 0.03, top[2] + z],
      ]
      line(stem)

      // a leaf, as wide as it can be around the stem
      const beside = (point: Point, by: number): Point => [
        point[0] - Math.sin(angle) * by,
        point[1],
        point[2] + Math.cos(angle) * by,
      ]
      patch(
        [
          stem[0],
          beside(stem[1], 0.035),
          beside(stem[2], 0.028),
          stem[3],
          beside(stem[2], -0.028),
          beside(stem[1], -0.035),
        ],
        COLORS.leaves[i % 2],
      )
    }

    // the real one stands like a cutout, leaning out of the desk
    picture(
      '/assets/ng/plant.jpg',
      [
        [1.207, 1.453, -0.22],
        [0.193, 1.453, -0.22],
        [0.193, 0.709, -0.22],
        [1.207, 0.709, -0.22],
      ],
      { cutout: true },
    )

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
