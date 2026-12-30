import test from 'node:test'
import assert from 'node:assert/strict'
import Module from 'manifold-3d'
import { buildLesson, cutRange } from '../src/engine.ts'
import { foods } from '../src/produce.ts'
import { methods, safetyVideo } from '../src/catalog.ts'
import { sample, stops, jump, lessonSteps, separations } from '../src/timeline.ts'
import { formatRoute, parseRoute } from '../src/url.ts'

const api = await Module()
api.setup()
test('lesson index links ingredients to named methods, teaching sizes and references', () => {
  const keys = new Set<string>()
  for (const f of foods) {
    assert.ok(f.prep && f.structure && f.en && f.name)
    assert.equal(new Set(f.cuts).size, f.cuts.length)
    for (const c of f.cuts) {
      keys.add(c)
      assert.ok(methods[c].size && methods[c].level)
      const sourceUrl = new URL(methods[c].source)
      assert.equal(sourceUrl.protocol, 'https:')
      assert.notEqual(sourceUrl.hostname, 'www.youtube.com')
      if (methods[c].video) {
        const videoUrl = new URL(methods[c].video!)
        assert.equal(videoUrl.protocol, 'https:')
      }
    }
  }
  assert.equal(new URL(safetyVideo).protocol, 'https:')
  assert.deepEqual([...keys].sort(), Object.keys(methods).sort())
})

test('URL route parsing restores valid lessons, lab mode and safe defaults', () => {
  assert.deepEqual(parseRoute('', foods), {
    food: foods[0],
    cut: 'roll',
    lab: false,
    mode: '自动演示',
  })
  const beef = foods.find((f) => f.id === 'beef')!
  assert.deepEqual(parseRoute('?food=beef&cut=meatSlice&mode=step', foods), {
    food: beef,
    cut: 'meatSlice',
    lab: false,
    mode: '分步教学',
  })
  assert.deepEqual(parseRoute('?food=beef&cut=nonexistent&lab=1', foods), {
    food: beef,
    cut: beef.cuts[0],
    lab: true,
    mode: '自动演示',
  })
  assert.deepEqual(parseRoute('?food=unknown&cut=dice', foods), {
    food: foods[0],
    cut: 'dice',
    lab: false,
    mode: '自动演示',
  })
  assert.equal(formatRoute(foods[0], 'roll', false, foods[0]), '')
  assert.equal(formatRoute(beef, 'meatSlice', false, foods[0]), '?food=beef&cut=meatSlice')
  assert.equal(formatRoute(foods[0], 'roll', true, foods[0]), '?food=carrot&lab=1')
})
test('replay, reverse navigation and exact contact instants', () => {
  const l = buildLesson(api, foods[0], 'roll')
  const points = stops(l)
  for (let i = 1; i < points.length; i++) {
    assert.equal(jump(points, points[i - 1], 1), points[i])
    assert.equal(jump(points, points[i], -1), points[i - 1])
  }
  const first = points.map((t) => sample(l, t))
  assert.deepEqual(
    points
      .slice()
      .reverse()
      .map((t) => sample(l, t))
      .reverse(),
    first,
  )
  for (const s of l.strokes) {
    const t = s.start + (s.end - s.start) * 0.56
    assert.equal(sample(l, t).split, true)
    assert.equal(sample(l, t - 0.0001).split, false)
    assert.ok(sample(l, t).down > 0.99999)
    assert.equal(sample(l, t).roll, s.roll)
  }
})
test('guided steps follow the outline through repeated strokes and final arrangement', () => {
  const l = buildLesson(api, foods[0], 'roll')
  const steps = lessonSteps(l)
  assert.deepEqual(
    steps.map((s) => s.title),
    ['切去根蒂', '修去细尖', '斜切第一块', '滚动后再斜切', '分匀最后两块', '查看成品'],
  )
  for (const step of steps.slice(0, -1)) assert.equal(sample(l, step.at).stroke.label, step.title)
  assert.equal(steps.at(-1)!.at, l.duration)
  assert.equal(sample(l, steps.at(-1)!.at).arrange, 1)
})

