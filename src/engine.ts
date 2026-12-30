import type { ManifoldToplevel, Manifold, Vec3, Box } from 'manifold-3d'
import { pumpkinCore } from './botanical.ts'
import { model, deg, type Food } from './produce.ts'

export type Piece = {
  vertices: Float32Array
  indices: Uint32Array
  skinStart: number
  skinEnd: number
  volume: number
  box: Box
  genus: number
}
export type Action = {
  angle: number
  roll: number
  at: number
  label: string
  tip: string
  tilt?: number
  pitch?: number
  clearance?: number
  rootStop?: number
}
export type Stroke = Action & {
  normal: Vec3
  offset: number
  before: number[]
  plus: number[]
  minus: number[]
  saved: number[]
  removed: number[]
  start: number
  end: number
  parents: [number, number, number][]
  releasedRow?: { row: number; parts: number[] }
  looseCore?: number
  fragments?: Record<number, number[]>
}
export type Lesson = {
  pieces: Piece[]
  strokes: Stroke[]
  results: number[]
  duration: number
  resultRoll?: number
  waste: number[]
}
export type Manual = { angle: number; turn: number; at: number }
export function plane(angle: number, roll: number, at: number, tilt = 90, floor = 0) {
  const a = angle * deg,
    b = roll * deg,
    g = tilt * deg
  const s = tilt === 90 ? 1 : Math.sin(g),
    c = tilt === 90 ? 0 : Math.cos(g)
  // Longitudinal cuts release the near side toward the viewer.
  // Tilting the blade (< 90°) leans the spine toward the remaining stock (-H).
  const wx = angle === 0 ? 0 : Math.sin(a) * s
  const wy = c
  const wz = angle === 0 ? s : -Math.cos(a) * s
  const normal: Vec3 = [
    wx,
    wy * Math.cos(b) + wz * Math.sin(b),
    -wy * Math.sin(b) + wz * Math.cos(b),
  ]
  return { normal, offset: at * (angle === 0 ? 1 : Math.sin(a)) * s - wy * floor }
}

// Project the remaining solid onto the next cut normal in the same frame as split().
export function cutRange(lesson: Lesson, angle: number, turn: number, length: number) {
  const roll = (lesson.strokes.at(-1)?.roll ?? 0) + turn
  const {
    normal: [x, y, z],
  } = plane(angle, roll, 0)
  const v = lesson.pieces[lesson.results.at(-1)!].vertices
  let lo = Infinity,
    hi = -Infinity
  for (let i = 0; i < v.length; i += 3) {
    const at = (v[i] * x + v[i + 1] * y + v[i + 2] * z) / x
    lo = Math.min(lo, at)
    hi = Math.max(hi, at)
  }
  const limit = Math.floor(length / 2) - 1
  return {
    min: Math.max(-limit, Math.floor(lo + 0.00005) + 1),
    max: Math.min(limit, Math.ceil(hi - 0.00005) - 1),
  }
}

