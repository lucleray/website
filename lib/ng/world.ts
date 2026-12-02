import * as THREE from 'three'
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js'
import type { RigidBody } from '@dimforge/rapier3d-compat'
import { grey } from './colors'
import { drawings } from './drawings'
import { write } from './hand'
import { Sketch } from './sketch'
import { strokeToSketch } from './stroke'

// The world is measured in CSS pixels and laid over the page: its origin is
// the top left corner of the page, the plane z = 0 lines up with the screen
// and the camera follows the scroll. The text of the page stays behind, in
// the DOM, where nothing can touch it.

const FOV = 30
// nothing weighs anything, but everything slows down a little
const DRAG = 0.5
const GRAB = { stiffness: 140, damping: 22, spin: 4 }
// how strongly a floating piece is held around its place
const FLOAT = { pull: 6, slow: 2.5 }
// how far pieces can drift to the front or to the back
const DEPTH = 350
// how far a pointer can move, in pixels, and still count as a click
const CLICK = 6
const RESET_TIME = 600

interface Pose {
  position: THREE.Vector3
  quaternion: THREE.Quaternion
}

// A piece that floats: it wanders slowly around its place, by `drift` pixels
// and `turn` radians, and comes back to it when pushed away.
interface Float {
  seed: number
  drift: number
  turn: number
  radius: number
  center?: THREE.Vector3
}

interface Item {
  body: RigidBody
  object: THREE.Object3D
  home: Pose
  from?: Pose
  sketch?: Sketch
  float?: Float
  drawn?: boolean
}

interface Point {
  x: number
  y: number
}

// a rectangle of the page
interface Rect {
  left: number
  top: number
  width: number
  height: number
}

export interface Options {
  // called when the world leaves its initial state, and when it is back to it
  onChange(touched: boolean): void
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max)
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

