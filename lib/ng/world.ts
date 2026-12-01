import * as THREE from 'three'
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js'
import type { RigidBody } from '@dimforge/rapier3d-compat'
import { content } from './content'
import { buildDesk } from './desk'
import type { Sketch } from './sketch'
import { strokeToSketch } from './stroke'
import {
  Letter,
  layoutText,
  letterGeometry,
  letterHull,
  UNDERLINE,
} from './text'

// The world is measured in CSS pixels: its origin is the top left corner of
// the page and, at rest, the plane z = 0 lines up with the screen.

const FOV = 30
// nothing weighs anything, but everything slows down a little
const DRAG = 0.5
const GRAB = { stiffness: 140, damping: 22, spin: 4 }
// how far pieces can drift to the front or to the back
const DEPTH = 350
// how far a pointer can move, in pixels, and still count as a click
const CLICK = 6
const RESET_TIME = 600
const DESK = { pitch: 0.6, yaw: 0.44, width: 3.5, height: 2.9 }

interface Pose {
  position: THREE.Vector3
  quaternion: THREE.Quaternion
}

interface Item {
  body: RigidBody
  object: THREE.Object3D
  home: Pose
  from?: Pose
  sketch?: Sketch
  href?: string
  drawn?: boolean
}

interface Point {
  x: number
  y: number
}

export interface Options {
  open(href: string): void
  // called when the world leaves its initial state, and when it is back to it
  onChange(touched: boolean): void
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max)
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

