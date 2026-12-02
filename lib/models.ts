import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Surface } from './sketch'

// The real objects of my desk, built from their photos and their sizes. Like
// the drawings, they are in meters: x runs along the table, y goes up and z
// comes to the front.

export interface Part {
  geometry: THREE.BufferGeometry
  surface: Surface
  // for what bends in the wind: the point it bends around, and a number
  // that makes it move a little differently from the other parts
  sway?: { pivot: Point; phase: number }
}

type Point = [number, number, number]

const BLACK = '#1b1b1d'
const FRAME = '#f1f0ec'
const OAK = '#c79a5e'
const SPACE_GREY = '#3a3837'
const CERAMIC = '#f1ede4'
const COBALT = '#2b3190'
const WHITE = '#f4f4f2'
const POT = '#3d4046'
const SOIL = '#2c2119'
const STEM = '#7fa35f'

// the shape of the Apple logo, and of its leaf
export const APPLE: [number, number][] = [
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
export const LEAF: [number, number][] = [
  [0.02, 0.4],
  [0.05, 0.52],
  [0.15, 0.6],
  [0.12, 0.48],
]

const colored = (geometry: THREE.BufferGeometry, color: string): Part => ({
  geometry,
  surface: { color },
})

function box(x: number, y: number, z: number, w: number, h: number, d: number) {
  return new THREE.BoxGeometry(w, h, d).translate(x, y, z)
}

// something round, standing at (x, y, z): its side goes through the points,
// given as a distance from its axis and a height
function turned(x: number, y: number, z: number, side: [number, number][]) {
  const points = side.map(
    ([radius, height]) => new THREE.Vector2(radius, height),
  )
  return new THREE.LatheGeometry(points, 28).translate(x, y, z)
}

// a disc lying flat
function disc(x: number, y: number, z: number, radius: number) {
  return new THREE.CircleGeometry(radius, 28)
    .rotateX(-Math.PI / 2)
    .translate(x, y, z)
}

// a rod from a to b
function rod(a: Point, b: Point, radius: number) {
  const from = new THREE.Vector3(...a)
  const to = new THREE.Vector3(...b)
  const along = to.clone().sub(from)
  return new THREE.CylinderGeometry(radius, radius, along.length(), 10)
    .applyQuaternion(
      new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        along.clone().normalize(),
      ),
    )
    .translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)
}

// a flat piece with round corners, standing up and facing the front
function slab(w: number, h: number, depth: number, radius: number) {
  const x = -w / 2
  const y = -h / 2
  const quarter = Math.PI / 2
  const shape = new THREE.Shape()
    .moveTo(x + radius, y)
    .lineTo(x + w - radius, y)
    .absarc(x + w - radius, y + radius, radius, -quarter, 0, false)
    .lineTo(x + w, y + h - radius)
    .absarc(x + w - radius, y + h - radius, radius, 0, quarter, false)
    .lineTo(x + radius, y + h)
    .absarc(x + radius, y + h - radius, radius, quarter, quarter * 2, false)
    .lineTo(x, y + radius)
    .absarc(x + radius, y + radius, radius, quarter * 2, quarter * 3, false)
  return new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    curveSegments: 6,
  }).translate(0, 0, -depth / 2)
}

// my desk: an oak top on a white frame that goes up and down
export function table(): Part[] {
  // The wood runs along the table. Its photo is 80 cm of it by 40 cm, and
  // repeats over the top and its sides.
  const top = box(0, 0.74, 0, 1.6, 0.04, 0.8)
  const { position, normal, uv } = top.attributes
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i)
    const y = position.getY(i)
    const z = position.getZ(i)
    if (Math.abs(normal.getY(i)) > 0.5) uv.setXY(i, x / 0.8, z / 0.4)
    else if (Math.abs(normal.getX(i)) > 0.5) uv.setXY(i, z / 0.8, y / 0.4)
    else uv.setXY(i, x / 0.8, y / 0.4)
  }

  const parts: Part[] = [
    {
      geometry: top,
      surface: { photo: '/assets/desk/oak.jpg', tiled: true, lit: true },
    },
    colored(box(0, 0.7, 0, 1.2, 0.04, 0.06), FRAME),
    colored(box(0.5, 0.705, 0.37, 0.16, 0.03, 0.05), BLACK),
  ]
  ;[-0.6, 0.6].forEach((x) => {
    parts.push(colored(box(x, 0.39, 0, 0.07, 0.66, 0.05), FRAME))
    parts.push(colored(box(x, 0.045, 0, 0.07, 0.03, 0.7), FRAME))
  })
  return parts
}