// `page` holds the text. In it, the elements marked `data-write` are blanks
// filled in by hand and the ones marked `data-object` make room for a drawing.
export async function createWorld(
  container: HTMLElement,
  page: HTMLElement,
  options: Options,
) {
  const RAPIER = await import('@dimforge/rapier3d-compat')
  await RAPIER.init()
  await document.fonts.ready

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.setClearColor(0x000000, 0)
  const canvas = renderer.domElement
  // a vertical swipe scrolls the page, any other one reaches the world
  canvas.style.cssText = 'display:block;touch-action:pan-y;cursor:crosshair'
  container.appendChild(canvas)

  // the stroke being drawn, before it becomes a piece of the world
  const draft = document.createElement('canvas')
  draft.style.cssText =
    'position:absolute;inset:0;width:100%;height:100%;pointer-events:none'
  container.appendChild(draft)
  const pen = draft.getContext('2d')

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(FOV, 1, 10, 20000)

  // The fill hides what is behind a piece. It is drawn as if it was a little
  // further away, so that it never hides the lines of its own piece.
  const fill = new THREE.MeshBasicMaterial({
    color: 0x000000,
    side: THREE.DoubleSide,
  })
  fill.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      mvPosition.xyz += normalize(mvPosition.xyz) * 2.5;
      gl_Position = projectionMatrix * mvPosition;`,
    )
  }
  const line = new LineMaterial({ color: grey, linewidth: 1.5 })

  const world = new RAPIER.World({ x: 0, y: 0, z: 0 })
  world.lengthUnit = 30

  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const screen = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0)

  let items: Item[] = []
  let width = 0
  let height = 0
  let pageWidth = 0
  let pageHeight = 0
  let scroll = -1
  let touched = false
  let dirty = true
  let resetStart = 0
  let frame = 0
  let last = performance.now()

  let pointer: number | null = null
  let hover: Point | null = null
  let stroke: Point[] | null = null
  let grab: {
    item: Item
    local: THREE.Vector3
    plane: THREE.Plane
    target: THREE.Vector3
    start: Point
    at: Point
    travel: number
  } | null = null

  const raycaster = new THREE.Raycaster()
  const ndc = new THREE.Vector2()
  const anchor = new THREE.Vector3()
  const pull = new THREE.Vector3()
  const turn = new THREE.Quaternion()
  const goal = new THREE.Quaternion()
  const euler = new THREE.Euler()

  function setTouched(value: boolean) {
    if (touched === value) return
    touched = value
    options.onChange(value)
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

  // Writes a word by hand, in letters `size` tall standing on the line that
  // starts at (x, y) on the page. Each letter is a floating piece.
  function addWriting(text: string, size: number, x: number, y: number) {
    const depth = size * 0.2

    write(text).letters.forEach(({ letter, x: start }, i) => {
      const sketch = new Sketch()
      letter.strokes.forEach((stroke) => {
        const points = stroke.points.map(
          ([u, v]) => new THREE.Vector2(u * size, v * size),
        )
        const path = stroke.curve
          ? new THREE.SplineCurve(points).getPoints(24)
          : points
        sketch.band(path, -depth / 2, depth / 2)
      })

      // no two letters stand quite the same way
      const position = new THREE.Vector3(
        x + start * size,
        -y + size * 0.03 * Math.sin(i * 1.7),
        0,
      )
      const quaternion = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(0, 0, 0.05 * Math.sin(i * 2.3)),
      )
      addItem(
        sketch.build(fill, line),
        sketch.hulls,
        { position, quaternion },
        {
          sketch,
          float: {
            seed: items.length * 1.7,
            drift: size * 0.08,
            turn: 0.45,
            radius: size * 0.35,
          },
        },
      )
    })
  }

  // places a drawing in the middle of a rectangle of the page
  function addDrawing(name: string, rect: Rect) {
    const drawing = drawings[name]
    if (!drawing) return

    const scale = Math.min(
      rect.width / drawing.width,
      rect.height / drawing.height,
    )
    const quaternion = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(drawing.pitch, drawing.yaw, 0),
    )
    const pieces = drawing.build(scale).map((piece) => {
      const object = piece.sketch.build(fill, line)
      object.position.copy(piece.origin).applyQuaternion(quaternion)
      object.quaternion.copy(quaternion)
      object.updateMatrixWorld()
      return { object, sketch: piece.sketch }
    })

    const bounds = new THREE.Box3()
    pieces.forEach(({ object }) => bounds.expandByObject(object.children[0]))
    const shift = new THREE.Vector3(
      rect.left + rect.width / 2,
      -rect.top - rect.height / 2,
      0,
    ).sub(bounds.getCenter(new THREE.Vector3()))

    const room = Math.min(rect.width, rect.height)
    pieces.forEach(({ object, sketch }) => {
      const position = object.position.clone().add(shift)
      const float =
        drawing.turn === undefined
          ? undefined
          : {
              seed: items.length * 1.7,
              drift: room * 0.04,
              turn: drawing.turn,
              radius: room * 0.25,
            }
      addItem(
        object,
        sketch.hulls,
        { position, quaternion: quaternion.clone() },
        { sketch, float },
      )
    })
  }

  function build() {
    const left = window.scrollX
    const top = window.scrollY

    // a blank of the page, as tall as the letters written on its line
    const blanks = page.querySelectorAll<HTMLElement>('[data-write]')
    for (let i = 0; i < blanks.length; i++) {
      const box = blanks[i].getBoundingClientRect()
      const size = blanks[i].clientHeight
      addWriting(
        blanks[i].dataset.write,
        size,
        box.left + left + size * 0.2,
        box.top + top + size * 0.92,
      )
      // the world wrote it: the page does not have to
      blanks[i].style.color = 'transparent'
    }

    const slots = page.querySelectorAll<HTMLElement>('[data-object]')
    for (let i = 0; i < slots.length; i++) {
      const box = slots[i].getBoundingClientRect()
      if (box.width > 0 && box.height > 0) {
        addDrawing(slots[i].dataset.object, {
          left: box.left + left,
          top: box.top + top,
          width: box.width,
          height: box.height,
        })
      }
    }

    // the first step lets the world know where everything is, for picking
    world.step()
  }

  function clear() {
    items.forEach(discard)
    items = []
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

  // the link of the page that is behind a point of the screen
  function linkAt(point: Point) {
    const elements = document.elementsFromPoint(point.x, point.y)
    for (let i = 0; i < elements.length; i++) {
      const link = elements[i].closest('a[href]')
      if (link) return link as HTMLElement
    }
    return null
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

  // makes a floating piece wander slowly around its place, and turn
  function float(item: Item, time: number, dt: number) {
    const { body, home } = item
    const { seed, drift, turn: angle, radius } = item.float
    const center = body.worldCom()
    if (!item.float.center)
      item.float.center = new THREE.Vector3(center.x, center.y, center.z)
    const place = item.float.center

    const velocity = body.linvel()
    const k = body.mass() * dt
    body.applyImpulse(
      {
        x:
          ((place.x + drift * Math.sin(0.31 * time + seed) - center.x) *
            FLOAT.pull -
            velocity.x * FLOAT.slow) *
          k,
        y:
          ((place.y + drift * Math.sin(0.23 * time + seed * 2.1) - center.y) *
            FLOAT.pull -
            velocity.y * FLOAT.slow) *
          k,
        z:
          ((place.z +
            drift * 2 * Math.sin(0.17 * time + seed * 3.7) -
            center.z) *
            FLOAT.pull -
            velocity.z * FLOAT.slow) *
          k,
      },
      true,
    )

    // the rotation left to do, as an axis scaled by an angle
    euler.set(
      angle * Math.sin(0.27 * time + seed * 1.3),
      angle * Math.sin(0.21 * time + seed * 2.9),
      angle * 0.5 * Math.sin(0.19 * time + seed * 4.1),
    )
    const rotation = body.rotation()
    goal.setFromEuler(euler).premultiply(home.quaternion)
    turn
      .set(-rotation.x, -rotation.y, -rotation.z, rotation.w)
      .premultiply(goal)
    if (turn.w < 0) turn.set(-turn.x, -turn.y, -turn.z, -turn.w)
    const sine = Math.sqrt(1 - Math.min(turn.w * turn.w, 1))
    const left = sine < 1e-4 ? 0 : (2 * Math.acos(Math.min(turn.w, 1))) / sine

    const spin = body.angvel()
    const inertia = body.mass() * radius * radius * dt
    body.applyTorqueImpulse(
      {
        x: (turn.x * left * FLOAT.pull - spin.x * FLOAT.slow) * inertia,
        y: (turn.y * left * FLOAT.pull - spin.y * FLOAT.slow) * inertia,
        z: (turn.z * left * FLOAT.pull - spin.z * FLOAT.slow) * inertia,
      },
      true,
    )
  }

  // gently brings back the pieces that float away from the page
  function contain(awake: Item[], dt: number) {
    awake.forEach(({ body }) => {
      const p = body.translation()
      const x = p.x < 0 ? -p.x : p.x > pageWidth ? pageWidth - p.x : 0
      const y = p.y > 0 ? -p.y : p.y < -pageHeight ? -pageHeight - p.y : 0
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
    pen.strokeStyle = grey
    pen.lineWidth = 2
    pen.lineJoin = pen.lineCap = 'round'
    pen.stroke()
  }

  // lifts the stroke off the screen: it becomes a piece of the world
  function finishStroke() {
    const points = stroke
    stroke = null
    drawDraft()

    // not a stroke but a click: it goes to the link behind, if any
    if (points.length < 3) {
      const link = linkAt(points[0])
      if (link) link.click()
      return
    }

    const lifted = points.map((point) =>
      rayAt(point).intersectPlane(screen, new THREE.Vector3()),
    )
    const position = new THREE.Box3()
      .setFromPoints(lifted)
      .getCenter(new THREE.Vector3())
    const sketch = strokeToSketch(
      lifted.map(
        (point) =>
          new THREE.Vector2(point.x - position.x, point.y - position.y),
      ),
    )
    if (!sketch) return

    const item = addItem(
      sketch.build(fill, line),
      sketch.hulls,
      { position, quaternion: new THREE.Quaternion() },
      { sketch, drawn: true },
    )
    // a slow spin, to show that it is not flat anymore
    const spin = () => (Math.random() - 0.5) * 1.6
    item.body.setAngvel({ x: spin(), y: spin(), z: spin() / 4 }, true)
    setTouched(true)
  }

  function locate(event: PointerEvent): Point {
    const rect = canvas.getBoundingClientRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }

  function onPointerDown(event: PointerEvent) {
    if (resetStart || pointer !== null) return
    if (event.pointerType === 'mouse' && event.button !== 0) return
    const point = locate(event)
    pointer = event.pointerId
    canvas.setPointerCapture(pointer)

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
        screen.normal,
        hit.point,
      ),
      target: hit.point,
      start: point,
      at: point,
      travel: 0,
    }
    body.setAngularDamping(GRAB.spin)
    canvas.style.cursor = 'grabbing'
  }

  // a finger that lands on a piece moves it, instead of scrolling the page
  function onTouchStart(event: TouchEvent) {
    if (grab) event.preventDefault()
  }

  function onPointerMove(event: PointerEvent) {
    const point = locate(event)
    if (event.pointerId !== pointer) {
      if (pointer === null) hover = point
      return
    }

    if (grab) {
      grab.at = point
      grab.travel = Math.max(grab.travel, distance(point, grab.start))
      if (grab.travel > CLICK) setTouched(true)
    } else if (stroke && distance(point, stroke[stroke.length - 1]) > 1.5) {
      stroke.push(point)
      drawDraft()
    }
  }

  function onPointerUp(event: PointerEvent) {
    if (event.pointerId !== pointer) return
    pointer = null

    if (grab) {
      release()
    } else if (stroke && event.type === 'pointerup') {
      finishStroke()
    } else {
      // the page took the gesture over, to scroll
      stroke = null
      drawDraft()
    }
  }

  // puts everything back in place, and forgets the drawings
  function reset() {
    if (resetStart) return
    release()
    stroke = null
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
    setTouched(false)
  }

  function tick(now: number) {
    frame = requestAnimationFrame(tick)
    const dt = Math.min((now - last) / 1000, 1 / 30)
    last = now
    if (dt <= 0) return

    let moving = false

    // the camera follows the scroll of the page
    if (window.scrollY !== scroll) {
      scroll = window.scrollY
      camera.position.set(
        width / 2,
        -scroll - height / 2,
        height / 2 / Math.tan((FOV * Math.PI) / 360),
      )
      camera.updateMatrixWorld()
      moving = true
    }
    if (grab) rayAt(grab.at).intersectPlane(grab.plane, grab.target)

    if (resetStart) {
      stepReset(now)
      moving = true
    } else {
      // the floating pieces only move when they are near the screen
      const floating = calm
        ? []
        : items.filter(
            (item) =>
              item.float &&
              item !== (grab && grab.item) &&
              item.home.position.y < -scroll + height &&
              item.home.position.y > -scroll - height * 2,
          )
      const awake = items.filter((item) => !item.body.isSleeping())

      if (awake.length > 0 || floating.length > 0 || grab) {
        // small steps keep the grabbed piece steady and the thin ones solid
        const steps = Math.ceil(dt * 100)
        world.timestep = dt / steps
        for (let i = 0; i < steps; i++) {
          pullGrabbed(dt / steps)
          floating.forEach((item) => float(item, now / 500, dt / steps))
          contain(awake, dt / steps)
          world.step()
        }
        awake.forEach(sync)
        floating.forEach(sync)
        if (grab) sync(grab.item)
        moving = true
      }
    }

    if (hover) {
      if (!grab && !stroke) {
        canvas.style.cursor = pick(hover)
          ? 'grab'
          : linkAt(hover)
            ? 'pointer'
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
    if (container.clientWidth !== width || container.clientHeight !== height) {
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
      scroll = -1
    }

    // the world is laid out again when the text of the page moves: always
    // when its width changes, and as long as nothing was touched otherwise
    const changed =
      page.offsetWidth !== pageWidth ||
      (!touched && page.offsetHeight !== pageHeight)
    pageWidth = page.offsetWidth
    pageHeight = page.offsetHeight
    if (changed && !resetStart) {
      clear()
      build()
      setTouched(false)
    }
    dirty = true
  }

  const observer = new ResizeObserver(resize)
  observer.observe(container)
  observer.observe(page)
  resize()

  canvas.addEventListener('pointerdown', onPointerDown)
  canvas.addEventListener('pointermove', onPointerMove)
  canvas.addEventListener('pointerup', onPointerUp)
  canvas.addEventListener('pointercancel', onPointerUp)
  canvas.addEventListener('touchstart', onTouchStart, { passive: false })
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
