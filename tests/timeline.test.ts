import test from 'node:test'
import assert from 'node:assert/strict'
import Module from 'manifold-3d'
import { buildLesson } from '../src/engine.ts'
import { foods } from '../src/produce.ts'
import { methods } from '../src/catalog.ts'
import { sample, stops, jump, lessonSteps, separations } from '../src/timeline.ts'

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
      assert.equal(new URL(methods[c].source).protocol, 'https:')
    }
  }
  assert.deepEqual([...keys].sort(), Object.keys(methods).sort())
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
  const steps = lessonSteps(l, foods[0].prep)
  assert.deepEqual(
    steps.map((s) => s.title),
    ['准备食材', '切去根蒂', '修去细尖', '斜切第一块', '滚动后再斜切', '分匀最后两块', '查看成品'],
  )
  for (const step of steps.slice(1, -1)) assert.equal(sample(l, step.at).stroke.label, step.title)
  assert.equal(steps.at(-1)!.at, l.duration)
  assert.equal(sample(l, steps.at(-1)!.at).arrange, 1)
})

test('prepared meat portions use the advertised spacing and keep every cut', () => {
  const width: Record<string, number> = {
    meatSlice: 6,
    meatStrip: 12,
    meatDice: 18,
    medallion: 24,
    fishPortion: 36,
  }
  const proteins = foods.filter((food) => food.meat)
  assert.equal(proteins.length, 6)
  for (const f of proteins) {
    assert.equal(new URL(f.meat!.source).protocol, 'https:')
    for (const cut of f.cuts) {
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

test('earlier slices stay separated during a repeated parallel cut', () => {
  const l = buildLesson(api, foods[2], 'round'),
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
  const l = buildLesson(api, foods[6], 'accordion')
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

test('dicing preserves lateral spacing without changing the transverse cut plane', () => {
  const l = buildLesson(api, foods[1], 'dice')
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
