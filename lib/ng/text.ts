import * as THREE from 'three'
import font from './font.json'
import type { Span } from './content'

const TRACKING = -0.05
const LINE_HEIGHT = 1.12
const PARAGRAPH_GAP = 0.6
const ASCENT = 0.76
const DESCENT = 0.24

export const UNDERLINE = { y: -0.14, thickness: 0.07 }

export interface Letter {
  char: string
  // position of the letter's origin, on its baseline
  x: number
  y: number
  // room the letter has before the next one starts
  cell: number
  underline: number
  href?: string
}

const glyphs = font.glyphs as Record<string, { a: number; p: string }>
const shapes: Record<string, THREE.Shape[]> = {}

function advance(char: string, size: number) {
  const glyph = glyphs[char]
  return ((glyph ? glyph.a : font.space) / 1000 + TRACKING) * size
}

// Lays the text out in a column, from (0, 0) down.
export function layoutText(paragraphs: Span[][], size: number, width: number) {
  const letters: Letter[] = []
  let y = -ASCENT * size

  paragraphs.forEach((spans, index) => {
    if (index > 0) y -= (LINE_HEIGHT + PARAGRAPH_GAP) * size

    const chars: { char: string; span: Span }[] = []
    spans.forEach((span) => {
      span.text.split('').forEach((char) => chars.push({ char, span }))
    })

    const placed: { letter: Letter; span: Span }[] = []
    let x = 0
    let i = 0
    while (i < chars.length) {
      if (chars[i].char === ' ') {
        x += advance(' ', size)
        i++
        continue
      }

      let end = i
      let wordWidth = 0
      while (end < chars.length && chars[end].char !== ' ') {
        wordWidth += advance(chars[end].char, size)
        end++
      }
      if (x > 0 && x + wordWidth > width) {
        x = 0
        y -= LINE_HEIGHT * size
      }

      for (; i < end; i++) {
        const { char, span } = chars[i]
        const cell = advance(char, size)
        const letter = { char, x, y, cell, underline: 0, href: span.href }
        placed.push({ letter, span })
        x += cell
      }
    }

    // a link's underline runs across its spaces, up to the end of the line
    placed.forEach(({ letter, span }, k) => {
      if (!span.href) return
      const next = placed[k + 1]
      const joined = next && next.span === span && next.letter.y === letter.y
      letter.underline = joined ? next.letter.x - letter.x : letter.cell
    })

    placed.forEach(({ letter }) => letters.push(letter))
  })

  return { letters, height: -y + DESCENT * size }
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

// The points of the letter's collision shape. They stay inside the letter's
// cell, so that the letters of a word do not push each other at rest.
export function letterHull(letter: Letter, size: number, depth: number) {
  const points: number[] = []
  const max = Math.max(letter.cell - 0.5, 1)
  const add = (x: number, y: number) => {
    const clamped = Math.min(Math.max(x, 0.5), max)
    points.push(clamped, y, -depth / 2, clamped, y, depth / 2)
  }

  glyphShapes(letter.char).forEach((shape) => {
    shape.getPoints(3).forEach((point) => {
      add((point.x * size) / 1000, (point.y * size) / 1000)
    })
  })

  if (letter.href) {
    const top = (UNDERLINE.y + UNDERLINE.thickness / 2) * size
    const bottom = (UNDERLINE.y - UNDERLINE.thickness / 2) * size
    add(0, top)
    add(0, bottom)
    add(letter.underline, top)
    add(letter.underline, bottom)
  }

  return new Float32Array(points)
}