export async function createWorld(container: HTMLElement, options: Options) {
  const RAPIER = await import('@dimforge/rapier3d-compat')
  await RAPIER.init()

  const renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.setClearColor(0x000000)
  const canvas = renderer.domElement
  canvas.style.cssText = 'display:block;touch-action:none;cursor:crosshair'
  container.appendChild(canvas)

  // the stroke being drawn, before it becomes a piece of the world
  const draft = document.createElement('canvas')
  draft.style.cssText =
    'position:absolute;inset:0;width:100%;height:100%;pointer-events:none'
  container.appendChild(draft)
  const pen = draft.getContext('2d')

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(FOV, 1, 10, 20000)
  const target = new THREE.Vector3()
  const view = { yaw: 0, pitch: 0, zoom: 1 }
  const goal = { yaw: 0, pitch: 0, zoom: 1 }

  const faces = new THREE.MeshBasicMaterial({ color: 0xe8e8e8 })
  const sides = new THREE.MeshBasicMaterial({ color: 0x5c5c5c })
  const letterMaterials = [faces, sides]
  const underlineMaterials = [sides, sides, sides, sides, faces, faces]
  const fill = new THREE.MeshBasicMaterial({
    color: 0x000000,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  })
  const line = new LineMaterial({ color: 0x8c8c8c, linewidth: 1.5 })

  const world = new RAPIER.World({ x: 0, y: 0, z: 0 })
  world.lengthUnit = 30

  let items: Item[] = []
  let geometries: Record<string, THREE.BufferGeometry> = {}
  let width = 0
  let height = 0
  let touched = false
  let dirty = true
  let resetStart = 0
  let frame = 0
  let last = performance.now()

  const pointers = new Map<number, Point>()
  let hover: Point | null = null
  let stroke: Point[] | null = null
  let pinch: { x: number; y: number; spread: number } | null = null
  let grab: {
    item: Item
    local: THREE.Vector3
    plane: THREE.Plane
    target: THREE.Vector3
    start: Point
    travel: number
  } | null = null

  const raycaster = new THREE.Raycaster()
  const ndc = new THREE.Vector2()
  const anchor = new THREE.Vector3()
  const pull = new THREE.Vector3()

  function touch() {
    if (touched) return
    touched = true
    options.onChange(true)
  }

  function addItem(
    object: THREE.Object3D,
    hulls: Float32Array[],
    pose: Pose,
    extra?: Partial<Item>,
  ) {
    const body = world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(pose.position.x, pose.position.y, pose.position.z)
        .setRotation(pose.quaternion)
        .setLinearDamping(DRAG)
        .setAngularDamping(DRAG),
    )
    hulls.forEach((points) => {
      const collider = RAPIER.ColliderDesc.convexHull(points)
      if (collider)
        world.createCollider(
          collider.setRestitution(0.5).setFriction(0.2),
          body,
        )
    })

    object.position.copy(pose.position)
    object.quaternion.copy(pose.quaternion)
    scene.add(object)

    const item: Item = { body, object, home: pose, ...extra }
    body.userData = item
    items.push(item)
    return item
  }

  function discard(item: Item) {
    scene.remove(item.object)
    world.removeRigidBody(item.body)
    item.object.traverse((child) => {
      const geometry = (child as THREE.Mesh).geometry
      if (geometry) geometry.dispose()
    })
  }

  function addLetter(
    letter: Letter,
    size: number,
    depth: number,
    x: number,
    y: number,
  ) {
    if (!geometries[letter.char]) {
      geometries[letter.char] = letterGeometry(letter.char, size, depth)
    }
    const mesh = new THREE.Mesh(geometries[letter.char], letterMaterials)

    if (letter.href) {
      const underline = new THREE.Mesh(
        new THREE.BoxGeometry(
          letter.underline,
          UNDERLINE.thickness * size,
          depth,
        ),
        underlineMaterials,
      )
      underline.position.set(letter.underline / 2, UNDERLINE.y * size, 0)
      mesh.add(underline)
    }

    const position = new THREE.Vector3(x + letter.x, y + letter.y, 0)
    addItem(
      mesh,
      [letterHull(letter, size, depth)],
      { position, quaternion: new THREE.Quaternion() },
      { href: letter.href },
    )
  }

  // places the desk in the middle of a rectangle of the page
  function addDesk(left: number, top: number, right: number, bottom: number) {
    const scale = Math.min(
      (right - left) / DESK.width,
      (bottom - top) / DESK.height,
      240,
    )
    if (scale < 30) return

    const quaternion = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(DESK.pitch, DESK.yaw, 0),
    )
    const pieces = buildDesk(scale).map((piece) => {
      const object = piece.sketch.build(fill, line)
      object.position.copy(piece.origin).applyQuaternion(quaternion)
      object.quaternion.copy(quaternion)
      object.updateMatrixWorld()
      return { object, sketch: piece.sketch }
    })

    const bounds = new THREE.Box3()
    pieces.forEach(({ object }) => bounds.expandByObject(object.children[0]))
    const center = bounds.getCenter(new THREE.Vector3())
    const shift = new THREE.Vector3(
      (left + right) / 2,
      -(top + bottom) / 2,
      0,
    ).sub(center)

    pieces.forEach(({ object, sketch }) => {
      const position = object.position.clone().add(shift)
      addItem(
        object,
        sketch.hulls,
        { position, quaternion: quaternion.clone() },
        { sketch },
      )
    })
  }

  function build() {
    const pad = width < 700 ? 24 : 48
    const wide = width >= 860 && width > height
    const column = wide ? Math.min(width * 0.45, 640) - pad : width - pad * 2
    const room = wide ? height - pad * 2 - 24 : (height - pad * 2) * 0.55

    // the largest text that fits
    let size = wide ? 56 : 40
    let text = layoutText(content, size, column)
    while (size > 12 && text.height > room) {
      size--
      text = layoutText(content, size, column)
    }
    text.letters.forEach((letter) =>
      addLetter(letter, size, size * 0.22, pad, -pad),
    )

    if (wide) {
      addDesk(pad * 2 + column, pad, width - pad, height - pad)
    } else {
      addDesk(pad, pad * 1.5 + text.height, width - pad, height - pad - 16)
    }

    // the first step lets the world know where everything is, for picking
    world.step()
  }

  function clear() {
    items.forEach(discard)
    items = []
    geometries = {}
  }

  function placeCamera() {
    const far = (height / 2 / Math.tan((FOV * Math.PI) / 360)) * view.zoom
    camera.position
      .set(
        Math.sin(view.yaw) * Math.cos(view.pitch),
        Math.sin(view.pitch),
        Math.cos(view.yaw) * Math.cos(view.pitch),
      )
      .multiplyScalar(far)
      .add(target)
    camera.lookAt(target)
    camera.updateMatrixWorld()
  }

  function moveCamera(dt: number) {
    const left =
      Math.abs(goal.yaw - view.yaw) +
      Math.abs(goal.pitch - view.pitch) +
      Math.abs(goal.zoom - view.zoom)
    if (left < 1e-4) return false

    const ease = 1 - Math.exp(-dt * 12)
    view.yaw += (goal.yaw - view.yaw) * ease
    view.pitch += (goal.pitch - view.pitch) * ease
    view.zoom += (goal.zoom - view.zoom) * ease
    placeCamera()
    return true
  }

  function look(yaw: number, pitch: number, zoom: number) {
    goal.yaw = clamp(goal.yaw + yaw, -1.2, 1.2)
    goal.pitch = clamp(goal.pitch + pitch, -1, 1)
    goal.zoom = clamp(goal.zoom * zoom, 0.5, 2.5)
    touch()
  }

  function rayAt(point: Point) {
    ndc.set((point.x / width) * 2 - 1, 1 - (point.y / height) * 2)
    raycaster.setFromCamera(ndc, camera)
    return raycaster.ray
  }

  function pick(point: Point) {
    const ray = rayAt(point)
    const hit = world.castRay(
      new RAPIER.Ray(ray.origin, ray.direction),
      1e5,
      true,
    )
    if (!hit) return null
    return {
      item: hit.collider.parent().userData as Item,
      point: ray.at(hit.timeOfImpact, new THREE.Vector3()),
    }
  }

  function sync(item: Item) {
    const position = item.body.translation()
    const rotation = item.body.rotation()
    item.object.position.set(position.x, position.y, position.z)
    item.object.quaternion.set(rotation.x, rotation.y, rotation.z, rotation.w)
  }

  // pulls the grabbed piece towards the pointer, as if tied to it by a spring
  function pullGrabbed(dt: number) {
    if (!grab) return
    const body = grab.item.body
    anchor
      .copy(grab.local)
      .applyQuaternion(body.rotation())
      .add(body.translation())
    pull.copy(grab.target).sub(anchor).clampLength(0, 500)

    const velocity = body.velocityAtPoint(anchor)
    const k = body.mass() * dt
    body.applyImpulseAtPoint(
      {
        x: (pull.x * GRAB.stiffness - velocity.x * GRAB.damping) * k,
        y: (pull.y * GRAB.stiffness - velocity.y * GRAB.damping) * k,
        z: (pull.z * GRAB.stiffness - velocity.z * GRAB.damping) * k,
      },
      anchor,
      true,
    )
  }

  // gently brings back the pieces that float away from the page
  function contain(awake: Item[], dt: number) {
    awake.forEach(({ body }) => {
      const p = body.translation()
      const x = p.x < 0 ? -p.x : p.x > width ? width - p.x : 0
      const y = p.y > 0 ? -p.y : p.y < -height ? -height - p.y : 0
      const z = Math.abs(p.z) > DEPTH ? Math.sign(p.z) * DEPTH - p.z : 0
      if (x === 0 && y === 0 && z === 0) return
      const k = body.mass() * 12 * dt
      body.applyImpulse({ x: x * k, y: y * k, z: z * k }, true)
    })
  }

  function release() {
    if (!grab) return
    grab.item.body.setAngularDamping(DRAG)
    grab = null
    canvas.style.cursor = 'crosshair'
  }

  function drawDraft() {
    pen.clearRect(0, 0, width, height)
    if (!stroke || stroke.length < 2) return
    pen.beginPath()
    stroke.forEach((point, i) =>
      i === 0 ? pen.moveTo(point.x, point.y) : pen.lineTo(point.x, point.y),
    )
    pen.strokeStyle = '#fff'
    pen.lineWidth = 2
    pen.lineJoin = pen.lineCap = 'round'
    pen.stroke()
  }

  // lifts the stroke off the screen: it becomes a piece of the world, on the
  // plane that faces the camera
  function finishStroke() {
    const points = stroke
    stroke = null
    drawDraft()
    if (points.length < 3) return

    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(
      camera.getWorldDirection(new THREE.Vector3()),
      target,
    )
    const lifted = points
      .map((point) => rayAt(point).intersectPlane(plane, new THREE.Vector3()))
      .filter(Boolean)
    const position = new THREE.Box3()
      .setFromPoints(lifted)
      .getCenter(new THREE.Vector3())
    const quaternion = camera.quaternion.clone()
    const flat = quaternion.clone().invert()

    const sketch = strokeToSketch(
      lifted.map((point) => {
        point.sub(position).applyQuaternion(flat)
        return new THREE.Vector2(point.x, point.y)
      }),
    )
    if (!sketch) return

    const item = addItem(
      sketch.build(fill, line),
      sketch.hulls,
      { position, quaternion },
      { sketch, drawn: true },
    )
    // a slow spin, to show that it is not flat anymore
    const spin = () => (Math.random() - 0.5) * 1.6
    item.body.setAngvel({ x: spin(), y: spin(), z: spin() / 4 }, true)
    touch()
  }

  function locate(event: PointerEvent): Point {
    const rect = canvas.getBoundingClientRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }

  function fingers() {
    const points: Point[] = []
    pointers.forEach((point) => points.push(point))
    const [a, b] = points
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, spread: distance(a, b) }
  }

  function onPointerDown(event: PointerEvent) {
    if (resetStart || (event.pointerType === 'mouse' && event.button !== 0))
      return
    const point = locate(event)
    pointers.set(event.pointerId, point)
    canvas.setPointerCapture(event.pointerId)

    // a second finger: look around instead
    if (pointers.size > 1) {
      release()
      stroke = null
      drawDraft()
      pinch = fingers()
      return
    }

    const hit = pick(point)
    if (!hit) {
      stroke = [point]
      return
    }

    const body = hit.item.body
    const rotation = body.rotation()
    grab = {
      item: hit.item,
      local: hit.point
        .clone()
        .sub(body.translation())
        .applyQuaternion(
          new THREE.Quaternion(
            rotation.x,
            rotation.y,
            rotation.z,
            rotation.w,
          ).invert(),
        ),
      plane: new THREE.Plane().setFromNormalAndCoplanarPoint(
        camera.getWorldDirection(new THREE.Vector3()),
        hit.point,
      ),
      target: hit.point,
      start: point,
      travel: 0,
    }
    body.setAngularDamping(GRAB.spin)
    canvas.style.cursor = 'grabbing'
  }

  function onPointerMove(event: PointerEvent) {
    const point = locate(event)
    if (!pointers.has(event.pointerId)) {
      hover = point
      return
    }
    pointers.set(event.pointerId, point)

    if (pinch) {
      const now = fingers()
      look(
        (pinch.x - now.x) * 0.006,
        (now.y - pinch.y) * 0.006,
        pinch.spread / Math.max(now.spread, 1),
      )
      pinch = now
    } else if (grab) {
      grab.travel = Math.max(grab.travel, distance(point, grab.start))
      if (grab.travel > CLICK) touch()
      rayAt(point).intersectPlane(grab.plane, grab.target)
    } else if (stroke && distance(point, stroke[stroke.length - 1]) > 1.5) {
      stroke.push(point)
      drawDraft()
    }
  }

  function onPointerUp(event: PointerEvent) {
    if (!pointers.delete(event.pointerId)) return

    if (pinch) {
      if (pointers.size < 2) pinch = null
    } else if (grab) {
      const { item, travel } = grab
      release()
      if (event.type === 'pointerup' && travel <= CLICK && item.href) {
        options.open(item.href)
      }
    } else if (stroke) {
      finishStroke()
    }
  }

  function onWheel(event: WheelEvent) {
    event.preventDefault()
    const unit = event.deltaMode === 1 ? 16 : 1
    if (event.ctrlKey) {
      look(0, 0, Math.exp(event.deltaY * unit * 0.01))
    } else {
      look(event.deltaX * unit * 0.003, event.deltaY * unit * 0.003, 1)
    }
  }

  // puts everything back in place, and forgets the drawings
  function reset() {
    if (resetStart) return
    release()
    stroke = null
    pinch = null
    drawDraft()

    items = items.filter((item) => {
      if (item.drawn) discard(item)
      return !item.drawn
    })
    items.forEach((item) => {
      item.from = {
        position: item.object.position.clone(),
        quaternion: item.object.quaternion.clone(),
      }
    })
    goal.yaw = goal.pitch = 0
    goal.zoom = 1
    resetStart = performance.now()
  }

  function stepReset(now: number) {
    const t = clamp((now - resetStart) / RESET_TIME, 0, 1)
    const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(2 - 2 * t, 3) / 2
    items.forEach(({ object, from, home }) => {
      object.position.lerpVectors(from.position, home.position, eased)
      object.quaternion.slerpQuaternions(
        from.quaternion,
        home.quaternion,
        eased,
      )
    })
    if (t < 1) return

    const still = { x: 0, y: 0, z: 0 }
    items.forEach(({ body, home }) => {
      body.setTranslation(home.position, false)
      body.setRotation(home.quaternion, false)
      body.setLinvel(still, false)
      body.setAngvel(still, false)
      body.sleep()
    })
    world.step()
    resetStart = 0
    touched = false
    options.onChange(false)
  }

  function tick(now: number) {
    frame = requestAnimationFrame(tick)
    const dt = Math.min((now - last) / 1000, 1 / 30)
    last = now
    if (dt <= 0) return

    let moving = moveCamera(dt)

    if (resetStart) {
      stepReset(now)
      moving = true
    } else {
      const awake = items.filter((item) => !item.body.isSleeping())
      if (awake.length > 0 || grab) {
        // small steps keep the grabbed piece steady and the thin ones solid
        const steps = Math.ceil(dt * 100)
        world.timestep = dt / steps
        for (let i = 0; i < steps; i++) {
          pullGrabbed(dt / steps)
          contain(awake, dt / steps)
          world.step()
        }
        awake.forEach(sync)
        if (grab) sync(grab.item)
        moving = true
      }
    }

    if (hover) {
      if (!grab && !stroke) {
        const hit = pick(hover)
        canvas.style.cursor = hit
          ? hit.item.href
            ? 'pointer'
            : 'grab'
          : 'crosshair'
      }
      hover = null
    }

    if (!moving && !dirty) return
    dirty = false

    items.forEach((item) => {
      if (!item.sketch) return
      item.object.updateMatrixWorld()
      item.sketch.outline(camera.position)
    })
    renderer.render(scene, camera)
  }

  function resize() {
    if (container.clientWidth === width && container.clientHeight === height)
      return
    width = container.clientWidth
    height = container.clientHeight
    if (width === 0 || height === 0) return

    const ratio = renderer.getPixelRatio()
    renderer.setSize(width, height)
    draft.width = width * ratio
    draft.height = height * ratio
    pen.setTransform(ratio, 0, 0, ratio, 0, 0)

    camera.aspect = width / height
    camera.updateProjectionMatrix()
    target.set(width / 2, -height / 2, 0)
    placeCamera()

    // as long as nothing moved, the page lays itself out again
    if (!touched && !resetStart) {
      clear()
      build()
    }
    dirty = true
  }

  const observer = new ResizeObserver(resize)
  observer.observe(container)
  resize()

  canvas.addEventListener('pointerdown', onPointerDown)
  canvas.addEventListener('pointermove', onPointerMove)
  canvas.addEventListener('pointerup', onPointerUp)
  canvas.addEventListener('pointercancel', onPointerUp)
  canvas.addEventListener('wheel', onWheel, { passive: false })
  frame = requestAnimationFrame(tick)

  return {
    reset,
    dispose() {
      cancelAnimationFrame(frame)
      observer.disconnect()
      clear()
      renderer.dispose()
      world.free()
      container.removeChild(canvas)
      container.removeChild(draft)
    },
  }
}
