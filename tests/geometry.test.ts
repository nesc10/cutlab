import test from 'node:test'
import assert from 'node:assert/strict'
import Module from 'manifold-3d'
import { lessonSteps, sample, jump } from '../src/timeline.ts'
import { foods, deg } from '../src/produce.ts'
import { buildLesson, type Piece } from '../src/engine.ts'

const api = await Module()
api.setup()
function closed(p: Piece) {
  const edges = new Map<number, number>(),
    v = p.vertices,
    n = v.length / 3
  assert.ok(v.every(Number.isFinite) && p.volume > 0)
  for (let i = 0; i < p.indices.length; i++) {
    const a = p.indices[i],
      b = p.indices[i % 3 === 2 ? i - 2 : i + 1]
    assert.ok(a < n && a !== b)
    const key = Math.min(a, b) * n + Math.max(a, b)
    edges.set(key, (edges.get(key) || 0) + (a > b ? 1 : -1))
  }
  assert.ok([...edges.values()].every((e) => e === 0))
}
for (const food of foods)
  for (const cut of food.cuts)
    test(food.id + ' ' + cut, () => {
      const lesson = buildLesson(api, food, cut)
      const { pieces, strokes, results, waste } = lesson
      const steps = lessonSteps(lesson, food.prep)
      const points = steps.map((s) => s.at)
      for (let i = 1; i < steps.length; i++) {
        assert.equal(jump(points, points[i - 1], 1), points[i])
        assert.equal(jump(points, points[i], -1), points[i - 1])
        const frame = sample(lesson, points[i])
        if (i === steps.length - 1) assert.equal(frame.arrange, 1)
        else assert.equal(frame.stroke.label, steps[i].title)
      }
      if (cut === 'pepper') {
        assert.ok(pieces[0].box.max[1] - pieces[0].box.min[1] < 11)
        assert.ok(strokes.every((s) => s.angle === 0 && s.pitch === 5))
      }
      if (['pepper', 'bell'].includes(food.id) && cut === 'rings') {
        assert.equal(pieces[0].genus, 1)
        for (const id of results) assert.equal(pieces[id].genus, 1)
      }
      assert.ok(strokes.length > 0)
      assert.equal(pieces[0].skinEnd - pieces[0].skinStart, pieces[0].indices.length)
      const sum = [...results, ...waste].reduce((s, i) => s + pieces[i].volume, 0)
      assert.ok(Math.abs(sum / pieces[0].volume - 1) < 1e-6)
      pieces.forEach(closed)
      for (const s of strokes) {
        const [x, y, z] = s.normal,
          angle = s.angle * deg,
          roll = s.roll * deg
        assert.ok(Math.abs(y * Math.cos(roll) - z * Math.sin(roll)) < 1e-8)
        assert.ok(
          Math.abs(
            x * Math.cos(angle) + (z * Math.cos(roll) + y * Math.sin(roll)) * Math.sin(angle),
          ) < 1e-8,
        )
        for (const [old, a, b] of s.parents) {
          assert.ok(Math.abs((pieces[a].volume + pieces[b].volume) / pieces[old].volume - 1) < 1e-5)
          if (s.clearance || s.rootStop) {
            const slot = pieces[a],
              v = slot.vertices
            assert.ok(slot.volume > 0)
            let bottom = Infinity
            for (let j = 0; j < v.length; j += 3) {
              const d = x * v[j] + y * v[j + 1] + z * v[j + 2] - s.offset
              assert.ok(Math.abs(d) < 0.276)
              bottom = Math.min(bottom, v[j + 1] * Math.cos(roll) - v[j + 2] * Math.sin(roll))
            }
            if (s.rootStop) {
              const end = pieces[old].box.min[0] + s.rootStop
              assert.ok(Math.abs(slot.box.min[0] - end) < 0.001)
              // Off-centre slots run out at the tapered leaf edge before the centre tip.
              const rest = pieces[b].vertices
              assert.ok(slot.box.max[0] > 0)
              for (let j = 0; j < rest.length; j += 3)
                if (rest[j] > end + 0.001) assert.ok(Math.abs(rest[j + 2] - s.at) > 0.2749)
              assert.ok(Math.abs(bottom - pieces[old].box.min[1]) < 0.001)
              continue
            }
            const floor = s.roll === 180 ? -pieces[old].box.max[1] : pieces[old].box.min[1]
            assert.ok(Math.abs(bottom - floor - s.clearance!) < 0.001)
            continue
          }
          for (const k of [a, b]) {
            const p = pieces[k],
              v = p.vertices
            const dist = (i: number) =>
              x * v[i * 3] + y * v[i * 3 + 1] + z * v[i * 3 + 2] - s.offset
            const sign = k === a ? 1 : -1
            for (let j = 0; j < v.length / 3; j++) assert.ok(sign * dist(j) > -0.00005)
            let cap = 0
            for (let j = 0; j < p.indices.length; j += 3) {
              const [u, w, h] = p.indices.subarray(j, j + 3)
              if ([u, w, h].some((i) => Math.abs(dist(i)) > 0.00005)) continue
              const [A, B, C] = [0, 1, 2].map((i) => v[w * 3 + i] - v[u * 3 + i])
              const [D, E, F] = [0, 1, 2].map((i) => v[h * 3 + i] - v[u * 3 + i])
              cap -= sign * ((B * F - C * E) * x + (C * D - A * F) * y + (A * E - B * D) * z)
            }
            assert.ok(cap > 0)
          }
        }
      }
      if (cut === 'roll') {
        const volumes = results.map((i) => pieces[i].volume)
        assert.ok(Math.max(...volumes) / Math.min(...volumes) < 1.05)
      }
      if (food.id === 'lotus' && cut === 'round')
        for (const i of results) assert.equal(pieces[i].genus, 9)
      if (cut === 'dice' && food.id === 'potato')
        assert.ok(
          results.some((i) =>
            pieces[i].box.max.every(
              (value, j) => Math.abs(value - pieces[i].box.min[j] - 14) < 0.001,
            ),
          ),
        )
    })