export function buildLesson(
  api: ManifoldToplevel,
  f: Food,
  cut: string,
  manual?: Manual[],
): Lesson {
  const pieces: Piece[] = [],
    strokes: Stroke[] = [],
    waste: number[] = [],
    done: number[] = []
  const solids = new Map<number, Manifold>()
  const source = model(api, f),
    skin = source.originalID()
  function register(s: Manifold) {
    const data = s.getMesh(),
      run = data.runOriginalID.indexOf(skin)
    if (!pieces.length && run < 0) throw Error('Missing source surface identity')
    const id = pieces.length
    pieces.push({
      vertices: data.vertProperties,
      indices: data.triVerts,
      skinStart: data.runIndex[run] ?? 0,
      skinEnd: data.runIndex[run + 1] ?? 0,
      volume: s.volume(),
      box: s.boundingBox(),
      genus: s.genus(),
    })
    solids.set(id, s)
    return id
  }
  let active = [register(source)],
    resultRoll: number | undefined,
    time = 0,
    roll = 0
  const L = f.length / 2,
    R = f.diameter / 2
  const slots = [22, 0, -22]
  // The transverse pass frees four strips. Partition only in the empty slots,
  // keeping the linked layers of each strip together for inspection.
  function unpackRow(row: number) {
    const parts: number[] = []
    let rest = solids.get(row)!
    solids.delete(row)
    for (const z of slots) {
      const [piece, next] = rest.splitByPlane([0, 0, 1], z)
      rest.delete()
      if (piece.volume() > 0) parts.push(register(piece))
      else piece.delete()
      rest = next
    }
    if (rest.volume() > 0) parts.push(register(rest))
    else rest.delete()
    return parts
  }
  function stockFloor(ids: number[], rotation: number) {
    const r = rotation * deg,
      c = Math.cos(r),
      s = Math.sin(r)
    let floor = -Infinity
    for (const id of ids) {
      const v = pieces[id].vertices
      for (let j = 0; j < v.length; j += 3) floor = Math.max(floor, -(c * v[j + 1] - s * v[j + 2]))
    }
    return floor
  }
  type Keep = 'both' | 'minus' | 'plus' | 'save'
  function split(action: Action, keep: Keep = 'both') {
    const tilt = action.tilt ?? 90
    const floor = tilt === 90 ? 0 : stockFloor(active, action.roll)
    const { normal, offset } = plane(action.angle, action.roll, action.at, tilt, floor)
    const before = active,
      plus: number[] = [],
      minus: number[] = [],
      parents: Stroke['parents'] = []
    let releasedRow: Stroke['releasedRow']
    let fragments: Stroke['fragments']
    // An irregular strip can already be several disconnected pieces. Track
    // each before the next pass so a plane in empty space makes no new cut.
    function addSide(side: number[], id: number) {
      if (!manual && cut === 'dice' && pieces[id].genus < 0) {
        const whole = solids.get(id)!
        const parts = whole.decompose()
        if (parts.length > 1 && parts.every((part) => part.volume() > 0)) {
          const ids = parts.map(register)
          fragments ??= {}
          fragments[id] = ids
          side.push(...ids)
          whole.delete()
          solids.delete(id)
          return
        }
        parts.forEach((part) => part.delete())
      }
      side.push(id)
    }
    for (const index of before) {
      const s = solids.get(index)!
      const [p, m] = s.splitByPlane(normal, offset)
      if (p.volume() < 0.001 || m.volume() < 0.001) {
        ;(p.volume() > m.volume() ? plus : minus).push(index)
      } else {
        const a = register(p),
          b = register(m)
        parents.push([index, a, b])
        if (!manual && cut === 'rootStrips') {
          releasedRow = { row: a, parts: unpackRow(a) }
          plus.push(...releasedRow.parts)
        } else addSide(plus, a)
        addSide(minus, b)
        s.delete()
        solids.delete(index)
        continue
      }
      p.delete()
      m.delete()
    }
    if (!parents.length) return false
    active = keep === 'both' ? [...plus, ...minus] : keep === 'plus' ? plus : minus
    const removed = keep === 'plus' ? minus : keep === 'minus' ? plus : []
    const saved = keep === 'save' ? plus : []
    waste.push(...removed)
    done.push(...saved)
    const start = time
    time += action.roll !== (strokes.at(-1)?.roll ?? 0) ? 3.6 : strokes.length < 3 ? 2.7 : 1.82
    strokes.push({
      ...action,
      normal,
      offset,
      before,
      plus,
      minus,
      parents,
      releasedRow,
      fragments,
      saved,
      removed,
      start,
      end: time,
    })
    roll = action.roll
    return true
  }
  function cross(
    at: number,
    angle: number,
    label: string,
    tip: string,
    keep: Keep = 'both',
    pitch?: number,
    tilt?: number,
  ) {
    return split({ angle, roll, at, label, tip, pitch, ...(tilt ? { tilt } : {}) }, keep)
  }
  function along(
    at: number,
    rotation: number,
    label: string,
    tip: string,
    keep: Keep = 'both',
    pitch?: number,
    tilt?: number,
  ) {
    return split({ angle: 0, roll: rotation, at, label, tip, pitch, ...(tilt ? { tilt } : {}) }, keep)
  }
  // A narrow Boolean slot represents the displaced material at a partial cut.
  // Keep its volume in the waste ledger instead of silently deleting it.
  function score(
    at: number,
    angle: number,
    rotation: number,
    clearance: number,
    label: string,
    tip: string,
    pitch?: number,
    rootStop?: number,
    tilt = 90,
  ) {
    const id = active[0],
      stock = solids.get(id)!
    const floor = stockFloor([id], rotation)
    const bottom = -floor
    const box = api.Manifold.cube([0.55, 220, 260], true)
    const tilted = tilt === 90 ? box : box.rotate(0, 0, 90 - tilt)
    const aligned = tilted.rotate(0, angle === 0 ? -90 : 90 - angle, 0)
    const positioned = aligned.translate(
      angle === 0 ? 0 : at,
      bottom,
      angle === 0 ? at : 0,
    )
    const baseClip = positioned.trimByPlane([0, 1, 0], bottom + clearance)
    const clipped = rootStop ? baseClip.trimByPlane([1, 0, 0], -L + rootStop) : baseClip
    const tool = clipped.rotate(-rotation, 0, 0)
    const [slot, rest] = stock.split(tool)
    const removed = register(slot),
      kept = register(rest)
    const temps = new Set([stock, tool, clipped, baseClip, positioned, aligned, tilted, box])
    for (const solid of temps) solid.delete()
    solids.delete(id)
    const start = time
    time += roll === rotation ? 1.45 : 3.6
    roll = rotation
    strokes.push({
      angle,
      roll,
      at,
      ...(tilt === 90 ? {} : { tilt }),
      clearance,
      rootStop,
      label,
      tip,
      pitch,
      ...plane(angle, roll, at, tilt, floor),
      before: active,
      plus: [removed],
      minus: [kept],
      parents: [[id, removed, kept]],
      saved: [],
      removed: [removed],
      start,
      end: time,
    })
    waste.push(removed)
    active = [kept]
  }
  function series(radius: number, step: number, rotation: number, label: string, tip: string) {
    for (let at = Math.floor((radius - 1) / step) * step; at >= -radius + 1; at -= step) {
      if (rotation === -1) cross(at, 90, label, tip, 'both', step)
      else along(at, rotation, label, tip, 'both', step)
    }
  }
  function cutPanel() {
    const dice = cut === 'pepperDice'
    const pitch = dice ? 10 : 5
    for (let at = 20; at >= -20; at -= pitch)
      along(
        at,
        0,
        dice ? '纵切宽条' : '外皮朝下纵切丝',
        '外皮朝下，沿长边每隔 ' + pitch + ' mm 切一刀。弧面两侧会留下较窄的条。',
        'both',
        pitch,
      )
    if (dice) {
      const centre = f.id.endsWith('Panel') ? 0 : 9
      for (let x = centre + 20; x >= centre - 20; x -= 10)
        cross(
          x,
          90,
          '横切椒丁',
          '把椒条排齐，垂直长边每隔 10 mm 横切，保留椒肉原来的厚度。',
          'both',
          10,
        )
    }
  }
  try {
    if (manual) {
      for (const m of manual) {
        if (
          !split(
            {
              angle: m.angle,
              roll: roll + m.turn,
              at: m.at,
              label: '实验切割',
              tip: '只滚动剩余食材，观察相邻切面的交线。',
            },
            'save',
          )
        )
          throw Error('这一刀没有切开余料，请调整落刀位置或角度。')
      }
    } else if (f.meat) {
      if (!f.cuts.includes(cut)) throw Error('此部位暂不支持该刀法。')
      if (cut === 'fishSlice') {
        const salmon = f.id === 'salmon'
        const tilt = salmon ? 40 : 35
        const step = salmon ? 12 : 9
        const firstCut = L - (salmon ? 14 : 13)
        const lastCut = -L + (salmon ? 36 : 38)
        cross(
          firstCut,
          90,
          '修齐鱼尾端',
          '刀身向鱼头一侧倾斜至 ' + tilt + '°，先修去较薄的鱼尾尖，让后续鱼片厚薄均匀。',
          'minus',
          undefined,
          tilt,
        )
        for (let at = firstCut - step; at >= lastCut; at -= step) {
          const final = at - step < lastCut
          cross(
            at,
            90,
            final ? '切出末片并留头端' : '匀速斜片鱼片',
            final
              ? '保持 ' + tilt + '° 倾角切下最后一片均匀鱼片，剩余较厚的鱼头边料另留。'
              : '保持 ' + tilt + '° 倾角，向左移 ' + step + ' mm 一刀片下，注意每片厚薄均匀。',
            final ? 'plus' : 'both',
            step,
            tilt,
          )
        }
      } else if (cut === 'butterflySlice') {
        const tilt = 38
        const step = 8
        cross(
          L - 18,
          90,
          '修齐鱼尾端',
          '以 38° 倾角先修去最薄的鱼尾尖，让后续蝴蝶片厚薄接近。',
          'minus',
          undefined,
          tilt,
        )
        const last = -L + 38
        for (let at = L - 26; at >= last; at -= step * 2) {
          score(
            at,
            90,
            0,
            3,
            '第一刀斜片留底',
            '刀身倾斜 38° 下刀，距鱼皮约 3 mm 处停刀，保留底部相连。',
            step,
            undefined,
            tilt,
          )
          const final = at - step * 2 < last
          cross(
            at - step,
            90,
            final ? '第二刀切断并留头端' : '第二刀斜片切断',
            final
              ? '平行向左移 8 mm 一刀片到底，取下最后一片蝴蝶片，剩余鱼头边料另留。'
              : '平行向左移 8 mm，同角度一刀片到底，取下底部相连的蝴蝶片。',
            final ? 'plus' : 'save',
            step,
            tilt,
          )
        }
      } else {
        const widths: Record<string, number> = {
          meatSlice: 6,
          meatStrip: 12,
          meatDice: 18,
          medallion: 24,
          fishPortion: 36,
        }
        const step = widths[cut]
        if (!step) throw Error('此部位暂不支持该刀法。')
        const dice = cut === 'meatDice'
        const fish = f.category === '海鲜类'
        if (dice) {
          series(R, step, 0, '纵切宽条', '沿长边切出宽约 18 mm 的条，边缘保留原来的弧度。')
        }
        const first = dice ? '转向切第一排' : fish ? '分出第一段' : '横跨纹路下刀'
        const tip = dice
          ? '取少量宽条，平摆排齐。刀刃与肉条长边垂直。'
          : fish
            ? '从右侧量出一段，刀刃与长边垂直，轻扶鱼柳。'
            : '先看细密的平行纹路，再让刀刃垂直于这些纹路。'
        const next = dice
          ? '等距横切成丁'
          : fish
            ? '均匀分段'
            : cut === 'meatStrip'
              ? '等宽切条'
              : '等厚切片'
        for (let at = L - step; at > -L; at -= step) {
          const start = at === L - step
          cross(
            at,
            90,
            start ? first : next,
            start ? tip : '每刀向左移 ' + step + ' mm，观察相邻切面是否平行。',
            'both',
            step,
          )
        }
      }
    } else if (cut === 'crossScore') {
      for (let at = 72; at >= -84; at -= 12)
        score(
          at,
          45,
          0,
          2.5,
          '第一遍斜划留底',
          '刀刃与长边成 45°，竖直轻划鱿鱼内侧，覆盖整片并留底约 2.5 mm。',
          12,
        )
      for (let at = 72; at >= -84; at -= 12)
        score(
          at,
          135,
          0,
          2.5,
          '交叉划成网格',
          '转动刀向 90° 与第一遍交叉，保持等距和留底，形成覆盖整片的菱形网格。',
          12,
        )
      along(0, 0, '沿中线纵分', '花刀划完后，沿长边中线纵切到底，分成两条。')
      for (const at of [23, -22])
        cross(
          at,
          90,
          '横切改块',
          '垂直长边每隔 45 mm 切到底，分成六块带完整花刀的鱿鱼片。',
          'both',
          45,
        )
    } else if (cut === 'wheatScore') {
      for (let at = 55; at >= -45; at -= 10)
        score(
          at,
          90,
          0,
          2.5,
          '斜刀划平行纹',
          '刀身向左侧倾斜 45°，在鱿鱼内侧划出平行斜纹，底部留约 2.5 mm 不切断。',
          10,
          undefined,
          45,
        )
      for (let at = 30; at >= -30; at -= 10)
        score(
          at,
          0,
          0,
          2.5,
          '直刀纵向交叉',
          '刀身立直 90°，垂直于第一遍斜纹沿长轴划开，同样留底约 2.5 mm。',
          10,
        )
      along(0, 0, '沿中线纵分', '保持刀身竖直，沿中线纵切到底，把鱿鱼板分为两长条。')
      for (const [i, at] of [20, -20].entries())
        cross(
          at,
          90,
          '顺斜纹改块',
          '顺着第一遍 45° 斜刀方向切到底，保留完整麦穗纹路，分成六块。',
          'both',
          i ? 40 : undefined,
          45,
        )
    } else if (f.id === 'squidTube' && cut === 'squidRings') {
      cross(44, 90, '切去尾尖', '先切去封闭的鱿鱼尾尖，露出中空筒腔。尾尖可另用。', 'minus')
      for (let at = 34; at >= -56; at -= 10)
        cross(
          at,
          90,
          '横切鱿鱼圈',
          '轻扶鱿鱼筒外壁，垂直长轴每隔 10 mm 横切一圈，避免压扁。',
          'both',
          10,
        )
    } else if (cut === 'backSplit') {
      score(
        0,
        0,
        0,
        5.5,
        '沿虾背纵剖留底',
        '放稳虾仁，沿背部中线从头端向尾端纵向划开，留腹部约 5.5 mm 相连，挑去虾线即可。',
      )
    } else if (cut === 'accordion' || cut === 'linked') {
      const len = cut === 'linked' ? 32 : 46
      cross(len, 90, '取平直的一段', '选择粗细均匀的一段，便于控制刀缝深度。', 'minus')
      cross(-len, 90, '切齐另一端', '取中段放稳，两端另用。', 'plus')
      if (cut === 'accordion') {
        for (let at = 28; at >= -28; at -= 5)
          score(at, 45, 0, 15, '斜切留底', '刀刃斜跨黄瓜，竖直落刀，底部保持连接。', 5)
        for (let at = 40; at >= -40; at -= 5)
          score(at, 90, 180, 15, '翻面横切', '提刀后翻转半圈，改用直刀，仍要保留连接。', 5)
      } else {
        for (let at = 28; at >= -28; at -= 8) {
          score(at, 90, 0, 8, '第一刀留底', '只切到距板约 8 mm 处，保留底部连接。', 4)
          if (at > -28)
            cross(
              at - 4,
              90,
              '第二刀切断',
              '向左移动一片的宽度，切到底，取下连着的两片。',
              'save',
              4,
            )
        }
      }
    } else if (f.id.startsWith('scallion') || f.id.startsWith('leek')) {
      const root = f.section ? -L : -L + 18
      if (!f.section) cross(root, 90, '切去根须', '贴近根盘切去根须，尽量保留白色叶鞘。', 'plus')
      const angle = cut === 'biasChunk' || cut === 'bias' ? 52 : 90
      const step =
        cut === 'scallion' ? 3 : cut === 'rings' || cut === 'bias' ? 6 : cut === 'chunk' ? 32 : 26
      const branch = f.id === 'leek' ? 24 : -36
      for (let at = L - step; at > root + (angle === 90 ? 1 : R); at -= step) {
        const leafy = f.section ? f.id.endsWith('Green') : at > branch
        const title = angle === 52 ? '斜切' : cut === 'scallion' ? '细切' : '横切'
        cross(
          at,
          angle,
          title + (leafy ? '葱绿' : '葱白'),
          leafy
            ? '理顺分叉的葱叶，轻扶后切，不要压扁叶管。一刀可能切出几段葱叶。'
            : '葱白较实，继续保持间距。按需将葱白和葱绿分开放。',
          'both',
          step,
        )
      }
    } else if (cut === 'thickRound') {
      along(70, 0, '切下圆头', '将整瓜横放在稳定的一面上，从一侧切下弧形瓜头，另留。', 'minus')
      for (let at = 42; at >= -42; at -= 28)
        along(at, 0, '横切厚圆片', '垂直瓜身，每隔 28 mm 横切。切下的瓜片另放。', 'both', 28)
      along(-70, 0, '分出末片', '切出最后一片，另一端瓜头另留。', 'plus', 28)
    } else if (f.id.startsWith('winter')) {
      const flat = f.id === 'winterWhole' ? 90 : 0
      if (cut !== 'dice') resultRoll = flat
      if (flat) {
        along(
          14,
          0,
          '横切整瓜',
          '先把小冬瓜横放稳，垂直瓜身在靠近中间的位置下刀。留一边继续切。',
          'minus',
        )
        along(-14, 0, '取一片厚瓜片', '向内量 28 mm，平行切下完整厚片。其余两段另用。', 'plus', 28)
        roll = flat
      }
      if (f.id !== 'winterHalf')
        cross(0, 45, '瓜片对半分', '让厚片平贴砧板，经过中心对半切，留一半另切。', 'plus')
      cross(
        0,
        135,
        '再分成扇形瓣',
        '沿垂直于上次的方向切过中心，取一瓣示范，其余同法处理。',
        'plus',
      )
      cross(27, 90, '切去籽瓤', '在白色瓜肉与松软籽瓤交界处下刀，移开带籽的尖角。', 'plus')
      for (const angle of [60, 90, 120]) {
        cross(
          69 / Math.sin(angle * deg),
          angle,
          '沿弧面分次去皮',
          '保持切面贴板，分几次沿外缘竖直下刀，去掉深绿色硬皮。',
          'minus',
        )
      }
      if (cut === 'thin') {
        for (let x = 66; x > 27; x -= 3)
          cross(x, 90, '平行切薄片', '从外缘往里平行切片，保持约 3 mm 片厚。', 'both', 3)
      } else if (cut === 'dice') {
        along(0, flat + 90, '厚片分层', '将去皮去瓤的瓜瓣放稳，沿厚度中线分两层。')
        for (let at = 45; at >= -39; at -= 14)
          along(at, flat, '平放切条', '把两层分别放平，按 14 mm 间距切条。', 'both', 14)
        for (const x of [55, 41])
          cross(x, 90, '转向切丁', '把瓜条排齐，垂直长边切丁。边缘保留斜面。', 'both', 14)
      } else {
        for (const z of [16, -16])
          along(
            z,
            flat,
            '等距切段',
            '瓜瓣平放，沿宽度分段。两侧保留弧边，中央一段宽约 32 mm。',
            'both',
            32,
          )
      }
    } else if (f.id.startsWith('pumpkin')) {
      if (cut === 'half' || cut === 'quarter') {
        along(0, 0, '沿蒂窝纵剖', '先去硬蒂，把瓜放稳。沿蒂窝到底部的连线纵剖，露出籽瓤。')
        if (cut === 'quarter') {
          roll = 90
          cross(0, 90, '切面贴板再分', '每次放稳半个瓜，沿中央再纵分。分好后用勺刮净籽瓤。')
        }
      } else {
        const whole = f.id === 'pumpkinWhole'
        const flat = whole ? 90 : 0
        // Rest upright squash on the cross-cut, prepared slices on the broad face.
        if (cut !== 'dice') resultRoll = whole ? 0 : 90
        if (whole) {
          along(
            0,
            0,
            '纵剖整瓜，挖去籽瓤',
            '先去硬蒂，放稳后沿蒂窝纵剖。放下刀，用勺刮去半个瓜里的籽和丝瓤，其余半个另用。',
            'minus',
          )
          // Split the actual cut half with the spoon envelope and keep both outputs.
          const half = solids.get(active[0])!
          const spoon = pumpkinCore(api)
          const [pulp, clean] = half.split(spoon)
          spoon.delete()
          half.delete()
          solids.delete(active[0])
          const core = register(pulp),
            wall = register(clean)
          const first = strokes[0]
          active = [wall]
          first.minus = [wall, core]
          first.looseCore = core
          first.removed.push(core)
          waste.push(core)
          time += 1.35
          first.end = time
        }
        // The intact squash starts upright. After tipping the cut half down,
        // its stem axis runs across the board. Prepared portions start lengthwise.
        roll = flat
        const lengthwise = (
          at: number,
          label: string,
          tip: string,
          keep: Keep = 'both',
          pitch?: number,
        ) =>
          whole ? cross(at, 90, label, tip, keep, pitch) : along(at, 0, label, tip, keep, pitch)
        const across = (at: number, label: string, tip: string, pitch: number) =>
          whole
            ? along(at, 90, label, tip, 'both', pitch)
            : cross(at, 90, label, tip, 'both', pitch)
        if (f.id !== 'pumpkin') {
          lengthwise(
            14,
            '纵切半瓜',
            '用去瓤后的半个南瓜，切面贴板。顺着蒂窝到底部的方向纵切。',
            'minus',
          )
          lengthwise(
            -14,
            '切下厚片',
            '平行再切一刀，取一片厚约 28 mm 的南瓜。两侧可分别继续切。',
            'plus',
            28,
          )
        }
        if (cut === 'dice') {
          lengthwise(0, '厚片分层', '厚片切面贴板，沿厚度平分为两片。')
          for (let at = 70; at >= 14; at -= 14)
            along(
              at,
              flat + 90,
              '切成宽条',
              '将两片分别放平，每隔 14 mm 下刀，弧形边料一并保留。',
              'both',
              14,
            )
          for (let at = 42; at >= -42; at -= 14)
            across(at, '横切成丁', '分批排齐瓜条，垂直长边每隔 14 mm 切丁。', 14)
        } else if (cut === 'thin') {
          for (let at = 53; at >= -52; at -= 3)
            across(at, '横切薄片', '将南瓜片放稳，垂直长边每隔 3 mm 切一片。遇到硬皮不要强压。', 3)
        } else {
          for (const at of [32, 0, -32])
            across(at, '横切分段', '南瓜片平放后横切，中间段相隔 32 mm，两端稍短。', 32)
        }
      }
    } else if (f.id === 'pepper' || f.id === 'bell') {
      if (cut === 'half' || cut === 'quarter') {
        along(
          0,
          0,
          '整椒纵剖',
          '从果底沿长轴向蒂端纵剖，观察空腔、白筋和籽芯。切开后再摘去蒂和籽芯。',
        )
        if (cut === 'quarter')
          along(
            0,
            90,
            '分别纵分',
            '两半分别放平，再沿长轴纵分。保留白芯的位置方便观察，食用前去掉。',
          )
      } else {
        const head = f.id === 'pepper' ? -24 : -21
        const tail = f.id === 'pepper' ? 42 : 39
        cross(
          head,
          90,
          '切下蒂端，取出籽芯',
          '在椒肩下方横切。放下刀，从开口取出松开的籽芯，清理残籽和突出的白筋。',
          'plus',
        )
        // The first plane detaches the placenta. Retain both exact components.
        const stock = solids.get(active[0])!
        const parts = stock.decompose().sort((a, b) => b.volume() - a.volume())
        if (parts.length !== 2) throw Error('Expected a pepper wall and a loose core')
        const wall = register(parts[0]),
          core = register(parts[1])
        stock.delete()
        solids.delete(active[0])
        active = [wall]
        const stem = strokes[0]
        stem.plus = [wall, core]
        stem.looseCore = core
        stem.removed.push(core)
        waste.push(core)
        time += 1.35
        stem.end = time
        cross(
          tail,
          90,
          '切下底端',
          '横切去掉凹凸的底端，保留中空椒筒。两端可用的椒肉另留。',
          'minus',
        )
        if (cut === 'rings') {
          for (let at = tail - 6; at > head; at -= 6)
            cross(at, 90, '横切成圈', '椒筒横放，轻扶外壁，垂直长轴每隔 6 mm 切一圈。', 'both', 6)
        } else {
          along(
            0,
            45,
            '沿凹槽纵剖',
            '找到相对的两道凹槽，沿长轴剖成两半。留一半示范，其余另切。',
            'minus',
          )
          along(
            0,
            135,
            '分出一瓣椒壁',
            '把半筒切面贴板，顺另一道凹槽纵切。取一瓣，外皮朝下放稳。',
            'minus',
          )
          cutPanel()
        }
      }
    } else if (f.id === 'pepperPanel' || f.id === 'bellPanel') {
      cutPanel()
    } else if (f.halfOf) {
      if (cut === 'wedge') {
        along(0, 0, '沿中线纵分', '把纵剖的半份切面朝下，刀刃顺着原来的长轴，经中心线再切开。')
        along(0, 45, '平分第一瓣', '把第一瓣翻到平面放稳，沿中心分成两块。')
        along(0, -45, '平分另一瓣', '另一瓣同样处理。半份食材共分成四瓣。')
      } else if (cut === 'grain') {
        series(R, 5, 0, '顺根尖连线纵切', '半个洋葱切面朝下，沿根端到尖端的方向每隔 5 mm 纵切。')
      } else {
        if (cut === 'fan')
          along(0, 0, '纵分成两瓣', '半份切面贴板，从长边的中线纵切，得到两条四分之一瓣。')
        const step = cut === 'across' ? 4 : cut === 'thin' ? 3 : 6
        series(
          L,
          step,
          -1,
          cut === 'across'
            ? '逆纹横切'
            : cut === 'thin'
              ? '轻切薄片'
              : cut === 'fan'
                ? '横切扇形片'
                : '横切半圆片',
          '切面贴板，垂直长轴横切，每刀间隔约 ' + step + ' mm，边缘可略窄。',
        )
      }
    } else if (f.id === 'shiitakeWhole' || f.id === 'shiitake') {
      if (f.id === 'shiitakeWhole') {
        along(
          -3.7,
          0,
          '贴盖切下菌柄',
          '香菇侧放，沿菌盖下缘切去菌柄。嫩柄可另用，硬根去掉。',
          'plus',
        )
        roll = -90
      }
      if (cut === 'thin')
        series(L, 3, -1, '横切菌盖', '菌褶面朝下放稳，沿菌盖一侧每隔 3 mm 平行切片。')
      else {
        along(0, roll, '对半切菌盖', '菌褶面朝下，沿菌盖中线下刀。')
        if (cut === 'quarter')
          cross(0, 90, '垂直再分', '转动刀向，垂直于上一刀经过中心，切成四块。')
      }
    } else if (cut === 'leafShred') {
      series(L, 3, -1, '横切叶丝', '取一片去硬梗的叶子，展开压平，横着叶脉每隔 3 mm 切出细丝。')
    } else if (cut === 'kingPlank') {
      along(18, 0, '切下外侧一片', '沿菌柄从根端到盖端对刀。观察弧形外片的厚薄。', 'both', 6)
      for (let at = 12; at >= -18; at -= 6)
        along(
          at,
          0,
          '顺柄纵切长片',
          '刀刃顺着菌柄，向内移动 6 mm，保留菌盖与菌柄的连接。',
          'both',
          6,
        )
    } else if (cut === 'napaPieces') {
      along(0, 0, '沿叶脉纵分', '把摘下的单叶放平，顺中间的粗叶脉纵切到叶尖。')
      for (let at = L - 30; at > -L; at -= 30) {
        cross(
          at,
          90,
          at > -15 ? '横切薄叶' : '横切厚梗',
          at > -15
            ? '两半并排放好，从叶尖开始，每隔 30 mm 横切。'
            : '靠近粗叶脉的一端略厚，保持间距，切好的梗、叶分开放。',
          'both',
          30,
        )
      }
    } else if (cut === 'rootStrips') {
      for (const at of slots)
        score(
          at,
          0,
          0,
          0,
          '顺菜帮纵切留根',
          '让刀尖停在离根端 24 mm 处，纵切到底，根端暂时不切断。',
          22,
          24,
        )
      for (let at = L - 32; at > -L + 24; at -= 32)
        cross(at, 90, '从叶端横切', '转动刀向，从叶端向根端每隔 32 mm 横切一排。', 'both', 32)
      // Clear the slot endpoints by 1 mm to avoid a coplanar sliver at the root.
      cross(
        -L + 25,
        90,
        '最后切下根端',
        '在纵向刀口内侧 1 mm 处横切，取下根端，分开最后一排。',
        'plus',
        31,
      )
    } else if (f.id === 'napaHead') {
      along(0, 0, '穿过根心纵剖', '保留根端，沿长轴通过菜心，把整颗白菜纵分两半。')
      if (cut === 'quarter')
        along(
          0,
          90,
          '两半分别放平再剖',
          '每次只取半颗，切面贴板，从根心再纵分。动画并排展示切面位置。',
        )
    } else if (cut === 'floret') {
      along(0, 0, '顺着枝杈纵分', '从粗茎的中心对准两组花枝之间的空隙，避开花球。')
      along(0, 90, '逐枝分开', '两半分别放稳，沿剩余的分叉切开。这里并排演示两半的切面。')
    } else if (cut === 'leaf') {
      cross(
        -f.length * 0.085,
        90,
        '找准梗叶交界',
        f.id === 'napa'
          ? '找到白色宽帮逐渐变薄的位置，横切一刀，将厚帮与薄叶分开。'
          : '在厚梗过渡到薄叶的位置横切。较厚的梗与叶子分开放。',
      )
    } else if (cut === 'roll') {
      let hi = L,
        lo = -L
      if (f.id === 'carrot') {
        hi -= 13
        lo += 6
        cross(lo, 90, '切去根蒂', '先切掉带叶的一端，留出干净的切面。', 'plus')
        cross(hi, 90, '修去细尖', '薄薄切去尖端，避免细尖在炖煮时过早变软。', 'minus')
      }
      const count = Math.max(4, Math.round(pieces[active[0]].volume / 22000))
      for (let i = 1; i < count; i++) {
        if (i > 1) roll += 90
        const { normal } = plane(45, roll, 0)
        const rem = solids.get(active[0])!,
          target = rem.volume() / (count - i + 1)
        let a = lo - R,
          b = hi + R
        for (let j = 0; j < 11; j++) {
          const mid = (a + b) / 2,
            part = rem.trimByPlane(normal, mid * normal[0])
          if (part.volume() > target) a = mid
          else b = mid
          part.delete()
        }
        const at = (a + b) / 2
        cross(
          at,
          45,
          i === 1 ? '斜切第一块' : i === count - 1 ? '分匀最后两块' : '滚动后再斜切',
          i === 1
            ? '从右端斜切，刀身竖直。细的一端多留一点长度。'
            : '抬刀后滚动余料，参考上一刀的切面调整落点，尽量让两块体积接近。',
          'save',
          hi - at,
        )
        hi = at
      }
    } else if (cut === 'trim') {
      cross(-L + 6, 90, '切去根端', '沿根端向内少许，竖直落刀。', 'plus')
      cross(L - 6, 90, '切去尾端', '观察尾端形状，尽量保留能用的部分。', 'minus')
    } else if (['half', 'quarter', 'moon', 'fan', 'wedge', 'grain', 'across'].includes(cut)) {
      along(0, 0, '沿中线剖开', '让刀刃顺着食材的长轴，平稳纵切。')
      if (['quarter', 'fan', 'wedge'].includes(cut))
        along(0, 90, '再纵切两半', '把切面贴板，分别从中心分开。动画保留拼合位置以便观察。')
      if (cut === 'wedge') {
        along(0, 135, '通过中心分瓣', '每瓣从中心向外平分。')
        along(0, 225, '均匀分瓣', '各瓣分别放稳，保留内外两侧。')
      }
      if (['moon', 'fan', 'across'].includes(cut)) {
        roll = 90
        series(
          L,
          cut === 'across' ? 4 : 6,
          -1,
          '横切成片',
          '保持切面稳定，垂直长轴横切，分批处理。',
        )
      }
      if (cut === 'grain') series(R, 5, 90, '沿纹理纵切', '顺长轴切开，控制相邻刀口的间隔。')
    } else if (['shred', 'baton', 'brunoise', 'sheet'].includes(cut)) {
      const size = cut === 'baton' ? 6 : cut === 'sheet' ? 4 : 3
      const len = Math.min(L - 2, cut === 'baton' ? 25 : 23)
      cross(len, 90, '截取短段', '先将长料横切，保留中心段示范，两侧另用。', 'minus')
      cross(-len, 90, '取出中段', '将选好的短段放稳。', 'plus')
      const width = Math.min(Math.floor((R * 0.55) / size) * size, 12)
      along(width, 0, '修平一侧', '切去弧面，边料另用。', 'minus')
      along(-width, 0, '修平另一侧', '与第一面平行，取出中间宽条。', 'plus')
      const top = cut === 'brunoise' ? 1.5 : width
      along(top, 90, '取平整切面', '翻至平面朝下，修去曲面。', 'minus')
      along(-top, 90, '取出示范料', '把边料放在一旁，继续处理中间部分。', 'plus')
      if (cut !== 'brunoise') series(top, size, 90, '切出薄板', '保持刀身竖直，各片等厚。')
      if (cut !== 'sheet')
        series(width, size, 180, '平放后切条', '取少量切片，放平后沿长边等宽下刀。')
      if (cut === 'brunoise')
        series(len, size, -1, '横切细丁', '把条排齐，保持横切间距与条宽一致。')
    } else if (cut === 'diamond') {
      const d = Math.min(14, L * 0.22)
      cross(d, 52, '斜切取段', '两刀保持平行，先留出一个斜段。', 'minus')
      cross(-d, 52, '取出斜段', '两端另留，继续处理中央这段。', 'plus')
      series(R, 4, 90, '翻稳切片', '将斜段转四分之一圈，沿长轴切薄片，观察平行四边形。')
    } else if (['dice', 'stick'].includes(cut)) {
      if (f.id === 'king')
        cross(35, 90, '分开菌盖与菌柄', '在菌盖下方收窄处横切，把两部分分别放稳，再按同一间距切。')
      const size = cut === 'dice' ? 14 : 9
      series(R, size, 0, '纵切厚片', '沿长轴切出等厚的片，留意弧形边料。')
      series(R, size, 90, '转向切条', '把片放平并排齐，沿长轴按相同宽度切条。')
      if (cut === 'dice') series(L, size, -1, '横切成丁', '刀刃与长条垂直，按条宽等距横切。')
    } else {
      const a = cut === 'bias' || cut === 'biasChunk' ? 52 : 90
      const step: Record<string, number> = {
        bias: 6,
        chunk: 32,
        biasChunk: 26,
        thin: 3,
        scallion: 3,
        rings: 6,
      }
      const pitch = step[cut] ?? 7
      for (let at = L - pitch; at > -L + 1; at -= pitch)
        cross(
          at,
          a,
          cut.includes('hunk') ? '等距切段' : '等距横切',
          '每刀保持平行，向左移动相同距离。',
          'both',
          pitch,
        )
    }
    return {
      pieces,
      strokes,
      results: [...done, ...active],
      duration: time + 2,
      resultRoll,
      waste,
    }
  } finally {
    for (const s of solids.values()) s.delete()
  }
}
