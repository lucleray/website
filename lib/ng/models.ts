import * as THREE from 'three'
import type { Surface } from './sketch'

// The real objects of my desk, built from their photos and their sizes. Like
// the drawings, they are in meters: x runs along the table, y goes up and z
// comes to the front.

export interface Part {
  geometry: THREE.BufferGeometry
  surface: Surface
}

type Point = [number, number, number]

const BLACK = '#1b1b1d'
const FRAME = '#f1f0ec'
const WOOD = '#b97c3a'
const ALUMINIUM = '#8d8e92'
const GLAZE = '#6f9a86'
const WHITE = '#f4f2ec'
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
  const parts = [
    colored(box(0, 0.74, 0, 1.6, 0.04, 0.8), WOOD),
    colored(box(0, 0.7, 0, 1.2, 0.04, 0.06), FRAME),
    colored(box(0.5, 0.705, 0.37, 0.16, 0.03, 0.05), BLACK),
  ]
  ;[-0.6, 0.6].forEach((x) => {
    parts.push(colored(box(x, 0.39, 0, 0.07, 0.66, 0.05), FRAME))
    parts.push(colored(box(x, 0.045, 0, 0.07, 0.03, 0.7), FRAME))
  })
  return parts
}

// my screen, an LG UltraFine: the photo of its front, on a black body
export function screen(): Part[] {
  const front = new THREE.PlaneGeometry(0.68, 0.407).translate(0, 1.07, -0.184)
  return [
    { geometry: front, surface: { photo: '/assets/ng/screen.jpg' } },
    colored(box(0, 1.07, -0.2, 0.68, 0.407, 0.03), BLACK),
    colored(box(0, 0.9, -0.235, 0.045, 0.25, 0.03), BLACK),
    colored(box(0, 0.774, -0.2, 0.23, 0.012, 0.2), BLACK),
  ]
}

// My laptop, a MacBook Pro 14": 31.26 cm wide, 22.12 cm deep and 1.55 cm
// thick. It is open on a stand, and seen from the back of its lid.
export function laptop(): Part[] {
  const tilt = (geometry: THREE.BufferGeometry) =>
    geometry.rotateX(-0.3).translate(-0.55, 0.9, -0.22)
  const logo = (points: [number, number][]) =>
    tilt(
      new THREE.ShapeGeometry(
        new THREE.Shape(
          points.map(([x, y]) => new THREE.Vector2(x * 0.05, y * 0.05)),
        ),
      ).translate(0, 0, 0.0032),
    )

  return [
    colored(tilt(slab(0.3126, 0.2212, 0.005, 0.012)), ALUMINIUM),
    colored(logo(APPLE), '#c9cace'),
    colored(logo(LEAF), '#c9cace'),
    colored(
      slab(0.3126, 0.2212, 0.011, 0.012)
        .rotateX(-Math.PI / 2)
        .translate(-0.55, 0.785, -0.298),
      ALUMINIUM,
    ),
    colored(box(-0.55, 0.7695, -0.29, 0.22, 0.019, 0.18), '#cfd0d3'),
  ]
}

// my coffee: the photo of it from above, in its green mug
export function coffee(): Part[] {
  const x = -0.3
  const y = 0.768
  const z = 0.12

  // only the middle of the photo, where the coffee is
  const top = new THREE.CircleGeometry(0.039, 32)
  const uv = top.attributes.uv
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(
      i,
      0.5 + (uv.getX(i) - 0.5) * 0.88,
      0.5 + (uv.getY(i) - 0.5) * 0.88,
    )
  }

  return [
    colored(
      turned(x, y, z, [
        [0, 0],
        [0.028, 0],
        [0.041, 0.004],
        [0.045, 0.03],
        [0.045, 0.086],
        [0.039, 0.086],
        [0.039, 0.076],
      ]),
      GLAZE,
    ),
    colored(
      new THREE.RingGeometry(0.039, 0.045, 28)
        .rotateX(-Math.PI / 2)
        .translate(x, y + 0.0862, z),
      WHITE,
    ),
    colored(
      new THREE.CylinderGeometry(0.0388, 0.0388, 0.012, 28, 1, true).translate(
        x,
        y + 0.08,
        z,
      ),
      WHITE,
    ),
    {
      geometry: top.rotateX(-Math.PI / 2).translate(x, y + 0.079, z),
      surface: { photo: '/assets/ng/coffee.jpg' },
    },
    colored(
      new THREE.TorusGeometry(0.024, 0.0055, 8, 16, Math.PI)
        .rotateZ(-Math.PI / 2)
        .translate(x + 0.045, y + 0.045, z),
      GLAZE,
    ),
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
    parts.push(
      colored(
        new THREE.TubeGeometry(
          new THREE.QuadraticBezierCurve3(foot, bend, tip),
          10,
          0.0045,
          5,
        ),
        STEM,
      ),
    )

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
      surface: { photo: '/assets/ng/leaf.jpg', cutout: true },
    })
  })

  return parts
}

// where the arm of the lamp goes: from its clamp on the table, up, then over
// the screen to its head
export const LAMP: { arm: Point[]; head: Point } = {
  arm: [
    [0.74, 0.762, -0.38],
    [0.74, 1.12, -0.38],
    [0.42, 1.5, -0.36],
    [0, 1.46, -0.25],
  ],
  head: [-0.09, 1.43, -0.22],
}

// my lamp: a black arm clamped to the table, with a round head
export function lamp(): Part[] {
  const { arm, head } = LAMP
  const parts = [
    colored(box(0.74, 0.745, -0.385, 0.05, 0.07, 0.05), BLACK),
    colored(rod(arm[3], head, 0.007), BLACK),
    colored(
      new THREE.CylinderGeometry(0.09, 0.09, 0.016, 28).translate(...head),
      BLACK,
    ),
    colored(disc(head[0], head[1] - 0.0085, head[2], 0.075), '#ffe3b0'),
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