test('prepared meat and fish portions use the advertised spacing and keep every cut', () => {
  const width: Record<string, number> = {
    meatSlice: 6,
    meatStrip: 12,
    meatDice: 18,
    medallion: 24,
    fishPortion: 36,
  }
  const proteins = foods.filter((food) => food.meat)
  assert.equal(proteins.length, 7)
  for (const f of proteins) {
    assert.equal(new URL(f.meat!.source).protocol, 'https:')
    for (const cut of f.cuts) {
      if (cut === 'fishSlice' || cut === 'butterflySlice') continue
      const l = buildLesson(api, f, cut)
      assert.equal(l.waste.length, 0)
      assert.equal(
        l.strokes.some((s) => s.angle === 0),
        cut === 'meatDice',
      )
      assert.ok(l.strokes.every((s) => s.pitch === width[cut] && s.roll === 0))
      const across = l.strokes.filter((s) => s.angle === 90)
      assert.equal(across.length, f.length / width[cut] - 1)
      for (const [i, s] of across.entries()) assert.equal(s.at, f.length / 2 - (i + 1) * width[cut])
      const gaps = separations(l)
      const second = l.strokes.indexOf(across[1])
      assert.ok(gaps[second].before.has(across[0].plus[0]))
      if (cut === 'meatDice') assert.ok(gaps[second].lanes.size > 0)
    }
  }
})

test('seafood recipes preserve connectivity for scored squid, tilted fish slices and butterflied shrimp', () => {
  const load = (id: string, cut: string) =>
    buildLesson(
      api,
      foods.find((f) => f.id === id)!,
      cut,
    )
  const components = (l: ReturnType<typeof buildLesson>, id: number) => {
    const p = l.pieces[id]
    const mesh = new api.Mesh({ numProp: 3, vertProperties: p.vertices, triVerts: p.indices })
    const stock = new api.Manifold(mesh),
      parts = stock.decompose()
    const count = parts.length
    stock.delete()
    parts.forEach((part) => part.delete())
    return count
  }

  for (const cut of ['crossScore', 'wheatScore']) {
    const l = load('squid', cut)
    const scored = l.strokes.filter((s) => s.clearance)
    assert.ok(scored.length > 0)
    for (const s of scored) assert.equal(components(l, s.minus[0]), 1)
    assert.equal(l.results.length, 6)
    const floor = l.pieces[0].box.min[1]
    const passes = [...new Set(scored.map((s) => s.angle))]
    assert.equal(passes.length, 2)
    for (const id of l.results) {
      assert.equal(components(l, id), 1)
      const v = l.pieces[id].vertices
      for (const angle of passes) {
        const planes = scored.filter((s) => s.angle === angle)
        let hits = 0
        for (let j = 0; j < v.length; j += 3) {
          if (Math.abs(v[j + 1] - (floor + 2.5)) > 0.05) continue
          if (
            planes.some(
              (s) =>
                Math.abs(
                  s.normal[0] * v[j] + s.normal[1] * v[j + 1] + s.normal[2] * v[j + 2] - s.offset,
                ) < 0.28,
            )
          )
            hits++
        }
        assert.ok(hits > 0, `${cut} block ${id} has grooves from pass ${angle}°`)
      }
    }
    if (cut === 'crossScore') {
      const across = l.strokes.filter((s) => s.angle === 90)
      assert.equal(across.length, 2)
      assert.equal(across[0].at - across[1].at, across[1].pitch)
    }
    if (cut === 'wheatScore') {
      assert.ok(l.strokes.some((s) => s.tilt === 45 && s.clearance === 2.5))
      assert.ok(l.strokes.some((s) => s.tilt === 45 && !s.clearance))
    }
  }

  const rings = load('squidTube', 'squidRings')
  assert.equal(rings.waste.length, 1)
  assert.equal(rings.results.length, 11)
  for (const id of rings.results) {
    assert.equal(rings.pieces[id].genus, 1)
    assert.ok(Math.abs(rings.pieces[id].box.max[0] - rings.pieces[id].box.min[0] - 10) < 0.001)
  }

  for (const [id, expectedTilt, expectedStep] of [
    ['seabass', 35, 9],
    ['salmon', 40, 12],
  ] as const) {
    const l = load(id, 'fishSlice')
    assert.equal(l.waste.length, 2)
    assert.ok(l.strokes.every((s) => s.tilt === expectedTilt))
    assert.ok(l.strokes.slice(1).every((s) => s.pitch === expectedStep))
    const expectedThickness = expectedStep * Math.sin((expectedTilt * Math.PI) / 180)
    const [nx, ny, nz] = l.strokes[0].normal
    for (const pid of l.results) {
      assert.equal(components(l, pid), 1)
      const v = l.pieces[pid].vertices
      let lo = Infinity,
        hi = -Infinity
      for (let j = 0; j < v.length; j += 3) {
        const d = nx * v[j] + ny * v[j + 1] + nz * v[j + 2]
        lo = Math.min(lo, d)
        hi = Math.max(hi, d)
      }
      assert.ok(
        Math.abs(hi - lo - expectedThickness) < 0.01,
        `${id} slice ${pid} normal thickness ${(hi - lo).toFixed(2)} != ${expectedThickness.toFixed(2)}`,
      )
    }
  }

  const butterfly = load('seabass', 'butterflySlice')
  assert.equal(butterfly.results.length, 6)
  assert.ok(butterfly.strokes.every((s) => s.tilt === 38))
  const scores = butterfly.strokes.filter((s) => s.clearance === 3)
  assert.equal(scores.length, 6)
  const bassFloor = butterfly.pieces[0].box.min[1]
  for (const id of butterfly.results) {
    assert.equal(components(butterfly, id), 1)
    const v = butterfly.pieces[id].vertices
    let grooveVerts = 0
    for (let j = 0; j < v.length; j += 3)
      if (Math.abs(v[j + 1] - (bassFloor + 3)) < 0.05) grooveVerts++
    assert.ok(grooveVerts > 0, `butterfly piece ${id} has internal 3 mm hinge groove`)
  }

  const shrimp = load('shrimp', 'backSplit')
  assert.equal(shrimp.strokes.length, 1)
  assert.equal(shrimp.strokes[0].angle, 0)
  assert.equal(shrimp.strokes[0].clearance, 5.5)
  assert.equal(shrimp.results.length, 1)
  assert.equal(components(shrimp, shrimp.results[0]), 1)
})

