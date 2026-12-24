import type { Lesson, Piece } from './engine.ts'
// Float32 positions are preserved bit for bit. Each chunk starts on a 4-byte boundary.
type Header = Omit<Lesson, 'pieces'> & {
  pieces: (Omit<Piece, 'vertices' | 'indices'> & { v: number; i: number })[]
}
export function readLesson(buffer: ArrayBuffer): Lesson {
  const size = new DataView(buffer).getUint32(0, true)
  const data: Header = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, size)))
  let pos = 4 + Math.ceil(size / 4) * 4
  const pieces = data.pieces.map(({ v, i, ...meta }) => {
    const vertices = new Float32Array(buffer, pos, v)
    pos += v * 4
    const indices = new Uint32Array(new Uint16Array(buffer, pos, i))
    pos += Math.ceil(i / 2) * 4
    return { ...meta, vertices, indices }
  })
  if (pos !== buffer.byteLength) throw Error('Invalid lesson size')
  return { ...data, pieces }
}

export async function unpackLesson(buffer: ArrayBuffer) {
  const signature = new Uint8Array(buffer, 0, 2)
  if (signature[0] === 31 && signature[1] === 139) {
    const stream = new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'))
    buffer = await new Response(stream).arrayBuffer()
  }
  return readLesson(buffer)
}
