import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { deg, type Food } from './produce.ts'
import type { Lesson, Piece } from './engine.ts'
import { sample, smooth, separations } from './timeline.ts'
import { pieceBatch } from './pieceBatch.ts'
import { createSurface } from './surface.ts'
import { add, board, cleaver, foodMaterial, softShadow, stalk } from './objects.ts'

import { cameras, type CameraName, type Guides, type Inspect } from './settings.ts'
import type { Manual, Stroke } from './engine.ts'
const V = T.Vector3
function dispose(root: T.Object3D) {
  const mats = new Set<T.Material>()
  root.traverse((o) => {
    if (o instanceof T.Mesh || o instanceof T.Line || o instanceof T.LineSegments) {
      if (o instanceof T.InstancedMesh) o.dispose()
      o.geometry.dispose()
      for (const m of [o.material].flat()) mats.add(m)
    }
  })
  for (const m of mats) {
    if ('map' in m) (m.map as T.Texture)?.dispose()
    m.dispose()
  }
}
// Most pieces lie still from one frame to the next, so their last result is kept.
const measured = new WeakMap<Piece, { rotation: number; box: ReturnType<typeof measure> }>()
function bounds(p: Piece, rotation: number) {
  let last = measured.get(p)
  if (last?.rotation !== rotation) measured.set(p, (last = { rotation, box: measure(p, rotation) }))
  return last.box
}
function measure(p: Piece, rotation: number) {
  const c = Math.cos(rotation),
    s = Math.sin(rotation),
    v = p.vertices
  let minY = Infinity,
    minZ = Infinity,
    maxZ = -Infinity
  for (let j = 0; j < v.length; j += 3) {
    minY = Math.min(minY, c * v[j + 1] - s * v[j + 2])
    const z = s * v[j + 1] + c * v[j + 2]
    minZ = Math.min(z, minZ)
    maxZ = Math.max(z, maxZ)
  }
  const { min, max } = p.box
  return {
    floor: -minY,
    x: (min[0] + max[0]) / 2,
    z: (minZ + maxZ) / 2,
    w: max[0] - min[0],
    d: maxZ - minZ,
  }
}
function layout(l: Lesson) {
  const half = l.strokes.length === 1 && l.strokes[0].angle === 0 && l.results.length === 2
  const planks = l.strokes.length > 1 && l.strokes.every((s) => s.angle === 0)
  const rotations = new Map<number, number>()
  const items = l.results.map((id, index) => {
    let r = half ? (index === 0 ? Math.PI / 2 : -Math.PI / 2) : 0
    if (planks) r = index === 0 ? -Math.PI / 2 : Math.PI / 2
    if (l.resultRoll !== undefined) r = l.resultRoll * deg
    rotations.set(id, r)
    return { id, ...bounds(l.pieces[id], r) }
  })
  const gap = items.length > 30 ? 2.6 : items.length < 6 ? 13 : 5
  const area = items.reduce((s, p) => s + (p.w + gap) * (p.d + gap), 0)
  const width = Math.max(186, Math.sqrt(area * 1.52))
  const positions = new Map<number, T.Vector3>()
  let x = 0,
    z = 0,
    h = 0,
    w = 0
  // Packing tall rows first keeps thin side trimmings out of the main grid.
  const order = items.length > 20 ? [...items].sort((a, b) => b.d - a.d) : items
  for (const p of order) {
    if (x > 0 && x + p.w > width) {
      z += h + gap
      x = 0
      h = 0
    }
    positions.set(p.id, new V(x + p.w / 2 - p.x, p.floor, z + p.d / 2 - p.z))
    x += p.w + gap
    w = Math.max(w, x - gap)
    h = Math.max(h, p.d)
  }
  positions.forEach((p) => {
    p.x -= w / 2
    p.z -= (z + h) / 2
  })
  const saved = new Map<number, T.Vector3>()
  let edge = 155,
    back = -44,
    deep = 0
  for (const p of items.slice(0, -1)) {
    if (edge - p.w < -155) {
      edge = 155
      back -= deep + 4
      deep = 0
    }
    saved.set(p.id, new V(edge - p.w / 2 - p.x, p.floor, back - p.d / 2 - p.z))
    edge -= p.w + 5
    deep = Math.max(deep, p.d)
  }
  return { positions, saved, rotations, width: w, depth: z + h }
}
function guideLine(points: T.Vector3[], dashed = true) {
  const mat = dashed
    ? new T.LineDashedMaterial({ color: 0x147451, dashSize: 4, gapSize: 2 })
    : new T.LineBasicMaterial({ color: 0x147451 })
  const line = new T.Line(new T.BufferGeometry().setFromPoints(points), mat)
  line.computeLineDistances()
  return line
}
export async function createViewer(container: HTMLElement) {
  const surface = await createSurface(container)
  const { renderer, small } = surface
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  // A camera change does not move the light or the objects casting shadows.
  renderer.shadowMap.autoUpdate = false
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 3500)
  const controls = new OrbitControls(camera, surface.pointer)
  controls.minZoom = 0.25
  controls.maxZoom = 10
  controls.screenSpacePanning = true
  controls.maxPolarAngle = Math.PI * 0.497
  const ambient = new T.HemisphereLight(0xfffdf9, 0xffe4d3, 1.94)
  const sun = new T.DirectionalLight(0xfff8ea, 2.05)
  sun.position.set(-160, 440, 120)
  sun.castShadow = true
  sun.shadow.mapSize.setScalar(small ? 512 : 1024)
  Object.assign(sun.shadow.camera, {
    left: -245,
    right: 245,
    top: 245,
    bottom: -245,
    near: 1,
    far: 900,
  })
  sun.shadow.bias = -0.00025
  sun.shadow.normalBias = 0.3
  sun.shadow.radius = 4
  const fill = new T.DirectionalLight(0xf0f8ff, 0.58)
  fill.position.set(250, 160, -60)
  const wood = board(),
    blade = cleaver(),
    food = new T.Group(),
    guidance = new T.Group(),
    tiltGroup = new T.Group()
  blade.rotation.order = 'YXZ'
  scene.add(ambient, sun, fill, wood, blade, food, guidance)
  const green = 0x14845b
  const plane = add(
    tiltGroup,
    new T.PlaneGeometry(110, 60),
    new T.MeshBasicMaterial({
      color: green,
      transparent: true,
      opacity: 0.16,
      side: T.DoubleSide,
      depthWrite: false,
    }),
    0,
    30,
  )
  plane.castShadow = false
  const trace = guideLine([new V(-55, 0.5, 0), new V(55, 0.5, 0)])
  const trajectory = new T.ArrowHelper(new V(0, -1, 0), new V(53, 62, 0), 50, green, 8, 5)
  const border = guideLine([
    new V(-55, 0.5, 0),
    new V(-55, 60, 0),
    new V(55, 60, 0),
    new V(55, 0.5, 0),
  ])
  tiltGroup.add(plane, trajectory, border)
  guidance.add(trace, tiltGroup)
  const rollGroup = new T.Group()
  const arc = Array.from(
    { length: 30 },
    (_, i) => new V(0, Math.sin(i * 0.105) * 36, -Math.cos(i * 0.105) * 36),
  )
  rollGroup.add(guideLine(arc, false), new T.ArrowHelper(new V(0, -1, 0), arc[29], 10, green, 8, 7))
  const axes = new T.AxesHelper(49)
  const grain = new T.Group()
  for (const direction of [-1, 1])
    grain.add(new T.ArrowHelper(new V(direction, 0, 0), new V(), 68, green, 8, 6))
  grain.visible = false
  grain.position.set(0, 1, 75)
  scene.add(axes, rollGroup, grain)
  const label = surface.label('annotation')
  const grainLabel = surface.label('annotation grain')
  grainLabel.textContent = '肌纤维方向'
  let lesson: Lesson,
    f: Food,
    pack: ReturnType<typeof layout>,
    mesh: T.Mesh,
    shadows: T.InstancedMesh<T.PlaneGeometry, T.MeshBasicMaterial>,
    batch: ReturnType<typeof pieceBatch> | undefined,
    visible: number[] = [],
    crown: T.Group
  let mode: Inspect = 'live',
    frameWidth = 428,
    chosen: CameraName = '等轴视角',
    currentScale = 1
  let gaps: ReturnType<typeof separations>
  let skin: T.MeshStandardMaterial,
    flesh: T.MeshStandardMaterial,
    following = false
  const center = new V(0, 24, 0)
  function render() {
    renderer.render(scene, camera)
    setLabel()
  }
  const anchor = new V()
  function setLabel() {
    grainLabel.hidden = !grain.visible || Math.abs(camera.matrixWorld.elements[8]) > 0.92
    if (!grainLabel.hidden) {
      const p = grain.position.clone().project(camera)
      grainLabel.style.left = (p.x + 1) * 50 + '%'
      grainLabel.style.top = (1 - p.y) * 50 + '%'
    }
    if (!label.textContent) return
    const p = anchor.clone().project(camera)
    label.style.left = (p.x + 1) * 50 + '%'
    label.style.top = (1 - p.y) * 50 + '%'
  }
  let size = surface.size()
  let playing = false,
    movingRatio = 1.35,
    frames = 0,
    late = 0
  function project() {
    const { w, h } = size
    if (!w || !h) return
    const unit = Math.max(frameWidth / w, (frameWidth * 0.793) / h)
    camera.left = (-w * unit) / 2
    camera.right = -camera.left
    camera.top = (h * unit) / 2
    camera.bottom = -camera.top
    camera.updateProjectionMatrix()
  }
  function resize() {
    size = surface.size()
    const { w, h, ratio } = size
    if (!w || !h) return
    const scale = Math.min(ratio, small && playing ? movingRatio : 2)
    if (
      renderer.domElement.width !== Math.floor(w * scale) ||
      renderer.domElement.height !== Math.floor(h * scale)
    ) {
      renderer.setDrawingBufferSize(w, h, scale)
      renderer.domElement.style.width = w + 'px'
      renderer.domElement.style.height = h + 'px'
    }
    project()
  }
  surface.onResize(() => {
    resize()
    if (lesson) render()
  })
  function resetCamera(name: CameraName) {
    chosen = name
    controls.target.copy(mode === 'single' ? new V(0, 0, 0) : center)
    camera.position.fromArray(cameras[name]).normalize().multiplyScalar(900).add(controls.target)
    camera.zoom = 1
    camera.updateProjectionMatrix()
    controls.removeEventListener('change', render)
    controls.update()
    controls.addEventListener('change', render)
  }
  resize()
  function load(l: Lesson, item: Food) {
    dispose(food)
    food.clear()
    lesson = l
    gaps = separations(l)
    f = item
    pack = layout(l)
    skin = foodMaterial(f, true)
    flesh = foodMaterial(f, false)
    mesh = add(food, new T.BufferGeometry(), [skin, flesh])
    shadows = new T.InstancedMesh(new T.PlaneGeometry(), softShadow(), l.pieces.length)
    shadows.count = 0
    // The shared buffers move in world space. Their initial bounding spheres would be stale.
    mesh.frustumCulled = shadows.frustumCulled = false
    food.add(shadows)
    batch = undefined
    crown = stalk(f.length)
    food.add(crown)
    mode = 'live'
    resetCamera(chosen)
    lastFrame = undefined
  }
  const shadow = new T.Object3D()
  shadow.rotation.x = -Math.PI / 2
  let lastFrame: { key: number | string; g: Guides; index: number; preview?: Manual } | undefined
  function draw(time: number, g: Guides, inspect: Inspect, index: number, preview?: Manual) {
    if (!lesson) return
    const { pieces, results, strokes } = lesson
    const state = sample(lesson, time)
    let { stroke: s, prior, t, roll, split, spread, finish, arrange, i } = state
    // There is no motion between alignment and contact, after separation, or once arranged.
    // Keep the timeline running through these holds without resubmitting an identical scene.
    let key: number | string = time
    if (finish && arrange === 1 && !preview) key = lesson.duration
    else if (s && !finish) {
      if (t >= 0.25 && t < 0.36) key = i + (t < 0.34 ? 'aligned' : 'ready')
      else if (t >= 0.76 && !s.saved.length && !s.removed.length && !s.looseCore)
        key = i + 'separated'
    }
    if (
      lastFrame?.key === key &&
      lastFrame.g === g &&
      mode === inspect &&
      lastFrame.index === index &&
      lastFrame.preview === preview
    )
      return
    lastFrame = { key, g, index, preview }
    if (preview && inspect === 'live' && time === lesson.duration) {
      prior = s
      roll += preview.turn
      s = {
        ...preview,
        roll,
        before: results.slice(-1),
        plus: [],
        minus: [],
        saved: [],
        removed: [],
      } as unknown as Stroke
      finish = false
      split = false
      t = 0.3
      i = strokes.length
    }
    const change = mode !== inspect
    mode = inspect
    const display = inspect === 'live',
      single = inspect === 'single',
      compare = inspect === 'compare'
    // Bring the blade into view during first alignment, without a separate pre-roll.
    const entry =
      !preview &&
      i === 0 &&
      (f.name.includes('·') || ['pepper', 'bell', 'leek', 'scallion'].includes(f.id))
        ? smooth(t / 0.25)
        : 1
    const ready = !!s && !finish && entry > 0
    const rr = roll * deg

    wood.visible = !single
    crown.visible = false
    controls.maxPolarAngle = single ? Math.PI : Math.PI * 0.497
    blade.visible = display && g.刀具 && ready
    guidance.visible = display && ready
    const move = smooth(t / 0.25)
    const angle = (s?.angle ?? 90) * deg
    const at = s?.at ?? 0
    const thin = [
      'napa',
      'bok',
      'spinach',
      'napaHalf',
      'shanghaiLeaf',
      'cabbageLeaf',
      'squid',
      'shrimp',
    ].includes(f.id)
    const gourd = f.id.startsWith('winter') || f.id.startsWith('pumpkin')
    const stockHeight = Math.max(
      ...(s?.before ?? [0]).map(
        (id) => bounds(pieces[id], rr).floor + bounds(pieces[id], rr + Math.PI).floor,
      ),
    )
    const height = gourd
      ? stockHeight + 28
      : f.meat
        ? stockHeight + 25
        : thin
          ? stockHeight + 30
          : f.diameter + 14
    const bevel = (s?.tilt ?? 90) * deg
    const leanSign = angle === 0 ? -1 : 1
    const span = height / Math.sin(bevel)
    const root = s?.rootStop ?? 0
    const point = new V(angle === 0 ? root / 2 : at, 0, angle === 0 ? at : 0)
    guidance.position.copy(point)
    guidance.rotation.y = -angle
    tiltGroup.rotation.x = leanSign * (Math.PI / 2 - bevel)
    plane.visible = border.visible = g.切割面 && !split && (!prior || t >= 0.24)
    guidance.scale.x = gourd
      ? 1.48
      : angle === 0
        ? Math.max(1, (f.length - root) / 110)
        : f.id === 'squid'
          ? 1.32
          : 1
    plane.scale.y = span / 60
    plane.position.y = span / 2
    border.scale.y = span / 60
    trace.visible = g.落刀位置
    trajectory.visible = g.运动轨迹
    const from = prior
    const transition = from ? smooth(t / 0.24) : 1
    const mid = from
      ? new V(
          from.angle === 0 ? (from.rootStop ?? 0) / 2 : from.at,
          0,
          from.angle === 0 ? from.at : 0,
        ).lerp(point, transition)
      : point.clone()
    const signedLean = (ang: number, bev: number) => (ang === 0 ? -1 : 1) * (Math.PI / 2 - bev)
    const bladeUp = (ang: number, bev: number) =>
      ang === 0
        ? new V(0, Math.sin(bev), -Math.cos(bev))
        : new V(-Math.sin(ang) * Math.cos(bev), Math.sin(bev), Math.cos(ang) * Math.cos(bev))
    const handleShift = (ang: number) =>
      ang === 0 || gourd || f.id === 'squid' ? 0 : gaps[i]?.lanes.size ? -6 : -32
    const yaw = from ? T.MathUtils.lerp(from.angle * deg, angle, transition) : angle
    const prevBevel = (from?.tilt ?? 90) * deg
    const targetLean = signedLean(angle, bevel)
    const prevLean = from ? signedLean(from.angle * deg, prevBevel) : targetLean
    blade.rotation.y = -yaw
    blade.rotation.x = T.MathUtils.lerp(prevLean, targetLean, transition)
    blade.scale.x = gourd
      ? 1.06
      : angle === 0
        ? root
          ? (f.length - root) / 174
          : Math.max(1, f.length / 165)
        : 1
    const yTarget = height * (1 - state.down) + (s?.clearance ?? 0) * state.down + 0.05
    const targetLift = bladeUp(angle, bevel).multiplyScalar(yTarget / Math.sin(bevel))
    const prevLift = from
      ? bladeUp(from.angle * deg, prevBevel).multiplyScalar(yTarget / Math.sin(prevBevel))
      : targetLift
    const shift = from
      ? T.MathUtils.lerp(handleShift(from.angle * deg), handleShift(angle), transition)
      : handleShift(angle)
    blade.position
      .copy(mid)
      .add(new V(Math.cos(yaw), 0, Math.sin(yaw)).multiplyScalar(shift))
      .add(prevLift.clone().lerp(targetLift, transition))
    blade.position.y += (1 - entry) * 280
    const turn = (s?.roll ?? 0) - (prior?.roll ?? 0)
    rollGroup.visible = display && g.滚动箭头 && !!turn && t < 0.34
    rollGroup.position.set(point.x - 14, f.diameter / 2, 0)
    rollGroup.rotation.x = (move - 0.5) * turn * deg
    axes.visible = display && g.局部坐标
    axes.position.set(0, f.diameter / 2, 0)
    axes.rotation.x = rr
    grain.visible = !!f.meat && f.category === '肉类' && g.肌纤维方向 && display && ready
    const side = grain.visible && angle !== 0 ? -53 : 53
    label.classList.toggle('far', side < 0)
    anchor.copy(point).add(new V(side * Math.cos(angle), 4, side * Math.sin(angle)))
    const info = []
    if (g.刀刃夹角) {
      info.push(Math.round(angle / deg) + '°')
      if (s?.tilt && s.tilt !== 90) info.push('刀身 ' + s.tilt + '°')
    }
    if (g.旋转角度 && turn && t < 0.34) info.push('滚动 ' + turn + '°')
    if (g.进刀距离 && s?.pitch) info.push(s.pitch.toFixed(1) + ' mm')
    label.textContent = guidance.visible ? info.join(' · ') : ''
    label.hidden = !label.textContent
    skin.emissive.setHex(g.当前操作 && display && !finish ? 0x341900 : 0)
    flesh.emissive.setHex(g.切面高亮 ? 0x633719 : 0)
    const opacity = display && !finish ? Math.max(0.09, 1 / Math.sqrt(s?.before.length || 1)) : 1
    const ids: number[] = [],
      angles: number[] = [],
      positions: T.Vector3[] = []
    function place(id: number, r: number, pos: T.Vector3) {
      ids.push(id)
      angles.push(r)
      positions.push(pos)
      if (
        f.id === 'carrot' &&
        pieces[id].box.min[0] <= -f.length / 2 + 0.001 &&
        !single &&
        id === 0
      ) {
        crown.visible = true
        crown.position.copy(pos)
        crown.rotation.x = r
      }
    }
    let width = gourd
      ? f.id === 'winterWhole' || f.id === 'pumpkinWhole'
        ? 568
        : 478
      : 459 + Math.max(0, f.diameter - 50) * 1.4
    const boardDepth = pack.depth + (compare ? f.diameter + 16 : 0)
    const ease = compare ? 1 : finish && !preview ? arrange : 0
    wood.scale.x = 1 + Math.max(0, (pack.width + 24) / 340 - 1) * ease
    wood.scale.z = 1 + Math.max(0, (boardDepth + 25) / 226 - 1) * ease
    if (single) {
      const id = results[index % results.length],
        p = pieces[id]
      const b = bounds(p, 0)
      width = Math.max(b.w, b.d, p.box.max[1] - p.box.min[1]) * 2.25
      place(id, 0, new V(-b.x, -(p.box.min[1] + p.box.max[1]) / 2, -b.z))
    } else if (compare) {
      const original = bounds(pieces[0], 0)
      place(0, 0, new V(0, original.floor, -pack.depth / 2 - 8))
      results.forEach((id) =>
        place(
          id,
          pack.rotations.get(id)!,
          pack.positions
            .get(id)!
            .clone()
            .add(new V(0, 0, f.diameter / 2 + 8)),
        ),
      )
      width = Math.max(459, pack.width + 120)
    } else if (!s) {
      place(0, 0, new V(0, bounds(pieces[0], 0).floor, 0))
    } else {
      const full = finish ? arrange : 0
      const past = strokes.slice(0, i).flatMap((k) => k.saved)
      const active = split ? [...s.plus, ...s.minus] : s.before
      let floor = -Infinity
      for (const id of active) floor = Math.max(floor, bounds(pieces[id], rr).floor)
      const all = past.length ? [...past, ...active] : active
      const portion = smooth((t - 0.73) / 0.27)
      for (let j = 0; j < all.length; j++) {
        const id = all[j],
          piece = pieces[id]
        const saved = j < past.length,
          released = split && s.saved.includes(id)
        const removed = split && s.removed.includes(id)
        const positive = (removed || released) && s.plus.includes(id)
        if (removed && (s.clearance || s.rootStop || portion === 1)) continue
        if (
          !removed &&
          (saved ||
          released ||
          finish ||
          (gaps[i]?.after.has(id) && split) ||
          gaps[i]?.before.has(id)
            ? !g.已切部分
            : !g.剩余食材)
        )
          continue
        const distances = gaps[i]
        const startGap = distances?.before.get(id) ?? 0
        const endGap = distances?.after.get(id) ?? startGap
        const gap =
          removed || released
            ? spread * (positive ? 1 : -1) * 7
            : T.MathUtils.lerp(startGap, endGap, spread)
        let r = rr
        const pos = new V(
          Math.sin(angle) * gap,
          floor,
          (angle === 0 ? gap : -Math.cos(angle) * gap) + (distances?.lanes.get(id) ?? 0),
        )
        if (prior && distances?.reset && !distances.lanes.size && t < 0.24) {
          const residual = (distances.old.get(id) ?? 0) * (1 - smooth(t / 0.24))
          pos.x += Math.sin(prior.angle * deg) * residual
          pos.z += (prior.angle === 0 ? 1 : -Math.cos(prior.angle * deg)) * residual
        }
        if (s.looseCore === id) {
          if (f.id === 'pumpkinWhole') pos.z += 60 * smooth((t - 0.78) / 0.22)
          else pos.x = -42 * smooth((t - 0.78) / 0.22)
        } else if (saved || released) {
          const dest = pack.saved.get(id) ?? new V(0, floor, -73)
          const q = saved ? 1 : portion
          pos.lerp(dest, q)
          r %= Math.PI * 2
          if (r > Math.PI) r -= Math.PI * 2
          r *= 1 - q
        } else if (removed) {
          const distance = (positive ? 1 : -1) * (s.looseCore ? 80 : 54) * portion
          if (f.id === 'pumpkinWhole' && s.looseCore) pos.x += 128 * smooth((t - 0.6) / 0.26)
          pos.x += Math.sin(angle) * distance
          pos.z += (angle === 0 ? 1 : -Math.cos(angle)) * distance
        }
        if (full && !removed) {
          pos.lerp(pack.positions.get(id)!, full)
          r %= Math.PI * 2
          if (r > Math.PI) r -= Math.PI * 2
          r = T.MathUtils.lerp(r, pack.rotations.get(id)!, full)
        }
        if (saved || released || full || removed) pos.y = Math.max(pos.y, bounds(piece, r).floor)
        place(id, r, pos)
      }
      width += Math.max(0, pack.width - 370) * full
    }
    if (!batch || ids.length !== visible.length || ids.some((id, slot) => id !== visible[slot])) {
      visible = ids
      batch = pieceBatch(ids.map((id) => pieces[id]))
      mesh.geometry.dispose()
      mesh.geometry = batch.geometry
    }
    mesh.visible = ids.length > 0
    shadows.count = ids.length
    shadows.visible = !single && mesh.visible
    shadows.material.opacity = opacity
    for (let slot = 0; slot < ids.length; slot++) {
      const pos = positions[slot],
        r = angles[slot]
      if (!batch.place(slot, r, pos)) continue
      const b = bounds(pieces[ids[slot]], r)
      shadow.scale.set(b.w * 1.4, b.d * 1.58, 1)
      shadow.position.set(pos.x + b.x, 0.16, pos.z + b.z)
      shadow.updateMatrix()
      shadows.setMatrixAt(slot, shadow.matrix)
      shadows.instanceMatrix.needsUpdate = true
    }
    if (!single)
      width = Math.max(width, 342 * wood.scale.x + 112 * wood.scale.z, 310 * wood.scale.z)
    const follow = g.自动跟随 && ready && display
    if (follow || following) {
      const target = follow ? new V(mid.x * 0.77, 24, mid.z) : center
      camera.position.add(target.clone().sub(controls.target))
      controls.target.copy(target)
      following = follow
      if (follow) width = 338
    }
    if (change) resetCamera(chosen)
    if (frameWidth !== width) {
      frameWidth = width
      project()
    }
    renderer.shadowMap.needsUpdate = true
    render()
  }
  return {
    view(name: CameraName = '等轴视角') {
      resetCamera(name)
      render()
    },
    checkSize: surface.checkSize,
    meter: surface.meter,
    setPlaying(next: boolean) {
      if (!small || next === playing) return
      playing = next
      frames = late = 0
      resize()
      lastFrame = undefined
    },
    frameTime(ms: number) {
      if (!small || movingRatio === 1) return
      if (ms > 22) late++
      if (++frames < 45) return
      if (late >= 6) {
        movingRatio = Math.max(1, movingRatio - 0.2)
        resize()
        lastFrame = undefined
      }
      frames = late = 0
    },
    load,
    draw,
    zoom(factor: number) {
      currentScale = T.MathUtils.clamp(camera.zoom * factor, 0.25, 10)
      camera.zoom = currentScale
      camera.updateProjectionMatrix()
      render()
    },
    dispose() {
      controls.dispose()
      sun.shadow.dispose()
      dispose(scene)
      renderer.dispose()
      surface.dispose()
    },
  }
}
export type Viewer = Awaited<ReturnType<typeof createViewer>>