test('napa leaf, prepared half and head have distinct starting stock and operations', () => {
  const load = (id: string, cut: string) =>
    buildLesson(
      api,
      foods.find((f) => f.id === id)!,
      cut,
    )
  const leaf = load('napa', 'napaPieces')
  const half = load('napaHalf', 'rootStrips')
  const head = load('napaHead', 'half')
  assert.equal(leaf.results.length, 12)
  assert.equal(leaf.strokes[0].angle, 0)
  assert.ok(leaf.pieces[0].box.max[1] - leaf.pieces[0].box.min[1] < 15)
  assert.ok(Math.abs(half.pieces[0].box.min[1]) < 0.001)
  assert.ok(half.pieces[0].volume > 0.45 * head.pieces[0].volume)
  assert.ok(half.pieces[0].volume < 0.55 * head.pieces[0].volume)
  assert.equal(half.strokes.filter((s) => s.rootStop === 24).length, 3)
  assert.equal(half.results.length, 20)
  for (const s of half.strokes.slice(3)) {
    const { row, parts } = s.releasedRow!
    assert.equal(parts.length, 4)
    const volume = parts.reduce((sum, id) => sum + half.pieces[id].volume, 0)
    assert.ok(Math.abs(volume / half.pieces[row].volume - 1) < 1e-6)
    for (const id of parts) {
      const { min, max } = half.pieces[id].box
      for (const z of [22, 0, -22]) assert.ok(min[2] > z || max[2] < z)
    }
  }
  assert.equal(half.waste.length, 4)
  assert.ok(Math.abs(half.pieces[half.waste.at(-1)!].box.max[0] + 67) < 0.001)
  assert.equal(head.results.length, 2)
  assert.equal(head.waste.length, 0)
})

test('king oyster has a wide stem, neck, overhanging cap and complete centre planks', () => {
  const f = foods.find((f) => f.id === 'king')!
  const l = buildLesson(api, f, 'kingPlank')
  const v = l.pieces[0].vertices
  function width(min: number, max: number) {
    const z = []
    for (let i = 0; i < v.length; i += 3) if (v[i] >= min && v[i] <= max) z.push(v[i + 2])
    assert.ok(z.length)
    return Math.max(...z) - Math.min(...z)
  }
  assert.ok(width(39, 55) > width(-31, -12))
  assert.ok(width(-31, -12) > width(28, 38) * 1.3)
  assert.ok(
    l.results.some((id) => {
      const { min, max } = l.pieces[id].box
      return max[0] - min[0] > 120 && Math.abs(max[2] - min[2] - 6) < 0.001
    }),
  )
})

