import * as THREE from 'three'
import * as models from './models'
import { APPLE, LAMP, LEAF } from './models'
import { Point, createPieces } from './pieces'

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
  lamp: '#232325',
  laptop: '#3a3837',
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
  piece('carpet', [0, 0.01, 0.05], ({ box, line, paint, patch, picture }) => {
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
      '/assets/desk/carpet.jpg',
      [
        [1.25, 0.022, -0.79],
        [1.25, 0.022, 0.89],
        [-1.25, 0.022, 0.89],
        [-1.25, 0.022, -0.79],
      ],
      0.03,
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
  piece('table', [0, 0.4, 0], ({ box, line, paint, model }) => {
    model(models.table())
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
  piece('screen', [0, 1, -0.2], ({ box, line, paint, patch, model }) => {
    model(models.screen())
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

  // laptop, closed and standing in its dock
  piece('laptop', [-0.55, 0.88, -0.22], ({ box, sketch, paint, model }) => {
    model(models.laptop())
    paint(COLORS.laptop)
    const lid = box(-0.55, 0.8866, -0.22, 0.3126, 0.2212, 0.0155)
    const logo = (points: [number, number][]) =>
      points.map(([x, y]) =>
        new THREE.Vector3(
          x * 0.085 * scale,
          y * 0.085 * scale,
          0.01 * scale,
        ).applyMatrix4(lid),
      )
    sketch.line(logo(APPLE), true)
    sketch.line(logo(LEAF), true)

    // the dock that holds it
    paint(COLORS.wood)
    box(-0.55, 0.7855, -0.189, 0.2, 0.035, 0.038)
    box(-0.55, 0.7855, -0.251, 0.2, 0.035, 0.038)
  })

  // CO2 monitor, leaning back in front of the laptop
  piece('detector', [-0.63, 0.809, -0.06], ({ box, sketch, paint, model }) => {
    model(models.detector())
    paint(COLORS.plastic)
    const front = box(-0.63, 0.809, -0.06, 0.082, 0.082, 0.024, -0.2)
    const display = (points: [number, number][]) =>
      points.map(([x, y]) =>
        new THREE.Vector3(x * scale, y * scale, 0.0125 * scale).applyMatrix4(
          front,
        ),
      )
    sketch.line(
      display([
        [-0.032, -0.03],
        [0.032, -0.03],
        [0.032, 0.03],
        [-0.032, 0.03],
      ]),
      true,
    )
    sketch.line(
      display([
        [-0.024, 0.012],
        [0.024, 0.012],
      ]),
    )
    sketch.line(
      display([
        [-0.024, -0.01],
        [0.024, -0.01],
      ]),
    )
  })

  // cup
  piece(
    'coffee',
    [-0.3, 0.8, 0.12],
    ({ cylinder, line, paint, patch, model }) => {
      model(models.coffee())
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
    },
  )

  // plant
  piece('plant', [0.62, 0.9, -0.22], (tools) => {
    const { cylinder, line, sketch, at, paint, patch, model } = tools
    model(models.plant())
    paint(COLORS.pot)
    cylinder(0.62, 0.838, -0.22, 0.065, 0.14)

    // The pot stands on a round bottom, smaller than it looks: it rocks a
    // little when it is put down, then stands still.
    const pot: number[] = []
    ;[
      [0.03, 0.768],
      [0.055, 0.776],
      [0.068, 0.8],
      [0.068, 0.908],
    ].forEach(([radius, y]) => {
      for (let i = 0; i < 12; i++) {
        const angle = (i / 12) * Math.PI * 2
        const x = 0.62 + radius * Math.cos(angle)
        pot.push(...at(x, y, -0.22 + radius * Math.sin(angle)).toArray())
      }
    })
    sketch.hulls[sketch.hulls.length - 1] = new Float32Array(pot)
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
    // they weigh almost nothing, so that the pot holds them up
    sketch.densities[sketch.hulls.length] = 0.03
    sketch.hulls.push(new Float32Array(leaves))
  })

  // keyboard, in front of the screen
  piece('keyboard', [0, 0.772, 0.17], ({ box, line, paint, model }) => {
    model(models.keyboard())
    paint(COLORS.metal)
    box(0, 0.772, 0.17, 0.279, 0.008, 0.115)
    // its rows of keys, and the long key of the front one
    for (let i = 1; i < 6; i++) {
      const z = 0.1175 + i * 0.0185
      line([
        [-0.132, 0.777, z],
        [0.132, 0.777, z],
      ])
    }
    line(
      [
        [-0.048, 0.777, 0.2145],
        [0.045, 0.777, 0.2145],
        [0.045, 0.777, 0.2245],
        [-0.048, 0.777, 0.2245],
      ],
      true,
    )
  })

  // mouse, on the right of the keyboard: it stands up
  piece('mouse', [0.24, 0.79, 0.17], ({ sketch, at, line, paint, model }) => {
    model(models.mouse())
    paint(COLORS.plastic)
    const outline: THREE.Vector2[] = []
    for (let i = 0; i < 28; i++) {
      const angle = (i / 28) * Math.PI * 2
      outline.push(
        new THREE.Vector2(
          0.033 * scale * Math.cos(angle),
          0.052 * scale * Math.sin(angle),
        ),
      )
    }
    sketch.prism(
      outline,
      0,
      0.06 * scale,
      new THREE.Matrix4()
        .makeRotationX(-Math.PI / 2)
        .setPosition(at(0.24, 0.768, 0.17)),
    )
    line([
      [0.24, 0.829, 0.125],
      [0.24, 0.829, 0.165],
    ])
  })

  // lamp
  piece(
    'lamp',
    [0.4, 1.1, -0.35],
    ({ box, bar, cylinder, paint, model, light, weigh }) => {
      model(models.lamp())
      light([LAMP.head[0], LAMP.head[1] - 0.03, LAMP.head[2]])
      paint(COLORS.lamp)
      // its foot holds the arm up: the arm weighs almost nothing next to it
      weigh(3)
      box(0.74, 0.788, -0.37, 0.06, 0.04, 0.06)
      weigh(0.01)
      const points = LAMP.arm.concat([LAMP.head])
      for (let i = 1; i < points.length; i++)
        bar(points[i - 1], points[i], 0.016)
      cylinder(LAMP.head[0], LAMP.head[1], LAMP.head[2], 0.09, 0.016)
    },
  )

  return pieces
}
