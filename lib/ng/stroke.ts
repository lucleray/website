import * as THREE from 'three'
import { Sketch } from './sketch'

// how deep the line of an open stroke is, in pixels
const DEPTH = 22

// Ramer-Douglas-Peucker: drops the points that do not change the shape
function simplify(points: THREE.Vector2[], tolerance: number) {
  if (points.length < 3) return points.slice()

  const keep = points.map(() => false)
  keep[0] = keep[points.length - 1] = true
  const stack = [[0, points.length - 1]]

  while (stack.length > 0) {
    const [first, last] = stack.pop()
    const a = points[first]
    const b = points[last]
    const length = a.distanceTo(b)

    let index = -1
    let farthest = tolerance
    for (let i = first + 1; i < last; i++) {
      const p = points[i]
      const distance =
        length === 0
          ? p.distanceTo(a)
          : Math.abs((b.x - a.x) * (a.y - p.y) - (a.x - p.x) * (b.y - a.y)) /
            length
      if (distance > farthest) {
        farthest = distance
        index = i
      }
    }

    if (index !== -1) {
      keep[index] = true
      stack.push([first, index], [index, last])
    }
  }

  return points.filter((_, i) => keep[i])
}

function intersects(
  a: THREE.Vector2,
  b: THREE.Vector2,
  c: THREE.Vector2,
  d: THREE.Vector2,
) {
  const side = (p: THREE.Vector2, q: THREE.Vector2, r: THREE.Vector2) =>
    (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x)
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0
}

// whether the closed outline crosses itself
function crosses(points: THREE.Vector2[]) {
  const count = points.length
  for (let i = 0; i < count; i++) {
    for (let j = i + 2; j < count; j++) {
      if (i === 0 && j === count - 1) continue
      if (
        intersects(
          points[i],
          points[(i + 1) % count],
          points[j],
          points[(j + 1) % count],
        )
      ) {
        return true
      }
    }
  }
  return false
}

function box(points: THREE.Vector2[], depth: number) {
  const hull: number[] = []
  points.forEach((p) => hull.push(p.x, p.y, -depth / 2, p.x, p.y, depth / 2))
  return new Float32Array(hull)
}

// Adds the stroke of a thick pen to a piece: the outline around the path,
// `half` away from it on each side, with some depth.
export function ribbon(
  sketch: Sketch,
  points: THREE.Vector2[],
  half: number,
  depth: number,
) {
  const left: THREE.Vector2[] = []
  const right: THREE.Vector2[] = []

  points.forEach((point, i) => {
    const before =
      i > 0
        ? point
            .clone()
            .sub(points[i - 1])
            .normalize()
        : null
    const after =
      i < points.length - 1
        ? points[i + 1].clone().sub(point).normalize()
        : null
    const direction = after || before
    const tangent = direction.clone()
    if (before && after) tangent.add(before)
    if (tangent.lengthSq() < 1e-6) tangent.copy(direction)
    tangent.normalize()

    // wider in the corners, so that the stroke keeps its width around them
    const width = half / Math.max(tangent.dot(direction), 0.5)
    const normal = new THREE.Vector2(-tangent.y, tangent.x).multiplyScalar(
      width,
    )
    left.push(point.clone().add(normal))
    right.push(point.clone().sub(normal))

    if (after) {
      const next = points[i + 1]
      const side = new THREE.Vector2(-after.y, after.x).multiplyScalar(half)
      sketch.hulls.push(
        box(
          [
            point.clone().add(side),
            point.clone().sub(side),
            next.clone().sub(side),
            next.clone().add(side),
          ],
          depth,
        ),
      )
    }
  })

  sketch.prism(
    left.concat(right.reverse()),
    -depth / 2,
    depth / 2,
    undefined,
    false,
  )
}

// Turns a stroke drawn on a plane into a 3D piece: a closed stroke becomes a
// solid of that shape, an open one becomes a line with some depth.
export function strokeToSketch(stroke: THREE.Vector2[]) {
  let points = simplify(stroke, 1)

  let length = 0
  for (let i = 1; i < points.length; i++) {
    length += points[i].distanceTo(points[i - 1])
  }
  if (length < 14) return null

  const sketch = new Sketch()
  const gap = points[0].distanceTo(points[points.length - 1])
  const area = Math.abs(THREE.ShapeUtils.area(points))
  const closed =
    points.length >= 4 && gap < Math.max(24, length * 0.12) && area > 400

  if (closed) {
    if (gap < 3) points = points.slice(0, -1)
    if (THREE.ShapeUtils.area(points) < 0) points.reverse()
  }

  if (closed && !crosses(points)) {
    const depth = Math.min(Math.max(Math.sqrt(area) * 0.4, 14), 80)
    sketch.prism(points, -depth / 2, depth / 2, undefined, false)
    THREE.ShapeUtils.triangulateShape(points.slice(), []).forEach(
      (triangle) => {
        sketch.hulls.push(
          box(
            triangle.map((i) => points[i]),
            depth,
          ),
        )
      },
    )
    return sketch
  }

  sketch.band(points, -DEPTH / 2, DEPTH / 2)
  return sketch
}