test('earlier slices stay separated during a repeated parallel cut', () => {
  const l = buildLesson(
      api,
      foods.find((f) => f.id === 'lotus')!,
      'round',
    ),
    gaps = separations(l)
  const id = l.strokes[0].plus[0]
  for (let i = 1; i < gaps.length; i++) {
    assert.equal(gaps[i].before.get(id), gaps[i - 1].after.get(id))
    assert.ok(gaps[i].after.get(id)! > gaps[i].before.get(id)!)
  }
})
test('each stroke consumes only the previous stock and preserves inherited faces', () => {
  const l = buildLesson(api, foods[0], 'roll')
  let remaining = [0]
  for (const s of l.strokes) {
    assert.deepEqual(s.before, remaining)
    remaining = [...s.plus, ...s.minus].filter(
      (id) => !s.removed.includes(id) && !s.saved.includes(id),
    )
  }
  const [a, b] = l.strokes.slice(2, 4)
  const shared = l.pieces[b.saved[0]].vertices
  let count = 0
  for (let i = 0; i < shared.length; i += 3) {
    const d = a.normal.reduce((n, v, j) => n + v * shared[i + j], 0)
    if (Math.abs(d - a.offset) < 0.00005) count++
  }
  assert.ok(count >= 3)
})
test('the scored cucumber stays connected after both passes', () => {
  const l = buildLesson(
    api,
    foods.find((f) => f.id === 'cucumber')!,
    'accordion',
  )
  for (const s of l.strokes.filter((s) => s.clearance)) {
    const p = l.pieces[s.minus[0]]
    const mesh = new api.Mesh({ numProp: 3, vertProperties: p.vertices, triVerts: p.indices })
    const stock = new api.Manifold(mesh),
      parts = stock.decompose()
    assert.equal(parts.length, 1)
    stock.delete()
    parts.forEach((p) => p.delete())
  }
})
test('manual turn variants produce distinct cuts without editing the standard lesson', () => {
  const volumes = [45, 90, 120, 180].map((turn) => {
    const l = buildLesson(api, foods[0], 'roll', [
      { at: 32, angle: 45, turn: 0 },
      { at: 13, angle: 45, turn },
    ])
    return l.pieces[l.results[1]].volume.toFixed(3)
  })
  assert.equal(new Set(volumes).size, 4)
  assert.throws(() => buildLesson(api, foods[0], 'roll', [{ at: 200, angle: 90, turn: 0 }]))
  assert.equal(buildLesson(api, foods[0], 'roll').strokes[0].label, '切去根蒂')
})

test('trial range follows remaining stock, including accumulated rotation', () => {
  const f = foods[0]
  const first = { angle: 90, turn: 0, at: 18 }
  const l = buildLesson(api, f, 'roll', [first])
  assert.deepEqual(cutRange(l, 90, 90, f.length), { min: -91, max: 17 })
  const second = { angle: 45, turn: 90, at: -18 }
  const next = buildLesson(api, f, 'roll', [first, second])
  const { min, max } = cutRange(next, 45, 0, f.length)
  assert.equal(max, -19)
  assert.ok(min < max)
  assert.throws(
    () => buildLesson(api, f, 'roll', [first, second, { ...second, turn: 0 }]),
    /没有切开余料/,
  )
  assert.ok(
    buildLesson(api, f, 'roll', [first, second, { ...second, turn: 0, at: max }]).strokes.length ===
      3,
  )
})

test('dicing preserves lateral spacing without changing the transverse cut plane', () => {
  const l = buildLesson(
    api,
    foods.find((f) => f.id === 'potato')!,
    'dice',
  )
  const gaps = separations(l)
  const first = l.strokes.findIndex((s) => s.angle === 90)
  assert.ok(first > 0)
  for (let i = first; i < l.strokes.length; i++) {
    assert.ok(gaps[i].lanes.size > 0)
    for (const [parent, p, m] of l.strokes[i].parents) {
      const offset = gaps[i].lanes.get(parent)
      for (const child of [p, m]) assert.equal(gaps[i].lanes.get(child), offset)
      assert.ok(Math.abs((offset || 0) * l.strokes[i].normal[2]) < 1e-8)
    }
  }
})

