// Generates lib/ng/font.json: the outlines and advances of Inter Bold
// for the characters the /ng page draws as 3D letters.
// Run with: node scripts/ng-font.mjs

import { writeFileSync } from 'node:fs'
import opentype from 'opentype.js'

const SOURCE =
  'https://cdn.jsdelivr.net/npm/@fontsource/inter@5.3.0/files/inter-latin-700-normal.woff'
const OUTPUT = new URL('../lib/ng/font.json', import.meta.url)

const chars = []
for (let code = 33; code <= 126; code++) chars.push(String.fromCharCode(code))
chars.push('’', 'é', 'è', 'à', 'ç')

const res = await fetch(SOURCE)
if (!res.ok) throw new Error(`Failed to download font: ${res.status}`)
const font = opentype.parse(await res.arrayBuffer())

const scale = 1000 / font.unitsPerEm
const n = (value) => Math.round(value * scale)

function toPath(commands) {
  return commands
    .map((c) => {
      if (c.type === 'M' || c.type === 'L')
        return `${c.type}${n(c.x)} ${n(c.y)}`
      if (c.type === 'Q') return `Q${n(c.x1)} ${n(c.y1)} ${n(c.x)} ${n(c.y)}`
      if (c.type === 'C')
        return `C${n(c.x1)} ${n(c.y1)} ${n(c.x2)} ${n(c.y2)} ${n(c.x)} ${n(c.y)}`
      return 'Z'
    })
    .join('')
}

const glyphs = {}
for (const char of chars) {
  const glyph = font.charToGlyph(char)
  if (glyph.index === 0) continue
  glyphs[char] = { a: n(glyph.advanceWidth), p: toPath(glyph.path.commands) }
}

// Inter has no ▲ in its latin subset: an equilateral triangle on the baseline,
// as tall as a capital letter.
const capHeight = n(font.tables.os2.sCapHeight)
const triangle = Math.round(capHeight / Math.sin(Math.PI / 3))
glyphs['▲'] = {
  a: triangle + 60,
  p: `M30 0L${30 + triangle / 2} ${capHeight}L${30 + triangle} 0Z`,
}

writeFileSync(
  OUTPUT,
  JSON.stringify({
    space: n(font.charToGlyph(' ').advanceWidth),
    capHeight,
    glyphs,
  }) + '\n',
)

console.log(`${Object.keys(glyphs).length} glyphs`)
