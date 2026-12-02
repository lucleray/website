import * as THREE from 'three'
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js'
import type { RigidBody } from '@dimforge/rapier3d-compat'
import { buildDesk } from './desk'
import type { Materials, Sketch, Style, Surface } from './sketch'

// The world is measured in CSS pixels and laid over the page: its origin is
// the top left corner of the page and the plane z = 0 lines up with it. It
// is as large as the page and scrolls with it. The text of the page stays
// behind, in the DOM, where nothing can touch it.

const FOV = 30
// nothing weighs anything, but everything slows down a little
const DRAG = 0.5
const GRAB = { stiffness: 140, damping: 22, spin: 4 }
// how fast things stop turning when they have a weight
const SWING = 1
// how far pieces can drift to the front or to the back
const DEPTH = 350
// How sharp the page is drawn: at most this many pixels of the canvas for
// one of the page, and this many in all. A device that is too slow keeps a
// smaller and smaller share of it.
const SHARPNESS = { most: 2, pixels: 6e6, kept: [1, 0.75, 0.6, 0.5] }
// a frame that takes longer than this, in milliseconds, is too slow
const TOO_SLOW = 26
// how strong the wind is when nothing makes more of it, from 0 to 1
const BREEZE = 0.4
// how long the pieces stay where they were left, and how long they take to
// go back to their place, in milliseconds
const REST = 4000
const RETURN = 1600
const DESK = { pitch: 0.6, yaw: 0.44, width: 3.5, height: 3.1 }

interface Pose {
  position: THREE.Vector3
  quaternion: THREE.Quaternion
}

interface Item {
  name: string
  body: RigidBody
  object: THREE.Object3D
  sketch: Sketch
  home: Pose
  from?: Pose
}

interface Point {
  x: number
  y: number
}