test('whole gourds yield the same intermediate portions as the shorter starts', () => {
  function load(id: string, cut = 'chunk') {
    return buildLesson(
      api,
      foods.find((f) => f.id === id)!,
      cut,
    )
  }
  function matchVolume(a: number, b: number) {
    assert.ok(Math.abs(a / b - 1) < 1e-6)
  }
  for (const kind of ['winter', 'pumpkin']) {
    const whole = load(kind + 'Whole')
    const half = load(kind + 'Half')
    const slice = load(kind)
    for (const l of [whole, half, slice]) {
      const turn = (l.resultRoll! * Math.PI) / 180
      const heights = l.results.map((id) => {
        const v = l.pieces[id].vertices
        const ys = Array.from(
          { length: v.length / 3 },
          (_, j) => v[3 * j + 1] * Math.cos(turn) - v[3 * j + 2] * Math.sin(turn),
        )
        return Math.max(...ys) - Math.min(...ys)
      })
      // Upright pumpkin chunks rest on the transverse face. All other
      // portions lie on the 28 mm slice face, independent of their origin.
      const expected = kind === 'pumpkin' && l === whole ? 32 : 28
      assert.ok(Math.abs(Math.max(...heights) - expected) < 0.00005)
    }
    const volumeAt = (i: number) => whole.pieces[whole.strokes[i].before[0]].volume
    matchVolume(volumeAt(kind === 'winter' ? 2 : 3), slice.pieces[0].volume)
    matchVolume(volumeAt(kind === 'winter' ? 3 : 1), half.pieces[0].volume)
    if (kind === 'pumpkin') {
      const first = whole.strokes[0]
      assert.ok(first.looseCore && whole.waste.includes(first.looseCore))
      matchVolume(
        volumeAt(1) + whole.pieces[first.looseCore].volume,
        whole.pieces[first.parents[0][2]].volume,
      )
      assert.equal(load('pumpkinWhole', 'half').results.length, 2)
      assert.equal(load('pumpkinWhole', 'quarter').results.length, 4)
    }
    for (const cut of ['chunk', 'thin', 'dice']) {
      for (const l of [load(kind + 'Whole', cut), load(kind + 'Half', cut), load(kind, cut)]) {
        const volume = l.results.reduce((sum, id) => sum + l.pieces[id].volume, 0)
        matchVolume(
          volume,
          whole.results.reduce((sum, id) => sum + whole.pieces[id].volume, 0),
        )
        if (cut === 'dice')
          assert.ok(
            l.results.some((id) =>
              l.pieces[id].box.max.every(
                (v, i) => Math.abs(v - l.pieces[id].box.min[i] - 14) < 0.001,
              ),
            ),
          )
      }
    }
  }
  const rounds = load('winterWhole', 'thickRound')
  assert.equal(rounds.waste.length, 2)
  assert.equal(rounds.results.length, 5)
  for (const id of rounds.results) {
    const { min, max } = rounds.pieces[id].box
    assert.ok(Math.abs(max[2] - min[2] - 28) < 1e-8)
  }
})

test('every named form has unique stock, a distinct entry and its own first cut', () => {
  assert.equal(new Set(foods.map((f) => f.id)).size, foods.length)
  assert.equal(new Set(foods.map((f) => f.name)).size, foods.length)
  const get = (id: string, cut?: string) => {
    const f = foods.find((food) => food.id === id)!
    return buildLesson(api, f, cut ?? f.cuts[0])
  }
  for (const f of foods.filter((f) => f.halfOf)) {
    const half = get(f.id)
    assert.ok(Math.abs(half.pieces[0].box.min[1]) < 0.00005)
    assert.ok(half.strokes.every((s) => !s.removed.length))
    if (f.cuts.includes('wedge')) assert.equal(get(f.id, 'wedge').results.length, 4)
  }
  for (const id of ['pepper', 'bell']) {
    const whole = get(id, 'pepper')
    const saved = whole.pieces[whole.strokes[4].before[0]]
    const panel = get(id + 'Panel')
    assert.ok(Math.abs(saved.volume / panel.pieces[0].volume - 1) < 1e-6)
    assert.equal(panel.waste.length, 0)
    assert.equal(panel.strokes[0].label, whole.strokes[4].label)
  }
  for (const base of ['scallion', 'leek']) {
    const white = get(base + 'White'),
      green = get(base + 'Green'),
      whole = get(base)
    assert.ok(white.strokes.every((s) => s.label.includes('葱白')))
    assert.ok(green.strokes.every((s) => s.label.includes('葱绿')))
    const trimmed = whole.pieces[whole.strokes[1].before[0]].volume
    assert.ok(Math.abs((white.pieces[0].volume + green.pieces[0].volume) / trimmed - 1) < 1e-6)
  }
  for (const id of ['shiitake', 'shiitakeWhole']) {
    const l = get(id, 'quarter')
    assert.equal(l.results.length, 4)
    assert.equal(l.waste.length, id === 'shiitake' ? 0 : 1)
    assert.equal(l.strokes.at(-1)!.angle, 90)
    for (const part of l.results) {
      const d = id === 'shiitake' ? 1 : 2
      assert.ok(l.pieces[part].box.max[d] - l.pieces[part].box.min[d] > 19)
    }
  }
})
