import test from 'node:test'
import assert from 'node:assert/strict'
import { pack, unpack } from '../src/lessonPack.ts'
import type { Lesson, Piece } from '../src/engine.ts'
import { solid } from './solid.ts'

// Two pieces that share a face, with values that only survive bit for bit.
const vertices = [0.1, -0, 1e-30, 1, 2, 3, -4.25, 5, 6, 7, 1 / 3, 9, 100.1, 0, -7]
const piece = (indices: number[], used: number[]): Piece => ({
  vertices: new Float32Array(used.flatMap((i) => vertices.slice(i * 3, i * 3 + 3))),
  indices: new Uint32Array(indices),
  skinStart: 0,
  skinEnd: 3,
  volume: 0.1,
  box: { min: [0, 0, 0], max: [1, 1, 1] },
  genus: 0,
})
const lesson = {
  pieces: [
    piece([0, 1, 2, 0, 2, 3, 3, 2, 1, 0, 3, 1], [0, 1, 2, 3]),
    piece([3, 0, 1, 2, 1, 0], [1, 2, 4, 0]),
  ],
  strokes: [{ label: '切去根蒂', tip: '“细尖”' }],
  results: [1],
  duration: 2.7,
  waste: [],
} as unknown as Lesson

test('packed lessons keep every triangle bit for bit', () => {
  const other = { ...lesson, pieces: [lesson.pieces[1]], duration: 1 }
  const open = unpack(pack({ dice: lesson, slice: other }).buffer as ArrayBuffer)
  const plain = ({ pieces, ...rest }: Lesson) => [
    rest,
    pieces.map(({ vertices, indices, ...meta }) => meta),
  ]
  for (const [name, expected] of [
    ['slice', other],
    ['dice', lesson],
    ['slice', other],
  ] as const) {
    const result = open(name)
    assert.deepEqual(plain(result), plain(expected))
    expected.pieces.forEach((p, i) => {
      const ids = new Map<string, number>()
      assert.equal(result.pieces[i].vertices.length, p.vertices.length)
      assert.deepEqual(solid(result.pieces[i], ids), solid(p, ids))
      assert.equal(ids.size, p.vertices.length / 3)
    })
  }
})

test('distant vertex references survive byte overflow and reuse', () => {
  const seq = Array.from({ length: 300 }, (_, i) => i)
  const mesh = {
    ...piece([], []),
    vertices: new Float32Array(seq.flatMap((i) => [i, i / 3, -i])),
    indices: new Uint32Array([...seq, 0, 239, 7, 212, 38, 9]),
    skinEnd: seq.length,
  }
  const read = unpack(pack({ test: { ...lesson, pieces: [mesh] } }).buffer as ArrayBuffer)
  const ids = new Map<string, number>()
  assert.deepEqual(solid(read('test').pieces[0], ids), solid(mesh, ids))
})
