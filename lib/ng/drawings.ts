import * as THREE from 'three'
import { buildDesk } from './desk'
import {
  Flat,
  Piece,
  arc,
  circle,
  createPieces,
  lift,
  rect,
  rounded,
} from './pieces'

export interface Drawing {
  // the room the drawing takes on the page, in its own unit
  width: number
  height: number
  // how it is turned towards the reader
  pitch: number
  yaw: number
  // By how much it turns while it floats, in radians. Without it, the drawing
  // does not float: it stays still until something touches it.
  turn?: number
  build(scale: number): Piece[]
}

// the Eiffel tower, cut out of something thick
function eiffel(scale: number) {
  const { pieces, piece } = createPieces(scale)

  piece([0, 1.5, 0], ({ slab, line }) => {
    const side: Flat[] = [
      [0.62, 0],
      [0.52, 0.4],
      [0.41, 0.75],
      [0.47, 0.75],
      [0.47, 0.85],
      [0.37, 0.85],
      [0.27, 1.3],
      [0.24, 1.45],
      [0.29, 1.45],
      [0.29, 1.53],
      [0.2, 1.53],
      [0.11, 2.2],
      [0.06, 2.62],
      [0.1, 2.62],
      [0.1, 2.7],
      [0.04, 2.7],
      [0.015, 3],
    ]
    const mirrored = side.map(([x, y]): Flat => [-x, y]).reverse()
    const feet: Flat[] = [
      [-0.42, 0],
      [-0.4, 0.2],
      [-0.33, 0.4],
      [-0.2, 0.55],
      [0, 0.61],
    ]
    const arch = feet.concat(
      feet
        .slice(0, -1)
        .map(([x, y]): Flat => [-x, y])
        .reverse(),
    )
    slab(side.concat(mirrored, arch), 0, 0.3)

    // the iron lattice, as a zigzag between the two sides
    const lattice = (
      from: number,
      to: number,
      steps: number,
      half: (y: number) => number,
    ) => {
      const points: Flat[] = []
      for (let i = 0; i <= steps; i++) {
        const y = from + ((to - from) * i) / steps
        points.push([(i % 2 ? 1 : -1) * half(y), y])
      }
      line(lift(points, 0.153))
    }
    lattice(0.9, 1.42, 6, (y) => 0.32 - (y - 0.9) * 0.19)
    lattice(1.58, 2.58, 10, (y) => 0.17 - (y - 1.58) * 0.115)
  })

  return pieces
}

// the Arc de Triomphe
function triumph(scale: number) {
  const { pieces, piece } = createPieces(scale)

  piece([0, 0.86, 0], ({ slab, line }) => {
    const opening: Flat[] = [[0.36, 0] as Flat].concat(
      arc(0, 0.72, 0.36, 0, Math.PI, 12),
      [[-0.36, 0]],
    )
    slab(
      [
        [-0.8, 0],
        [-0.8, 1.36],
        [0.8, 1.36],
        [0.8, 0],
      ].concat(opening) as Flat[],
      0,
      0.74,
    )
    slab(rect(-0.86, 1.36, 0.86, 1.45), 0, 0.84)
    slab(rect(-0.78, 1.45, 0.78, 1.72), 0, 0.7)

    // the carvings of its front
    const front = 0.373
    ;[-1, 1].forEach((side) => {
      line(
        lift(rect(side * 0.58 - 0.13, 0.3, side * 0.58 + 0.13, 0.75), front),
        true,
      )
    })
    line(
      lift(
        [
          [-0.8, 1.2],
          [0.8, 1.2],
        ],
        front,
      ),
    )
  })

  return pieces
}

// the Vercel logo
function vercel(scale: number) {
  const { pieces, piece } = createPieces(scale)

  piece([0, 0, 0], ({ slab }) => {
    slab(
      [
        [-0.5, -0.29],
        [0.5, -0.29],
        [0, 0.577],
      ],
      0,
      0.22,
    )
  })

  return pieces
}

// the kind of computer I started on
function computer(scale: number) {
  const { pieces, piece } = createPieces(scale)

  piece([0.05, 0.25, 0.15], ({ box, line }) => {
    box(0, 0.31, 0, 0.46, 0.38, 0.4)
    box(0, 0.085, 0, 0.26, 0.07, 0.26)

    const screen = 0.203
    line(
      [
        [-0.16, 0.19, screen],
        [0.16, 0.19, screen],
        [0.19, 0.22, screen],
        [0.19, 0.42, screen],
        [0.16, 0.45, screen],
        [-0.16, 0.45, screen],
        [-0.19, 0.42, screen],
        [-0.19, 0.22, screen],
      ],
      true,
    )
    line([
      [-0.06, 0.37, screen],
      [-0.12, 0.32, screen],
      [-0.06, 0.27, screen],
    ])
    line([
      [-0.02, 0.26, screen],
      [0.02, 0.38, screen],
    ])
    line([
      [0.06, 0.37, screen],
      [0.12, 0.32, screen],
      [0.06, 0.27, screen],
    ])
    line(lift(circle(0.19, 0.155, 0.01, 8), screen), true)

    // keyboard and mouse
    box(0, 0.0625, 0.43, 0.5, 0.025, 0.17)
    ;[0.385, 0.43, 0.475].forEach((z) => {
      line([
        [-0.22, 0.077, z],
        [0.22, 0.077, z],
      ])
    })
    box(0.36, 0.065, 0.43, 0.06, 0.03, 0.1)
    line([
      [0.36, 0.06, 0.38],
      [0.37, 0.055, 0.31],
      [0.31, 0.055, 0.24],
      [0.2, 0.06, 0.2],
    ])
  })

  return pieces
}

