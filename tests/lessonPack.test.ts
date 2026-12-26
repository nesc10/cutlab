import test from 'node:test'
import assert from 'node:assert/strict'
import { pack, unpack } from '../src/lessonPack.ts'
import type { Lesson, Piece } from '../src/engine.ts'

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

const corners = ({ vertices, indices }: Piece) => {
  const bits = new Uint32Array(vertices.buffer, vertices.byteOffset, vertices.length)
  return [...indices].flatMap((i) => [...bits.slice(i * 3, i * 3 + 3)])
}

test('a packed lesson keeps every triangle bit for bit', () => {
  const result = unpack(pack(lesson).buffer as ArrayBuffer)
  const plain = ({ pieces, ...rest }: Lesson) => [
    rest,
    pieces.map(({ vertices, indices, ...meta }) => meta),
  ]
  assert.deepEqual(plain(result), plain(lesson))
  lesson.pieces.forEach((p, i) => {
    assert.equal(result.pieces[i].vertices.length, p.vertices.length)
    assert.deepEqual(corners(result.pieces[i]), corners(p))
  })
})
