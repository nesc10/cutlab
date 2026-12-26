// Lossless storage for a cut lesson, small enough for mini program packages. Pieces repeat most of
// their parent's triangles, so each distinct vertex and triangle is stored once and pieces refer to
// them. Numbers are split into byte planes, which Brotli compresses much better.
import type { Lesson, Piece } from './engine.ts'

const planes = 3
const start = (json: number) => 16 + json

export function pack(lesson: Lesson): Uint8Array {
  const vertexIds = new Map<string, number>(),
    triangleIds = new Map<string, number>()
  const positions: number[] = [],
    corners: number[] = [],
    refs: number[] = []
  const pieces = lesson.pieces.map(({ vertices, indices, ...meta }) => {
    const bits = new Uint32Array(vertices.buffer, vertices.byteOffset, vertices.length)
    const ids: number[] = []
    for (let i = 0; i < bits.length; i += 3) {
      const key = bits.slice(i, i + 3).join()
      let id = vertexIds.get(key)
      if (id === undefined) {
        vertexIds.set(key, (id = vertexIds.size))
        positions.push(bits[i], bits[i + 1], bits[i + 2])
      }
      ids.push(id)
    }
    if (new Set(ids).size !== ids.length) throw Error('Repeated vertex in a piece')
    for (let i = 0; i < indices.length; i += 3) {
      const triangle = [ids[indices[i]], ids[indices[i + 1]], ids[indices[i + 2]]]
      const key = triangle.join()
      let id = triangleIds.get(key)
      if (id === undefined) {
        triangleIds.set(key, (id = triangleIds.size))
        corners.push(...triangle)
      }
      refs.push(id)
    }
    return { ...meta, v: ids.length, i: indices.length }
  })
  // Non-ASCII text is escaped, because mini programs have no TextDecoder.
  const json = JSON.stringify({ ...lesson, pieces }).replace(
    /[^\0-\x7f]/g,
    (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'),
  )
  const n = positions.length / 3
  const bytes = new Uint8Array(
    start(json.length) + positions.length * 4 + (corners.length + refs.length) * planes,
  )
  new Uint32Array(bytes.buffer, 0, 4).set([json.length, n, corners.length, refs.length])
  let at = 16
  for (const c of json) bytes[at++] = c.charCodeAt(0)
  for (let byte = 0; byte < 4; byte++)
    for (let axis = 0; axis < 3; axis++)
      for (let i = 0; i < n; i++) bytes[at++] = positions[i * 3 + axis] >>> (byte * 8)
  // The next number is usually the previous one plus a small step.
  for (const [list, step] of [
    [corners, 0],
    [refs, 1],
  ] as const) {
    let last = 0
    const coded = list.map((value) => {
      const d = value - last - step
      last = value
      return (d << 1) ^ (d >> 31)
    })
    if (coded.some((v) => v >>> (planes * 8))) throw Error('Lesson too large')
    for (let byte = 0; byte < planes; byte++) for (const v of coded) bytes[at++] = v >>> (byte * 8)
  }
  return bytes
}

export function unpack(buffer: ArrayBuffer): Lesson {
  const bytes = new Uint8Array(buffer)
  const [size, n, cornerCount, refCount] = new Uint32Array(buffer, 0, 4)
  let json = ''
  for (let i = start(0); i < start(size); i += 4096)
    json += String.fromCharCode.apply(
      null,
      bytes.subarray(i, Math.min(i + 4096, start(size))) as unknown as number[],
    )
  const data = JSON.parse(json)
  let at = start(size)
  const positions = new Float32Array(n * 3),
    raw = new Uint8Array(positions.buffer)
  for (let byte = 0; byte < 4; byte++)
    for (let axis = 0; axis < 3; axis++)
      for (let to = axis * 4 + byte, end = n * 12; to < end; to += 12) raw[to] = bytes[at++]
  function numbers(count: number, step: number) {
    const list = new Uint32Array(count)
    const second = at + count,
      third = second + count
    let last = 0
    for (let i = 0; i < count; i++) {
      const v = bytes[at + i] | (bytes[second + i] << 8) | (bytes[third + i] << 16)
      list[i] = last += ((v >>> 1) ^ -(v & 1)) + step
    }
    at = third + count
    return list
  }
  const corners = numbers(cornerCount, 0),
    refs = numbers(refCount, 1)
  if (at !== bytes.length) throw Error('Invalid lesson size')
  // Number each piece's vertices in the order its triangles use them.
  const owner = new Uint32Array(n),
    local = new Uint32Array(n)
  let ref = 0
  const pieces = data.pieces.map(
    (
      { v, i, ...meta }: Omit<Piece, 'vertices' | 'indices'> & { v: number; i: number },
      p: number,
    ) => {
      const vertices = new Float32Array(v * 3),
        indices = new Uint32Array(i)
      let used = 0
      for (let k = 0; k < i;) {
        const corner = refs[ref++] * 3
        for (let j = corner; j < corner + 3; j++) {
          const id = corners[j]
          if (owner[id] !== p + 1) {
            owner[id] = p + 1
            const from = id * 3,
              to = used * 3
            vertices[to] = positions[from]
            vertices[to + 1] = positions[from + 1]
            vertices[to + 2] = positions[from + 2]
            local[id] = used++
          }
          indices[k++] = local[id]
        }
      }
      return { ...meta, vertices, indices }
    },
  )
  return { ...data, pieces }
}