// My screen, an LG UltraFine: the photo of its front, on a black body. It
// shows this very page, in a window that takes most of it.
export function screen(): Part[] {
  const front = new THREE.PlaneGeometry(0.68, 0.407).translate(0, 1.07, -0.184)
  const page = new THREE.PlaneGeometry(0.454, 0.3).translate(0, 1.066, -0.1834)
  return [
    {
      geometry: front,
      surface: { photo: '/assets/desk/screen.jpg', glow: true },
    },
    {
      geometry: page,
      surface: { photo: '/assets/desk/site.jpg', glow: true },
    },
    colored(box(0, 1.07, -0.2, 0.68, 0.407, 0.03), BLACK),
    colored(box(0, 0.9, -0.235, 0.045, 0.25, 0.03), BLACK),
    colored(box(0, 0.774, -0.2, 0.23, 0.012, 0.2), BLACK),
  ]
}

// The rows of keys of the keyboard, from the back one to the front one:
// how wide each key is, next to a letter key.
const KEYS = [
  Array(14).fill(14.5 / 14),
  Array(13).fill(1).concat(1.5),
  [1.5].concat(Array(13).fill(1)),
  [1.75].concat(Array(11).fill(1), 1.75),
  [2.25].concat(Array(10).fill(1), 2.25),
  [1, 1, 1, 1.25, 5, 1.25, 1, 1, 1, 1],
]

// My keyboard, an Apple Magic Keyboard: 27.9 cm wide and 11.5 cm deep, in
// aluminium, with white keys.
export function keyboard(): Part[] {
  const y = 0.768
  const z = 0.17
  // a letter key takes this much room, and the keys of the back row less
  const pitch = 0.0185
  const short = 0.011

  const keys: THREE.BufferGeometry[] = []
  let back = z - (short + pitch * 5) / 2
  KEYS.forEach((row, i) => {
    const deep = i === 0 ? short : pitch
    let left = (-14.5 * pitch) / 2
    row.forEach((wide: number) => {
      keys.push(
        box(
          left + (wide * pitch) / 2,
          y + 0.0075,
          back + deep / 2,
          wide * pitch - 0.0025,
          0.003,
          deep - 0.0025,
        ),
      )
      left += wide * pitch
    })
    back += deep
  })

  return [
    colored(
      slab(0.279, 0.115, 0.006, 0.01)
        .rotateX(-Math.PI / 2)
        .translate(0, y + 0.003, z),
      '#d3d4d8',
    ),
    colored(mergeGeometries(keys), WHITE),
  ]
}

// My mouse, a Logitech Lift: it stands up and leans, to be held like a
// handshake. It is 7 cm wide, 10.8 cm long and 7.1 cm tall.
export function mouse(): Part[] {
  // a ball, flat under, that leans to the left and gets thinner as it goes up
  const body = new THREE.SphereGeometry(1, 28, 18)
  const position = body.attributes.position
  for (let i = 0; i < position.count; i++) {
    const up = Math.max(position.getY(i), 0)
    position.setXYZ(
      i,
      0.035 * position.getX(i) * (1 - 0.3 * up) - 0.016 * Math.pow(up, 1.3),
      0.071 * Math.pow(up, 0.85),
      0.054 * position.getZ(i) * (1 - 0.18 * up),
    )
  }
  body.computeVertexNormals()

  return [
    colored(body.translate(0.24, 0.768, 0.17), '#ecebe8'),
    // its wheel, on the side the fingers are
    colored(
      new THREE.CylinderGeometry(0.008, 0.008, 0.006, 14)
        .rotateZ(Math.PI / 2 - 0.5)
        .translate(0.262, 0.808, 0.138),
      '#bcbcbc',
    ),
  ]
}