// `page` holds the text, and an element marked `data-desk` that makes room
// for the desk. `size` scales the desk from the size of that room, and the
// `hidden` objects are left out of it. `onGrab` is called with the name of
// each of its objects that is picked up.
export async function createWorld(
  container: HTMLElement,
  page: HTMLElement,
  size = 1,
  hidden: string[] = [],
  onGrab = (name: string) => {},
) {
  const RAPIER = await import('@dimforge/rapier3d-compat')
  await RAPIER.init()
  await document.fonts.ready

  // a phone has small enough pixels to do without smoothing the edges
  const phone =
    window.matchMedia('(pointer: coarse)').matches &&
    window.devicePixelRatio >= 2
  const renderer = new THREE.WebGLRenderer({ antialias: !phone, alpha: true })
  renderer.setClearColor(0x000000, 0)
  const canvas = renderer.domElement
  // the page stays usable through the world: it only catches the pointers
  // that land on a piece of the desk
  canvas.style.cssText = 'display:block;pointer-events:none'
  container.appendChild(canvas)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(FOV, 1, 10, 20000)

  // the light the real objects are seen in: the drawings do not need any
  const sun = new THREE.DirectionalLight(0xffffff, 1.7)
  const sky = new THREE.HemisphereLight(0xffffff, 0x8c8c8c, 2)
  sun.position.set(-0.4, 1, 0.8)
  scene.add(sky, sun)

  // When the lamp of the desk is on, most of the light comes from it, and
  // the real objects make shadows.
  let lampOn = false
  let lamp: THREE.SpotLight | null = null
  renderer.shadowMap.enabled = true

  // The surfaces of a piece hide what is behind it. They are drawn as if
  // they were a little further away, so that they never hide its own lines.
  const behind = (material: THREE.Material) => {
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        mvPosition.xyz += normalize(mvPosition.xyz) * 2.5;
        gl_Position = projectionMatrix * mvPosition;`,
      )
    }
    return material
  }
  const fill = new THREE.MeshBasicMaterial({
    color: 0x000000,
    side: THREE.DoubleSide,
  })
  const materials: Materials = {
    fill: behind(fill),
    paint: behind(
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        side: THREE.DoubleSide,
      }),
    ),
    line: new LineMaterial({ color: 0x999999, linewidth: 1.5 }),
    photo,
    solid,
  }

  const solids: Record<string, THREE.Material> = {}

  function solid(color: string, glow: boolean) {
    const key = color + (glow ? ' glow' : '')
    if (!solids[key]) {
      solids[key] = new THREE.MeshLambertMaterial({
        color,
        emissive: glow ? color : 0x000000,
        side: THREE.DoubleSide,
      })
    }
    return solids[key]
  }

  // The photos are only downloaded once they are shown. Until then, what
  // they are on stays invisible.
  const photos: Record<string, { material: THREE.Material; surface: Surface }> =
    {}
  let photosWanted = false

  function photo(surface: Surface) {
    const src = surface.photo
    if (photos[src]) return photos[src].material

    // The cutout drops the light background the object was photographed on.
    // Its shapes say how bright they are with their color.
    const material = surface.cutout
      ? new THREE.ShaderMaterial({
          uniforms: { map: { value: null }, light: { value: 1 } },
          vertexShader: `
            attribute vec3 color;
            varying vec2 vUv;
            varying vec3 vColor;
            void main() {
              vUv = uv;
              vColor = color;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }`,
          fragmentShader: `
            uniform sampler2D map;
            uniform float light;
            varying vec2 vUv;
            varying vec3 vColor;
            void main() {
              vec4 color = texture2D(map, vUv);
              if (min(color.r, min(color.g, color.b)) > 0.7) discard;
              gl_FragColor = vec4(color.rgb * vColor * light, 1.0);
            }`,
        })
      : new THREE.MeshLambertMaterial({ emissive: 0xffffff })
    material.side = THREE.DoubleSide
    material.visible = false
    photos[src] = { material, surface }
    if (photosWanted) loadPhoto(src)
    return material
  }

  function loadPhoto(src: string) {
    const { material, surface } = photos[src]
    new THREE.TextureLoader().load(src, (texture) => {
      texture.anisotropy = renderer.capabilities.getMaxAnisotropy()
      if (surface.tiled) {
        texture.wrapS = texture.wrapT = THREE.MirroredRepeatWrapping
      }
      if (surface.cutout) {
        // its colors are shown as they are in the photo
        texture.colorSpace = THREE.NoColorSpace
        ;(material as THREE.ShaderMaterial).uniforms.map.value = texture
      } else {
        texture.colorSpace = THREE.SRGBColorSpace
        const lambert = material as THREE.MeshLambertMaterial
        lambert.map = lambert.emissiveMap = texture
      }
      showPhoto(src)
      material.visible = true
      material.needsUpdate = true
      warmUp()
      dirty = true
    })
  }

  // A photo that takes the light is the color of its part. The other ones
  // shine with their own colors, and so do not need any light: they only
  // take it when the lamp is on, to have its shadows.
  function showPhoto(src: string) {
    const { material, surface } = photos[src]
    if (surface.cutout) {
      const leaves = material as THREE.ShaderMaterial
      leaves.uniforms.light.value = lampOn ? 0.62 : 1
      return
    }
    const lit = surface.lit || (lampOn && !surface.glow)
    const lambert = material as THREE.MeshLambertMaterial
    lambert.color.set(lit ? 0xffffff : 0x000000)
    lambert.emissiveIntensity = lit ? (surface.lit ? 0 : 0.12) : 1
  }

  function showLamp() {
    const on = lampOn && lamp !== null
    sky.intensity = on ? 0.5 : 2
    sun.intensity = on ? 0.2 : 1.7
    if (lamp) {
      // smaller shadows, then none, on a device that is too slow
      const size = quality === 0 ? 1024 : 512
      if (lamp.shadow.mapSize.x !== size) {
        lamp.shadow.mapSize.set(size, size)
        if (lamp.shadow.map) lamp.shadow.map.dispose()
        lamp.shadow.map = null
      }
      lamp.visible = on
      lamp.castShadow = on && quality < 3
    }
    Object.keys(photos).forEach(showPhoto)
  }

  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const world = new RAPIER.World({ x: 0, y: 0, z: 0 })
  world.lengthUnit = 30

  let items: Item[] = []
  let looks: Record<string, Style> = {}
  let width = 0
  let height = 0
  let pageWidth = 0
  let pageHeight = 0
  let dirty = true
  let frame = 0
  let last = performance.now()
  // how fast things move, 1 being their usual speed, and the time they keep,
  // which goes by as fast as they move
  let speed = 1
  let clock = last

  // The page is drawn as sharp as the screen, within a limit. If the device
  // turns out to be too slow, it is drawn less sharp, then without what
  // costs the most: `quality` goes from 0, the best, to 3.
  let quality = 0
  // whether the last frame was drawn, the lines of the drawings have to be
  // found again, and where the desk is on the page
  let drew = false
  let stale = true
  let ticks = 0
  let rebuild = 0
  const desk = { top: 0, bottom: 0 }
  // how long the frames take, counted once the page has settled
  const pace = { time: 0, frames: 0, from: 0 }

  function sharpness() {
    const best = Math.min(
      window.devicePixelRatio || 1,
      SHARPNESS.most,
      Math.sqrt(SHARPNESS.pixels / (width * height)),
    )
    return Math.max(best * SHARPNESS.kept[quality], Math.min(best, 0.75))
  }

  // gives the page some time before judging how fast it is drawn
  function warmUp() {
    pace.time = pace.frames = 0
    pace.from = performance.now() + 1500
  }

  function degrade() {
    if (quality === SHARPNESS.kept.length - 1) return
    quality++
    renderer.setPixelRatio(sharpness())
    renderer.setSize(width, height)
    showLamp()
    warmUp()
    dirty = true
  }

  // whether something was moved, when it was last let go, and when
  // everything started to go back to its place
  let moved = false
  let letGo = 0
  let returning = 0

  let hover: Point | null = null
  // The wind: how strong it blows and which way, how strong and which way
  // it is going to, and where the pointer was last. There is always a
  // breeze, and the pointer makes more wind as it moves.
  const wind = {
    gust: 0,
    push: 0,
    wanted: BREEZE,
    pushed: 0,
    x: 0,
    y: 0,
    blew: false,
  }
  let pointer: number | null = null
  let grab: {
    item: Item
    local: THREE.Vector3
    plane: THREE.Plane
    target: THREE.Vector3
    at: Point
  } | null = null

  const raycaster = new THREE.Raycaster()
  const ndc = new THREE.Vector2()
  const anchor = new THREE.Vector3()
  const pull = new THREE.Vector3()
  const lever = new THREE.Vector3()
  const toward = new THREE.Vector3()
  const still = { x: 0, y: 0, z: 0 }

  // By default nothing weighs anything. With some gravity, from 0 to the
  // one of the Earth at 1 and more, things fall towards the floor the desk
  // stands on.
  let gravity = 0
  let floor: RigidBody | null = null
  const down = new THREE.Vector3(0, -1, 0)
  let meter = 1

  function showGravity() {
    const pull = 9.81 * meter * gravity
    world.gravity = { x: down.x * pull, y: down.y * pull, z: down.z * pull }
    if (floor) floor.collider(0).setEnabled(gravity > 0)

    // things bounce less and slide less when they have a weight
    items.forEach(({ body }) => {
      body.setLinearDamping(gravity > 0 ? 0.15 : DRAG)
      // what stands on something stops rocking after a few swings
      body.setAngularDamping(gravity > 0 ? SWING : DRAG)
      for (let i = 0; i < body.numColliders(); i++) {
        body.collider(i).setRestitution(gravity > 0 ? 0.15 : 0.5)
        body.collider(i).setFriction(gravity > 0 ? 0.7 : 0.2)
      }
      body.wakeUp()
    })
  }

  function discard(item: Item) {
    scene.remove(item.object)
    world.removeRigidBody(item.body)
    item.object.traverse((child) => {
      const geometry = (child as THREE.Mesh).geometry
      if (geometry) geometry.dispose()
      if (child === lamp) lamp.dispose()
    })
  }

  function showLooks() {
    items.forEach((item) => item.sketch.look(looks[item.name] || 'drawn'))
    stale = true

    // the photos are downloaded the first time a real object is shown
    const real = items.some((item) => looks[item.name] === 'photo')
    if (real && !photosWanted) {
      photosWanted = true
      Object.keys(photos).forEach(loadPhoto)
    }
  }

  // lays the desk out in the room the page makes for it
  function build() {
    items.forEach(discard)
    items = []
    lamp = null
    if (floor) world.removeRigidBody(floor)
    floor = null
    moved = false
    returning = 0

    const room = page.querySelector('[data-desk]')
    const box = room ? room.getBoundingClientRect() : null
    if (!box || box.width === 0 || box.height === 0) return

    // as large as asked, but never wider than the page
    const scale = Math.min(
      Math.min(box.width / DESK.width, box.height / DESK.height) * size,
      (page.offsetWidth - 16) / DESK.width,
    )
    const quaternion = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(DESK.pitch, DESK.yaw, 0),
    )
    const pieces = buildDesk(scale).map((piece) => {
      const { name } = piece
      const object = piece.sketch.build(materials)
      object.position.copy(piece.origin).applyQuaternion(quaternion)
      object.quaternion.copy(quaternion)
      object.updateMatrixWorld()
      return { name, object, sketch: piece.sketch }
    })

    const bounds = new THREE.Box3()
    pieces.forEach(({ sketch }) => sketch.bounds(bounds))

    // A desk wider than its room goes over the room that is left on its
    // right, up to the edge of the page, rather than over the text.
    const wide = bounds.max.x - bounds.min.x > box.width
    const right = wide ? Math.max(box.right, page.offsetWidth - 16) : box.right
    const shift = new THREE.Vector3(
      (box.left + right) / 2 + window.scrollX,
      -box.top - window.scrollY - box.height / 2,
      0,
    ).sub(bounds.getCenter(new THREE.Vector3()))

    pieces.forEach(({ name, object, sketch }) => {
      // a hidden object only helped to find where the desk goes
      if (hidden.indexOf(name) !== -1) {
        object.traverse((child) => {
          const geometry = (child as THREE.Mesh).geometry
          if (geometry) geometry.dispose()
        })
        return
      }
      object.position.add(shift)
      const { x, y, z } = object.position
      const body = world.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic()
          .setTranslation(x, y, z)
          .setRotation(quaternion)
          .setLinearDamping(DRAG)
          .setAngularDamping(DRAG),
      )
      sketch.hulls.forEach((points, i) => {
        const collider = RAPIER.ColliderDesc.convexHull(points)
        if (collider) {
          world.createCollider(
            collider.setDensity(sketch.densities[i] || 1),
            body,
          )
        }
      })

      const home = {
        position: object.position.clone(),
        quaternion: quaternion.clone(),
      }
      // the light of the lamp goes where the lamp goes
      if (sketch.light) {
        lamp = new THREE.SpotLight(0xffd9a8, 3.6 * Math.pow(0.67 * scale, 2))
        lamp.angle = 1.15
        lamp.penumbra = 0.7
        lamp.position.copy(sketch.light)
        lamp.target.position.copy(sketch.light).setY(sketch.light.y - 100)
        lamp.shadow.camera.near = 4
        lamp.shadow.camera.far = scale * 4
        lamp.shadow.bias = -0.0004
        lamp.shadow.normalBias = 1.2
        lamp.shadow.radius = 3
        object.add(lamp, lamp.target)
      }

      const item = { name, body, object, sketch, home }
      body.userData = item
      items.push(item)
      scene.add(object)
    })

    // the floor is under the carpet: nothing goes through it
    meter = scale
    down.set(0, -1, 0).applyQuaternion(quaternion)
    const under = shift.clone().addScaledVector(down, 50)
    floor = world.createRigidBody(
      RAPIER.RigidBodyDesc.fixed()
        .setTranslation(under.x, under.y, under.z)
        .setRotation(quaternion),
    )
    world.createCollider(RAPIER.ColliderDesc.cuboid(8000, 50, 8000), floor)

    desk.top = box.top + window.scrollY - 300
    desk.bottom = box.bottom + window.scrollY + 300

    showLooks()
    showLamp()
    showGravity()

    // the plant was just put down: it rocks a little before it stands still
    if (gravity > 0) {
      items.forEach((item) => {
        if (item.name !== 'plant') return
        const push = new THREE.Vector3(0.2, 0, 0.5).applyQuaternion(quaternion)
        item.body.setAngvel({ x: push.x, y: push.y, z: push.z }, true)
      })
    }
    warmUp()

    // the first step lets the world know where everything is, for picking
    world.step()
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
      RAPIER.QueryFilterFlags.EXCLUDE_FIXED,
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
    pull.multiplyScalar(GRAB.stiffness)
    pull.x -= velocity.x * GRAB.damping
    pull.y -= velocity.y * GRAB.damping
    pull.z -= velocity.z * GRAB.damping

    // A piece held far from its middle turns more easily than it moves. The
    // pull is as strong as what it takes to move the point that is held,
    // or a long piece held by its end would be thrown around.
    const middle = body.worldCom()
    lever.set(anchor.x - middle.x, anchor.y - middle.y, anchor.z - middle.z)
    lever.cross(toward.copy(pull).normalize())
    const turn = body.effectiveWorldInvInertia()
    const x = turn.m11 * lever.x + turn.m12 * lever.y + turn.m13 * lever.z
    const y = turn.m12 * lever.x + turn.m22 * lever.y + turn.m23 * lever.z
    const z = turn.m13 * lever.x + turn.m23 * lever.y + turn.m33 * lever.z
    const ease = 1 / body.mass() + lever.x * x + lever.y * y + lever.z * z

    pull.multiplyScalar(dt / ease)
    body.applyImpulseAtPoint(pull, anchor, true)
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

  // leaves every piece where it is drawn, without any speed
  function settle(pose: (item: Item) => Pose) {
    items.forEach((item) => {
      const { position, quaternion } = pose(item)
      item.body.setTranslation(position, false)
      item.body.setRotation(quaternion, false)
      item.body.setLinvel(still, false)
      item.body.setAngvel(still, false)
      item.body.sleep()
    })
    world.step()
    returning = 0
  }

  // after a while, everything floats back to its place on the desk
  function stepReturn(now: number) {
    const t = Math.min(Math.max((now - returning) / RETURN, 0), 1)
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

    settle((item) => item.home)
    moved = false
  }

  function locate(event: PointerEvent | Touch): Point {
    const rect = canvas.getBoundingClientRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }

  // the controls laid over the page, such as the settings bar, come first
  function onControl(event: Event) {
    const target = event.target as Element
    return Boolean(target.closest && target.closest('[data-control]'))
  }

  function setCursor(cursor: string) {
    document.documentElement.style.cursor = cursor
  }

  function onPointerDown(event: PointerEvent) {
    if (grab || onControl(event)) return
    if (event.pointerType === 'mouse' && event.button !== 0) return
    const point = locate(event)
    const hit = pick(point)
    if (!hit) return

    // the page does not select text or scroll while a piece is held
    event.preventDefault()
    pointer = event.pointerId

    // a piece can be caught on its way back
    if (returning) {
      settle((item) => item.object)
      letGo = clock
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
      at: point,
    }
    body.setAngularDamping(GRAB.spin)
    setCursor('grabbing')
    moved = true
    onGrab(hit.item.name)
  }

  // a finger that lands on a piece moves it, instead of scrolling the page
  function onTouchStart(event: TouchEvent) {
    if (onControl(event)) return
    if (event.touches.length === 1 && pick(locate(event.touches[0]))) {
      event.preventDefault()
    }
  }

  function onPointerMove(event: PointerEvent) {
    const point = locate(event)
    const x = point.x - wind.x
    const y = point.y - wind.y
    if (Math.hypot(x, y) < 300) {
      wind.wanted = Math.min(wind.wanted + Math.hypot(x, y) / 900, 1)
      wind.pushed = Math.min(Math.max(wind.pushed + x / 700, -1), 1)
    }
    wind.x = point.x
    wind.y = point.y
    if (!grab) {
      if (event.pointerType === 'mouse') hover = onControl(event) ? null : point
      if (hover === null) setCursor('')
    } else if (event.pointerId === pointer) {
      grab.at = point
    }
  }

  function onPointerUp(event: PointerEvent) {
    if (!grab || event.pointerId !== pointer) return
    grab.item.body.setAngularDamping(gravity > 0 ? SWING : DRAG)
    grab = null
    pointer = null
    setCursor('')
    letGo = clock
  }

  function tick(now: number) {
    frame = requestAnimationFrame(tick)
    const elapsed = now - last
    const dt = Math.min(elapsed / 1000, 1 / 30) * speed
    last = now
    if (dt <= 0) return
    clock += elapsed * speed

    // a device that cannot keep up gets a page that is easier to draw
    if (drew && elapsed < 250 && now > pace.from && !document.hidden) {
      pace.time += elapsed
      pace.frames++
      if (pace.frames === 40) {
        if (pace.time / pace.frames > TOO_SLOW) degrade()
        pace.time = pace.frames = 0
      }
    }
    drew = false

    let moving = false

    if (grab) rayAt(grab.at).intersectPlane(grab.plane, grab.target)

    if (moved && !grab && !returning && clock - letGo > REST) {
      items.forEach((item) => {
        item.from = {
          position: item.object.position.clone(),
          quaternion: item.object.quaternion.clone(),
        }
      })
      returning = clock
    }

    if (returning) {
      stepReturn(clock)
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
    if (moving) stale = true

    // The wind follows the pointer softly, then dies down to a breeze. The
    // breeze is left out when the desk is not on the screen, or when the
    // device is too slow to draw it all the time.
    let swaying = false
    if (!calm) {
      const top = window.scrollY
      const seen = top + window.innerHeight > desk.top && top < desk.bottom
      const breeze = seen && quality < 2 ? BREEZE : 0
      wind.wanted = Math.max(wind.wanted * Math.exp(-dt * 0.7), breeze)
      wind.pushed *= Math.exp(-dt * 1.2)
      const ease = 1 - Math.exp(-dt * 2)
      wind.gust += (wind.wanted - wind.gust) * ease
      wind.push += (wind.pushed - wind.push) * ease

      // when the wind stops, what it bent goes back to its place, once
      const blowing = wind.gust > 0.004
      if (blowing || wind.blew) {
        items.forEach((item) => {
          const gust = blowing ? wind.gust : 0
          const push = blowing ? wind.push : 0
          if (item.sketch.sway(clock / 1000, gust, push)) swaying = true
        })
      }
      wind.blew = blowing
    }

    if (hover) {
      setCursor(pick(hover) ? 'grab' : '')
      hover = null
    }

    if (!moving && !dirty && !swaying) return
    // the breeze alone is slow enough to be drawn every other time
    if (!moving && !dirty && ticks++ % 2 === 1) return
    draw()
  }

  function draw() {
    dirty = false
    drew = true

    // the lines of the drawings are only found again when something moved
    if (stale) {
      stale = false
      items.forEach((item) => {
        if (!item.sketch.drawn) return
        item.object.updateMatrixWorld()
        item.sketch.outline(camera.position)
      })
    }
    renderer.render(scene, camera)
  }

  function resize() {
    if (container.clientWidth !== width || container.clientHeight !== height) {
      width = container.clientWidth
      height = container.clientHeight
      if (width === 0 || height === 0) return

      renderer.setPixelRatio(sharpness())
      renderer.setSize(width, height)
      // the camera looks at the middle of the page, from far enough to see
      // all of it
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      camera.position.set(
        width / 2,
        -height / 2,
        height / 2 / Math.tan((FOV * Math.PI) / 360),
      )
      camera.updateMatrixWorld()
      stale = true
    }

    // The desk is laid out again when the page changes: always when its
    // width does, and as long as nothing was moved otherwise. It waits for
    // the page to stop changing, as it is some work.
    const changed =
      page.offsetWidth !== pageWidth ||
      (!moved && page.offsetHeight !== pageHeight)
    pageWidth = page.offsetWidth
    pageHeight = page.offsetHeight
    if (changed && items.length === 0) {
      build()
    } else if (changed) {
      window.clearTimeout(rebuild)
      rebuild = window.setTimeout(() => {
        build()
        dirty = true
      }, 150)
    }
    dirty = true

    // the canvas is empty after it changed size: it is drawn right away
    if (items.length > 0) draw()
  }

  const observer = new ResizeObserver(resize)
  observer.observe(container)
  observer.observe(page)
  resize()

  window.addEventListener('pointerdown', onPointerDown)
  window.addEventListener('pointermove', onPointerMove)
  window.addEventListener('pointerup', onPointerUp)
  window.addEventListener('pointercancel', onPointerUp)
  window.addEventListener('touchstart', onTouchStart, { passive: false })
  frame = requestAnimationFrame(tick)

  return {
    // the color of the lines, and the one of the background they are on
    setColors(ink: string, background: string) {
      materials.line.color.set(ink)
      fill.color.set(background)
      dirty = true
    },
    // how each object of the desk is shown, by its name
    setLooks(wanted: Record<string, Style>) {
      looks = wanted
      showLooks()
      dirty = true
    },
    // how much things weigh: 0 for nothing, 1 like on Earth
    setGravity(value: number) {
      if (value === gravity) return
      gravity = value
      showGravity()
      dirty = true
    },
    // how fast things move: 1 for their usual speed, less for slow motion
    setSpeed(value: number) {
      speed = value
    },
    // whether the lamp of the desk lights it
    setLamp(on: boolean) {
      lampOn = on
      showLamp()
      dirty = true
    },
    // the size of the desk, and the objects that are not on it
    setDesk(value: number, without: string[]) {
      if (value === size && without.join() === hidden.join()) return
      size = value
      hidden = without
      build()
      dirty = true
    },
    dispose() {
      cancelAnimationFrame(frame)
      window.clearTimeout(rebuild)
      observer.disconnect()
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('pointercancel', onPointerUp)
      window.removeEventListener('touchstart', onTouchStart)
      setCursor('')
      items.forEach(discard)
      renderer.dispose()
      world.free()
      container.removeChild(canvas)
    },
  }
}
