// Capital letters as I would write them by hand, each one a few strokes of
// the pen. A letter is 1 tall and stands on y = 0.

type Flat = [number, number]

interface Letter {
  width: number
  // `curve` strokes are rounded, the other ones go straight between points
  strokes: { points: Flat[]; curve?: boolean }[]
}

const SPACE = 0.55
const GAP = 0.3
// the room left on each side of a word, on its line
export const MARGIN = 0.3

export const hand: Record<string, Letter> = {
  A: {
    width: 0.72,
    strokes: [
      {
        points: [
          [0.02, 0],
          [0.34, 1.02],
          [0.68, 0.02],
        ],
      },
      {
        points: [
          [0.15, 0.36],
          [0.56, 0.38],
        ],
      },
    ],
  },
  C: {
    width: 0.7,
    strokes: [
      {
        curve: true,
        points: [
          [0.64, 0.8],
          [0.44, 0.99],
          [0.17, 0.82],
          [0.05, 0.48],
          [0.17, 0.14],
          [0.43, 0],
          [0.66, 0.17],
        ],
      },
    ],
  },
  E: {
    width: 0.66,
    strokes: [
      {
        points: [
          [0.62, 0.98],
          [0.08, 1],
          [0.05, 0.02],
          [0.64, 0],
        ],
      },
      {
        points: [
          [0.07, 0.52],
          [0.5, 0.54],
        ],
      },
    ],
  },
  L: {
    width: 0.64,
    strokes: [
      {
        points: [
          [0.09, 1.02],
          [0.05, 0.02],
          [0.62, 0],
        ],
      },
    ],
  },
  R: {
    width: 0.7,
    strokes: [
      {
        points: [
          [0.08, 1],
          [0.06, 0],
        ],
      },
      {
        curve: true,
        points: [
          [0.07, 0.97],
          [0.4, 1],
          [0.62, 0.78],
          [0.42, 0.53],
          [0.08, 0.5],
        ],
      },
      {
        points: [
          [0.3, 0.51],
          [0.66, 0],
        ],
      },
    ],
  },
  U: {
    width: 0.7,
    strokes: [
      {
        curve: true,
        points: [
          [0.05, 1.01],
          [0.06, 0.35],
          [0.2, 0.05],
          [0.42, 0.02],
          [0.6, 0.28],
          [0.63, 1],
        ],
      },
    ],
  },
  Y: {
    width: 0.7,
    strokes: [
      {
        points: [
          [0.02, 1],
          [0.33, 0.5],
        ],
      },
      {
        points: [
          [0.66, 1.02],
          [0.34, 0.49],
          [0.31, 0],
        ],
      },
    ],
  },
}

// where each letter of a word starts, and how wide the word is
export function write(text: string) {
  const letters: { letter: Letter; x: number }[] = []
  let x = 0
  text.split('').forEach((char) => {
    const letter = hand[char]
    if (!letter) {
      x += SPACE
      return
    }
    letters.push({ letter, x })
    x += letter.width + GAP
  })
  return { letters, width: x - GAP }
}