// My laptop, a MacBook Pro 14": 31.26 cm wide, 22.12 cm deep and 1.55 cm
// thick. It is closed, and stands on its long side in an oak dock.
export function laptop(): Part[] {
  const stand = (geometry: THREE.BufferGeometry) =>
    geometry.translate(-0.55, 0.8866, -0.22)
  const logo = (points: [number, number][]) =>
    stand(
      new THREE.ShapeGeometry(
        new THREE.Shape(
          points.map(([x, y]) => new THREE.Vector2(x * 0.05, y * 0.05)),
        ),
      ).translate(0, 0, 0.0082),
    )

  return [
    colored(stand(slab(0.3126, 0.2212, 0.0155, 0.012)), SPACE_GREY),
    colored(logo(APPLE), '#5d5b59'),
    colored(logo(LEAF), '#5d5b59'),
    colored(box(-0.55, 0.772, -0.22, 0.2, 0.008, 0.1), OAK),
    colored(box(-0.55, 0.7855, -0.189, 0.2, 0.035, 0.038), OAK),
    colored(box(-0.55, 0.7855, -0.251, 0.2, 0.035, 0.038), OAK),
  ]
}

// My coffee: the photo of it from above, in its cup, a white one without a
// handle, painted with two rows of blue squares.
export function coffee(): Part[] {
  const x = -0.3
  const y = 0.768
  const z = 0.12
  // the cup is wider at the top
  const radius = (height: number) =>
    0.0325 + (0.0075 * (height - 0.003)) / 0.073

  // only the middle of the photo, where the coffee is
  const top = new THREE.CircleGeometry(0.0345, 32)
  const uv = top.attributes.uv
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(
      i,
      0.5 + (uv.getX(i) - 0.5) * 0.88,
      0.5 + (uv.getY(i) - 0.5) * 0.88,
    )
  }

  // the squares, laid on the side of the cup
  const positions: number[] = []
  const corner = (angle: number, height: number) => {
    const out = radius(height) + 0.0004
    return [x + out * Math.cos(angle), y + height, z + out * Math.sin(angle)]
  }
  ;[
    [0.012, 0.036],
    [0.042, 0.066],
  ].forEach(([low, high]) => {
    for (let square = 0; square < 8; square++) {
      for (let step = 0; step < 4; step++) {
        const from = ((square + 0.14 + 0.18 * step) / 8) * Math.PI * 2
        const to = ((square + 0.14 + 0.18 * (step + 1)) / 8) * Math.PI * 2
        positions.push(
          ...corner(from, low),
          ...corner(to, low),
          ...corner(to, high),
          ...corner(from, low),
          ...corner(to, high),
          ...corner(from, high),
        )
      }
    }
  })
  const squares = new THREE.BufferGeometry()
  squares.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, 3),
  )
  squares.computeVertexNormals()

  return [
    colored(
      turned(x, y, z, [
        [0, 0],
        [0.03, 0],
        [0.0325, 0.003],
        [0.04, 0.076],
        [0.037, 0.076],
        [0.0345, 0.064],
      ]),
      CERAMIC,
    ),
    colored(squares, COBALT),
    {
      geometry: top.rotateX(-Math.PI / 2).translate(x, y + 0.066, z),
      surface: { photo: '/assets/desk/coffee.jpg' },
    },
  ]
}

// The front of the CO2 monitor in its photo, which was not taken from the
// front: its four corners, clockwise from the top left one, measured from
// the top left of the photo.
const DISPLAY = [
  [0.106, 0.063],
  [0.931, 0.177],
  [0.833, 0.909],
  [0.033, 0.686],
]