// a paper plane
function plane(scale: number) {
  const { pieces, piece } = createPieces(scale)

  piece([0, 0, 0], ({ slab }) => {
    const wing: Flat[] = [
      [0.65, 0],
      [-0.55, 0],
      [-0.55, 0.5],
    ]
    // the wings are laid almost flat, one on each side of the fold
    slab(wing, 0, 0.012, new THREE.Euler(1.4, 0, 0))
    slab(wing, 0, 0.012, new THREE.Euler(-1.4, 0, 0))
    slab(
      [
        [0.65, 0],
        [-0.55, 0],
        [-0.55, -0.2],
      ],
      0,
      0.012,
    )
  })

  return pieces
}

// a bank card
function card(scale: number) {
  const { pieces, piece } = createPieces(scale)

  piece([0, 0, 0], ({ slab, line }) => {
    slab(rounded(-0.5, -0.315, 0.5, 0.315, 0.06), 0, 0.03)

    const front = 0.018
    line(lift(rect(-0.38, 0, -0.2, 0.13), front), true)
    ;[-0.38, -0.14, 0.1].forEach((x) => {
      line(
        lift(
          [
            [x, -0.12],
            [x + 0.18, -0.12],
          ],
          front,
        ),
      )
    })
    line(
      lift(
        [
          [-0.38, -0.22],
          [-0.05, -0.22],
        ],
        front,
      ),
    )
  })

  return pieces
}

// the arrow of a mouse
function cursor(scale: number) {
  const { pieces, piece } = createPieces(scale)

  piece([0.3, 0.5, 0], ({ slab }) => {
    slab(
      [
        [0, 1],
        [0, 0.12],
        [0.21, 0.31],
        [0.36, 0],
        [0.5, 0.07],
        [0.35, 0.38],
        [0.64, 0.38],
      ],
      0,
      0.16,
    )
  })

  return pieces
}

// a floppy disk
function floppy(scale: number) {
  const { pieces, piece } = createPieces(scale)

  piece([0, 0, 0], ({ slab, line }) => {
    slab(
      [
        [-0.5, -0.5],
        [0.5, -0.5],
        [0.5, 0.38],
        [0.38, 0.5],
        [-0.5, 0.5],
      ],
      0,
      0.07,
    )

    const front = 0.038
    line(
      lift(
        [
          [-0.28, 0.5],
          [-0.28, 0.2],
          [0.26, 0.2],
          [0.26, 0.5],
        ],
        front,
      ),
    )
    line(lift(rect(0.06, 0.25, 0.17, 0.45), front), true)
    line(lift(rect(-0.36, -0.5, 0.36, -0.02), front), true)
    ;[-0.14, -0.26, -0.38].forEach((y) => {
      line(
        lift(
          [
            [-0.26, y],
            [0.26, y],
          ],
          front,
        ),
      )
    })
  })

  return pieces
}

// The drawings that can be placed in the page, by name.
export const drawings: Record<string, Drawing> = {
  eiffel: {
    width: 1.5,
    height: 3.1,
    pitch: 0.05,
    yaw: 0.45,
    turn: 0.25,
    build: eiffel,
  },
  // drawn in more room than it needs, to stay smaller than the tower
  arc: {
    width: 2,
    height: 3.1,
    pitch: 0.3,
    yaw: -0.5,
    turn: 0.2,
    build: triumph,
  },
  vercel: {
    width: 1.3,
    height: 1.3,
    pitch: 0,
    yaw: 0,
    turn: 0.45,
    build: vercel,
  },
  desk: { width: 3.5, height: 2.9, pitch: 0.6, yaw: 0.44, build: buildDesk },
  plane: {
    width: 1.4,
    height: 1,
    pitch: 0.55,
    yaw: 0.5,
    turn: 0.45,
    build: plane,
  },
  computer: {
    width: 1.05,
    height: 0.85,
    pitch: 0.45,
    yaw: -0.5,
    turn: 0.25,
    build: computer,
  },
  card: {
    width: 1.25,
    height: 0.9,
    pitch: 0.5,
    yaw: 0.4,
    turn: 0.5,
    build: card,
  },
  cursor: {
    width: 1,
    height: 1.3,
    pitch: 0.2,
    yaw: -0.4,
    turn: 0.5,
    build: cursor,
  },
  floppy: {
    width: 1.3,
    height: 1.3,
    pitch: 0.35,
    yaw: 0.45,
    turn: 0.5,
    build: floppy,
  },
}
