import * as T from 'three'
import type { Piece } from './engine.ts'

// One indexed mesh for the visible pieces. Only the index ranges are grouped by material.
// Never weld vertices across pieces: coincident faces must still separate after a cut.
export function pieceBatch(pieces: Piece[]) {
  let size = 0,
    count = 0,
    skinSize = 0
  const offsets = pieces.map((p) => {
    const offset = size
    size += p.vertices.length
    count += p.indices.length
    skinSize += p.skinEnd - p.skinStart
    return offset
  })
  const stock = new Float32Array(size)
  const indices = size / 3 < 65535 ? new Uint16Array(count) : new Uint32Array(count)
  let skin = 0,
    flesh = skinSize
  pieces.forEach(({ vertices, indices: faces, skinStart, skinEnd }, slot) => {
    const offset = offsets[slot]
    stock.set(vertices, offset)
    for (let j = 0; j < faces.length; j++) {
      const target = j >= skinStart && j < skinEnd ? skin++ : flesh++
      indices[target] = offset / 3 + faces[j]
    }
  })

  const geometry = new T.BufferGeometry()
  const local = new T.BufferAttribute(stock, 3)
  geometry.setAttribute('position', local)
  geometry.setAttribute('stock', local)
  // Only skin triangles contribute to the smooth normals. Cut faces use flat shading.
  geometry.setIndex(new T.BufferAttribute(indices.subarray(0, skinSize), 1))
  geometry.computeVertexNormals()
  const original = geometry.getAttribute('normal').array
  geometry.setIndex(new T.BufferAttribute(indices, 1))
  if (skinSize) geometry.addGroup(0, skinSize, 0)
  if (count > skinSize) geometry.addGroup(skinSize, count - skinSize, 1)
  const dynamic = () =>
    new T.BufferAttribute(new Float32Array(size), 3).setUsage(T.DynamicDrawUsage)
  const position = dynamic(),
    normal = dynamic()
  geometry.setAttribute('position', position)
  geometry.setAttribute('normal', normal)
  const rotations: number[] = []
  const positions = pieces.map(() => new T.Vector3())
  function place(slot: number, angle: number, pos: T.Vector3) {
    const rotated = rotations[slot] !== angle
    if (!rotated && positions[slot].equals(pos)) return false
    rotations[slot] = angle
    positions[slot].copy(pos)
    const c = Math.cos(angle),
      s = Math.sin(angle)
    const begin = offsets[slot],
      end = offsets[slot + 1] ?? size
    const v = position.array,
      n = normal.array
    for (let j = begin; j < end; j += 3) {
      v[j] = stock[j] + pos.x
      v[j + 1] = c * stock[j + 1] - s * stock[j + 2] + pos.y
      v[j + 2] = s * stock[j + 1] + c * stock[j + 2] + pos.z
      if (rotated) {
        n[j] = original[j]
        n[j + 1] = c * original[j + 1] - s * original[j + 2]
        n[j + 2] = s * original[j + 1] + c * original[j + 2]
      }
    }
    position.needsUpdate = true
    if (rotated) normal.needsUpdate = true
    return true
  }
  return { geometry, place }
}
