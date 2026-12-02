import * as THREE from 'three'
import { buildDesk } from './desk'
import { Flat, Piece, arc, circle, createPieces, lift, limb } from './pieces'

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

// me, waving
function me(scale: number) {
  const { pieces, piece } = createPieces(scale)

  piece([0, 0.95, 0], ({ slab, line }) => {
    ;[-1, 1].forEach((side) => {
      slab(limb([side * 0.1, 0.8], [side * 0.11, 0.05], 0.13), 0, 0.12)
      slab(limb([side * 0.05, 0.035], [side * 0.24, 0.035], 0.07), 0, 0.14)
    })
    slab(
      [
        [-0.2, 0.76],
        [0.2, 0.76],
        [0.25, 1.3],
        [-0.25, 1.3],
      ],
      0,
      0.2,
    )
    slab(limb([0, 1.28], [0, 1.4], 0.1), 0, 0.1)
    slab(circle(0, 1.55, 0.18), 0, 0.2)

    // one arm down, the other one up
    slab(limb([-0.27, 1.25], [-0.39, 0.82], 0.1), 0, 0.12)
    slab(circle(-0.4, 0.77, 0.06, 12), 0, 0.12)
    slab(limb([0.26, 1.24], [0.47, 1.38], 0.1), 0, 0.12)
    slab(limb([0.46, 1.36], [0.56, 1.72], 0.09), 0, 0.12)
    slab(circle(0.57, 1.79, 0.06, 12), 0, 0.12)

    const face = 0.104
    line(lift(circle(-0.065, 1.57, 0.016, 8), face), true)
    line(lift(circle(0.065, 1.57, 0.016, 8), face), true)
    line(lift(arc(0, 1.55, 0.09, Math.PI * 1.15, Math.PI * 1.85), face))

    const hair: Flat[] = []
    for (let i = 0; i <= 14; i++) {
      const angle = Math.PI * (0.05 + (0.9 * i) / 14)
      const radius = i % 2 ? 0.25 : 0.185
      hair.push([Math.cos(angle) * radius, 1.55 + Math.sin(angle) * radius])
    }
    line(lift(hair, face))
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

// The drawings that can be placed in the page, by name.
export const drawings: Record<string, Drawing> = {
  me: { width: 1.3, height: 2.1, pitch: 0, yaw: 0, turn: 0.35, build: me },
  desk: { width: 3.5, height: 2.9, pitch: 0.6, yaw: 0.44, build: buildDesk },
  vercel: {
    width: 1.3,
    height: 1.3,
    pitch: 0,
    yaw: 0,
    turn: 0.45,
    build: vercel,
  },
  computer: {
    width: 1.05,
    height: 0.85,
    pitch: 0.45,
    yaw: -0.5,
    turn: 0.25,
    build: computer,
  },
  plane: {
    width: 1.4,
    height: 1,
    pitch: 0.55,
    yaw: 0.5,
    turn: 0.45,
    build: plane,
  },
}
