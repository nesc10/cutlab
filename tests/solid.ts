import type { Piece } from '../src/engine.ts'

// One number per triangle, in a fixed order within the skin and cut ranges. Equal lists from the
// same `ids` mean the same triangles, bit for bit, whatever order they are stored in.
export function solid({ vertices, indices, skinStart, skinEnd }: Piece, ids: Map<string, number>) {
  const bits = new Uint32Array(vertices.buffer, vertices.byteOffset, vertices.length)
  const own = Array.from({ length: bits.length / 3 }, (_, i) => {
    const key = bits[i * 3] + ',' + bits[i * 3 + 1] + ',' + bits[i * 3 + 2]
    if (!ids.has(key)) ids.set(key, ids.size)
    return ids.get(key)!
  })
  const size = 2 ** 17
  if (ids.size > size) throw Error('Too many vertices to compare')
  const keys = new Float64Array(indices.length / 3)
  for (let i = 0; i < keys.length; i++) {
    const a = own[indices[i * 3]],
      b = own[indices[i * 3 + 1]],
      c = own[indices[i * 3 + 2]]
    const [x, y, z] = a < b && a < c ? [a, b, c] : b < c ? [b, c, a] : [c, a, b]
    keys[i] = (x * size + y) * size + z
  }
  for (const [from, to] of [
    [0, skinStart],
    [skinStart, skinEnd],
    [skinEnd, indices.length],
  ])
    keys.subarray(from / 3, to / 3).sort()
  return Buffer.from(keys.buffer)
}