// where a point of that front, from (0, 0) at its top left to (1, 1) at its
// bottom right, is in the photo
function inPhoto(s: number, t: number) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = DISPLAY
  const dx1 = x1 - x2
  const dx2 = x3 - x2
  const dy1 = y1 - y2
  const dy2 = y3 - y2
  const sx = x0 - x1 + x2 - x3
  const sy = y0 - y1 + y2 - y3
  const g = (sx * dy2 - dx2 * sy) / (dx1 * dy2 - dx2 * dy1)
  const h = (dx1 * sy - sx * dy1) / (dx1 * dy2 - dx2 * dy1)
  const w = g * s + h * t + 1
  return [
    ((x1 - x0 + g * x1) * s + (x3 - x0 + h * x3) * t + x0) / w,
    ((y1 - y0 + g * y1) * s + (y3 - y0 + h * y3) * t + y0) / w,
  ]
}

// my CO2 monitor: the photo of its front, on a white body that leans back
export function detector(): Part[] {
  const lean = (geometry: THREE.BufferGeometry) =>
    geometry.rotateX(-0.2).translate(-0.63, 0.809, -0.06)

  // the photo covers the front but for its round corners
  const front = new THREE.PlaneGeometry(0.074, 0.074, 6, 6)
  const position = front.attributes.position
  for (let i = 0; i < position.count; i++) {
    const [u, v] = inPhoto(
      0.5 + position.getX(i) / 0.082,
      0.5 - position.getY(i) / 0.082,
    )
    front.attributes.uv.setXY(i, u, 1 - v)
  }

  return [
    colored(lean(slab(0.082, 0.082, 0.024, 0.012)), WHITE),
    {
      geometry: lean(front.translate(0, 0, 0.0123)),
      surface: { photo: '/assets/desk/detector.jpg' },
    },
  ]
}

// The outline of a leaf in its photo, from the place where its stem arrives
// and around. The photo is 385 by 495, measured from its top left corner.
const OUTLINE: [number, number][] = [
  [0.42, 0.19],
  [0.5, 0.08],
  [0.66, 0.03],
  [0.82, 0.05],
  [0.9, 0.14],
  [0.95, 0.3],
  [0.93, 0.45],
  [0.89, 0.58],
  [0.8, 0.74],
  [0.66, 0.84],
  [0.48, 0.965],
  [0.3, 0.86],
  [0.17, 0.7],
  [0.07, 0.52],
  [0.05, 0.36],
  [0.09, 0.22],
  [0.2, 0.12],
  [0.33, 0.12],
]

// where the leaves of the plant are: the way they point around the pot, how
// high and far from it their stem goes, how long they are and how much they
// lean, from standing up (0) to hanging down
const LEAVES = [
  { turn: 0.5, height: 0.34, reach: 0.12, length: 0.3, lean: 1.25 },
  { turn: 1.9, height: 0.28, reach: 0.1, length: 0.26, lean: 1.35 },
  { turn: 3, height: 0.36, reach: 0.12, length: 0.27, lean: 1.2 },
  { turn: -2.3, height: 0.42, reach: 0.08, length: 0.24, lean: 1 },
  { turn: -1.2, height: 0.44, reach: 0.07, length: 0.25, lean: 0.9 },
  { turn: -0.3, height: 0.3, reach: 0.14, length: 0.28, lean: 1.4 },
  { turn: 1.2, height: 0.2, reach: 0.13, length: 0.2, lean: 1.5 },
]

// One leaf, cut out of its photo: it lies in x and y, from its stem at the
// origin to its tip up along y, a little curved.
function leaf(length: number, mirrored: boolean) {
  const [left, top] = OUTLINE[0]
  const tall = length / 0.775
  const wide = (tall * 385) / 495
  const side = mirrored ? -1 : 1

  const geometry = new THREE.ShapeGeometry(
    new THREE.Shape(
      OUTLINE.map(
        ([u, v]) =>
          new THREE.Vector2((u - left) * wide * side, (v - top) * tall),
      ),
    ),
  )
  const position = geometry.attributes.position
  const uv = geometry.attributes.uv
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i)
    const y = position.getY(i)
    uv.setXY(i, left + (x * side) / wide, 1 - (top + y / tall))
    // its sides come up, and its tip goes down
    position.setZ(i, (0.5 * x * x) / wide - (0.35 * y * y) / tall)
  }
  geometry.computeVertexNormals()
  return geometry
}

