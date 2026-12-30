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
      const steps = lessonSteps(lesson)
      assert.equal(strokes[0].start, 0)
      assert.equal(steps[0].at, 0)
      assert.equal(steps[0].title, strokes[0].label)
      assert.equal(steps[0].tip, strokes[0].tip)
      assert.ok(steps.every((s) => s.title !== '准备食材'))
      const points = steps.map((s) => s.at)
      for (let i = 1; i < steps.length; i++) {
        assert.equal(jump(points, points[i - 1], 1), points[i])
        assert.equal(jump(points, points[i], -1), points[i - 1])
        const frame = sample(lesson, points[i])
        if (i === steps.length - 1) assert.equal(frame.arrange, 1)
        else assert.equal(frame.stroke.label, steps[i].title)
      }
      if (food.id === 'pepper' || food.id === 'bell') {
        // A sealed cavity is a second, inward-facing surface. No open ends at the start.
        assert.equal(pieces[0].genus, -1)
        assert.equal(pieces[0].box.min[0], -food.length / 2)
        assert.equal(pieces[0].box.max[0], food.length / 2)
        if (cut === 'rings' || cut === 'pepper' || cut === 'pepperDice') {
          const [cap, base] = strokes
          assert.equal(cap.angle, 90)
          assert.ok(cap.at < 0 && base.at > 0)
          assert.equal(base.angle, 90)
          assert.ok(cap.looseCore && waste.includes(cap.looseCore))
          const core = pieces[cap.looseCore]
          assert.ok(core.box.max[0] < 0 && core.box.min[0] === cap.at)
          const wall = pieces[base.before[0]]
          assert.ok(
            Math.abs((core.volume + wall.volume) / pieces[cap.parents[0][1]].volume - 1) < 1e-6,
          )
          assert.equal(pieces[base.minus[0]].genus, 1)
          if (cut === 'rings') {
            assert.ok(strokes.slice(2).every((s) => s.angle === 90 && s.pitch === 6))
            for (const id of results) assert.equal(pieces[id].genus, 1)
          } else {
            assert.deepEqual(
              strokes.slice(2, 4).map((s) => s.roll),
              [45, 135],
            )
            if (cut === 'pepperDice') assert.ok(strokes.slice(4).every((s) => s.pitch === 10))
            else assert.ok(strokes.slice(4).every((s) => s.angle === 0 && s.pitch === 5))
            assert.ok(results.every((id) => pieces[id].box.max[1] < 0))
          }
        } else assert.equal(results.length, cut === 'half' ? 2 : 4)
      }
      if (food.id === 'winter') {
        assert.deepEqual(pieces[0].box, { min: [-78, -14, -78], max: [78, 14, 78] })
        assert.equal(waste.length, 6)
        assert.deepEqual(
          strokes.slice(0, 6).map((s) => s.angle),
          [45, 135, 90, 60, 90, 120],
        )
        for (const id of results) {
          const vs = pieces[id].vertices
          for (let k = 0; k < vs.length; k += 3) {
            const r = Math.hypot(vs[k], vs[k + 2])
            assert.ok(r >= 26.999 && r < 73)
          }
        }
        if (cut === 'thin')
          assert.ok(
            results.every(
              (id) => Math.abs(pieces[id].box.max[0] - pieces[id].box.min[0] - 3) < 0.001,
            ),
          )
      }
      if (food.id === 'leek' || food.id === 'scallion') {
        assert.equal(strokes[0].at, -food.length / 2 + 18)
        assert.equal(waste.length, 1)
        assert.ok(pieces[0].box.max[2] - pieces[0].box.min[2] > 3 * food.diameter)
        if (cut === 'scallion')
          assert.ok(strokes.slice(1).every((s) => s.pitch === 3 && s.angle === 90))
      }
      if (food.id === 'squidTube' && cut === 'squidRings') {
        assert.equal(pieces[0].genus, 0)
        assert.equal(waste.length, 1)
        assert.equal(results.length, 11)
        assert.ok(strokes.slice(1).every((s) => s.angle === 90 && s.pitch === 10))
        for (const id of results) {
          assert.equal(pieces[id].genus, 1)
          assert.ok(Math.abs(pieces[id].box.max[0] - pieces[id].box.min[0] - 10) < 0.001)
        }
      }
      assert.ok(strokes.length > 0)
      assert.equal(pieces[0].skinEnd - pieces[0].skinStart, pieces[0].indices.length)
      const sum = [...results, ...waste].reduce((s, i) => s + pieces[i].volume, 0)
      assert.ok(Math.abs(sum / pieces[0].volume - 1) < 1e-6)
      pieces.forEach(closed)
      for (const s of strokes) {
        const [x, y, z] = s.normal,
          angle = s.angle * deg,
          roll = s.roll * deg,
          tilt = (s.tilt ?? 90) * deg
        assert.ok(Math.abs(Math.hypot(x, y, z) - 1) < 1e-8)
        assert.ok(Math.abs(y * Math.cos(roll) - z * Math.sin(roll) - Math.cos(tilt)) < 1e-8)
        assert.ok(
          Math.abs(
            x * Math.cos(angle) + (z * Math.cos(roll) + y * Math.sin(roll)) * Math.sin(angle),
          ) < 1e-8,
        )
        for (const [parent, ids] of Object.entries(s.fragments ?? {})) {
          assert.ok(
            ids.length > 1 && ids.every((id) => s.plus.includes(id) || s.minus.includes(id)),
          )
          const volume = ids.reduce((sum, id) => sum + pieces[id].volume, 0)
          assert.ok(Math.abs(volume / pieces[+parent].volume - 1) < 1e-6)
        }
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
