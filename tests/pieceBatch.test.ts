import assert from 'node:assert/strict'
import test from 'node:test'
import { Vector3 } from 'three'
import { pieceBatch } from '../src/pieceBatch.ts'
import type { Piece } from '../src/engine.ts'

const piece: Piece = {
  vertices: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1]),
  indices: new Uint32Array([0, 1, 3, 0, 2, 1, 2, 3, 1, 0, 3, 2]),
  skinStart: 3,
  skinEnd: 6,
  box: { min: [0, 0, 0], max: [1, 1, 1] },
  genus: 0,
  volume: 1 / 6,
}

test('batching preserves coincident faces, separate skin and cut groups and local grain', () => {
  const { geometry, place } = pieceBatch([piece, piece])
  assert.deepEqual(geometry.groups, [
    { start: 0, count: 6, materialIndex: 0 },
    { start: 6, count: 18, materialIndex: 1 },
  ])
  assert.deepEqual(
    Array.from(geometry.index!.array),
    [0, 2, 1, 4, 6, 5, 0, 1, 3, 2, 3, 1, 0, 3, 2, 4, 5, 7, 6, 7, 5, 4, 7, 6],
  )
  const v = geometry.getAttribute('position'),
    n = geometry.getAttribute('normal')
  const origin = new Vector3()
  assert.ok(place(0, 0, origin))
  assert.ok(place(1, Math.PI / 2, new Vector3(12, 2, 4)))
  assert.deepEqual(v.array.slice(0, 12), piece.vertices)
  assert.deepEqual(v.array.slice(12), new Float32Array([12, 2, 4, 13, 2, 4, 12, 2, 5, 12, 1, 4]))
  assert.equal(n.getZ(0), -1)
  assert.equal(n.getY(4), 1)
  assert.ok(!place(0, 0, origin))
  assert.ok(place(1, 0, origin))
  assert.deepEqual(v.array, geometry.getAttribute('stock').array)
  assert.deepEqual(v.array.slice(12), piece.vertices)
})

test('empty views and unskinned cuts need no skin draw', () => {
  assert.deepEqual(pieceBatch([]).geometry.groups, [])
  const { geometry } = pieceBatch([{ ...piece, skinStart: 0, skinEnd: 0 }])
  assert.deepEqual(geometry.groups, [{ start: 0, count: 12, materialIndex: 1 }])
})
