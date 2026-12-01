import * as THREE from 'three'
import font from './font.json'

const glyphs = font.glyphs as Record<string, { a: number; p: string }>
const shapes: Record<string, THREE.Shape[]> = {}

export function letterAdvance(char: string, size: number) {
  return (glyphs[char].a / 1000) * size
}

function glyphShapes(char: string) {
  if (shapes[char]) return shapes[char]

  const path = new THREE.ShapePath()
  const commands = glyphs[char].p.match(/[MLQCZ][^MLQCZ]*/g) || []
  commands.forEach((command) => {
    const v = command.slice(1).split(' ').map(Number)
    if (command[0] === 'M') path.moveTo(v[0], v[1])
    if (command[0] === 'L') path.lineTo(v[0], v[1])
    if (command[0] === 'Q') path.quadraticCurveTo(v[0], v[1], v[2], v[3])
    if (command[0] === 'C')
      path.bezierCurveTo(v[0], v[1], v[2], v[3], v[4], v[5])
  })

  shapes[char] = path.toShapes()
  return shapes[char]
}

// A letter standing on its baseline, its origin at the start of the letter.
export function letterGeometry(char: string, size: number, depth: number) {
  const geometry = new THREE.ExtrudeGeometry(glyphShapes(char), {
    depth: 1,
    bevelEnabled: false,
    curveSegments: 5,
  })
  geometry.translate(0, 0, -0.5)
  geometry.scale(size / 1000, size / 1000, depth)
  return geometry
}

// The points of the letter's collision shape. They stay inside the room the
// letter has (its cell), so that neighbours do not push each other at rest.
export function letterHull(
  char: string,
  size: number,
  depth: number,
  cell: number,
) {
  const points: number[] = []
  const max = Math.max(cell - 0.5, 1)

  glyphShapes(char).forEach((shape) => {
    shape.getPoints(3).forEach((point) => {
      const x = Math.min(Math.max((point.x * size) / 1000, 0.5), max)
      const y = (point.y * size) / 1000
      points.push(x, y, -depth / 2, x, y, depth / 2)
    })
  })

  return new Float32Array(points)
}
