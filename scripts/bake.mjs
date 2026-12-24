import Module from 'manifold-3d'
import { mkdirSync, writeFileSync } from 'node:fs'
import { buildLesson } from '../src/engine.ts'
import { foods } from '../src/produce.ts'
import { gzipSync } from 'node:zlib'
import { unpackLesson } from '../src/lessonFile.ts'
import assert from 'node:assert/strict'
const api = await Module()
api.setup()
mkdirSync('public/lessons', { recursive: true })
let count = 0,
  bytes = 0
for (const f of foods)
  for (const cut of f.cuts) {
    const l = buildLesson(api, f, cut)
    const chunks = []
    const pieces = l.pieces.map(({ vertices, indices, ...meta }) => {
      if (vertices.length / 3 > 65535) throw Error('Mesh exceeds index limit')
      chunks.push(Buffer.from(vertices.buffer), Buffer.from(new Uint16Array(indices).buffer))
      if (indices.length % 2) chunks.push(Buffer.alloc(2))
      return { ...meta, v: vertices.length, i: indices.length }
    })
    const header = Buffer.from(JSON.stringify({ ...l, pieces }))
    const prefix = Buffer.alloc(4 + Math.ceil(header.length / 4) * 4)
    prefix.writeUInt32LE(header.length)
    header.copy(prefix, 4)
    const file = gzipSync(Buffer.concat([prefix, ...chunks]), { level: 6 })
    const decoded = await unpackLesson(
      file.buffer.slice(file.byteOffset, file.byteOffset + file.length),
    )
    decoded.pieces.forEach((p, i) => {
      assert.deepEqual(p.indices, l.pieces[i].indices)
      assert.deepEqual(p.vertices, l.pieces[i].vertices)
    })
    writeFileSync('public/lessons/' + f.id + '-' + cut + '.bin', file)
    count++
    bytes += file.length
  }
console.log('Verified', count, 'lessons,', bytes, 'bytes')