// my plant, a monstera in a dark pot: its leaves come from a photo
export function plant(): Part[] {
  const x = 0.62
  const y = 0.768
  const z = -0.22
  const soil = y + 0.152
  const up = new THREE.Vector3(0, 1, 0)
  const light = new THREE.Vector3(-0.35, 0.8, 0.5).normalize()

  const parts = [
    colored(
      turned(x, y, z, [
        [0, 0],
        [0.05, 0],
        [0.076, 0.03],
        [0.09, 0.08],
        [0.088, 0.13],
        [0.078, 0.16],
        [0.073, 0.166],
        [0.066, 0.16],
      ]),
      POT,
    ),
    colored(disc(x, soil, z, 0.066), SOIL),
  ]

  LEAVES.forEach(({ turn, height, reach, length, lean }, i) => {
    const out = new THREE.Vector3(Math.cos(turn), 0, Math.sin(turn))
    const foot = new THREE.Vector3(x, soil, z).addScaledVector(out, 0.02)
    const tip = new THREE.Vector3(x, soil + height, z).addScaledVector(
      out,
      reach,
    )
    const bend = new THREE.Vector3(x, soil + height * 0.8, z).addScaledVector(
      out,
      reach * 0.25,
    )
    // the stem and its leaf bend together, from the foot of the stem
    const sway = { pivot: foot.toArray(), phase: i * 1.3 }
    parts.push({
      ...colored(
        new THREE.TubeGeometry(
          new THREE.QuadraticBezierCurve3(foot, bend, tip),
          10,
          0.0045,
          5,
        ),
        STEM,
      ),
      sway,
    })

    // the leaf goes on from the end of its stem, its face turned up
    const along = out
      .clone()
      .multiplyScalar(Math.sin(lean))
      .setY(Math.cos(lean))
    const face = up.clone().addScaledVector(along, -up.dot(along)).normalize()
    const geometry = leaf(length, i % 2 === 1).applyMatrix4(
      new THREE.Matrix4()
        .makeBasis(along.clone().cross(face), along, face)
        .setPosition(tip),
    )

    // the leaves that face the light are brighter
    const shade = 0.72 + 0.33 * Math.max(0, face.dot(light))
    const colors = new Float32Array(geometry.attributes.position.count * 3)
    geometry.setAttribute(
      'color',
      new THREE.BufferAttribute(colors.fill(shade), 3),
    )
    parts.push({
      geometry,
      surface: { photo: '/assets/desk/leaf.jpg', cutout: true },
      sway,
    })
  })

  return parts
}

// where the arm of the lamp goes: from its foot on the table, up, then over
// the screen to its head
export const LAMP: { arm: Point[]; head: Point } = {
  arm: [
    [0.74, 0.79, -0.37],
    [0.74, 1.12, -0.37],
    [0.42, 1.5, -0.4],
    [0, 1.46, -0.2],
  ],
  head: [-0.09, 1.43, -0.12],
}

// my lamp: a black arm on a heavy foot, with a round head
export function lamp(): Part[] {
  const { arm, head } = LAMP
  const parts = [
    colored(box(0.74, 0.788, -0.37, 0.06, 0.04, 0.06), BLACK),
    colored(rod(arm[3], head, 0.007), BLACK),
    colored(
      new THREE.CylinderGeometry(0.09, 0.09, 0.016, 28).translate(...head),
      BLACK,
    ),
    // the part of its head that shines
    {
      geometry: disc(head[0], head[1] - 0.0085, head[2], 0.075),
      surface: { color: '#ffe3b0', glow: true },
    },
  ]
  for (let i = 1; i < arm.length; i++) {
    parts.push(colored(rod(arm[i - 1], arm[i], 0.008), BLACK))
    parts.push(
      colored(
        new THREE.SphereGeometry(0.015, 12, 8).translate(...arm[i]),
        BLACK,
      ),
    )
  }
  return parts
}
