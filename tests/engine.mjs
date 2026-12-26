// The engine packaged for WeChat must return the same solids as the website's lessons, bit for bit,
// and so must the lesson files in its packages.
// Usage: node --experimental-strip-types tests/engine.mjs [shard] [shards]
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { brotliDecompressSync } from 'node:zlib'
import Module from '../.engine/manifold.js'
import { buildLesson } from '../src/engine.ts'
import { unpackLesson } from '../src/lessonFile.ts'
import { unpack } from '../src/lessonPack.ts'
import { foods } from '../src/produce.ts'

const [shard = 0, shards = 1] = process.argv.slice(2).map(Number)
const wasm = brotliDecompressSync(readFileSync('.engine/manifold.wasm.br'))
const api = await Module({
  instantiateWasm(imports, done) {
    WebAssembly.instantiate(wasm, imports).then(({ instance }) => done(instance))
    return {}
  },
})
api.setup()
const lessons = foods
  .flatMap((f) => f.cuts.map((c) => [f, c]))
  .filter((_, i) => i % shards === shard)
const corners = ({ vertices, indices }) => {
  const list = new Float32Array(indices.length * 3)
  for (let i = 0; i < indices.length; i++)
    for (let axis = 0; axis < 3; axis++) list[i * 3 + axis] = vertices[indices[i] * 3 + axis]
  return Buffer.from(list.buffer)
}
let slowest = 0
for (const [food, cut] of lessons) {
  const start = performance.now()
  const actual = buildLesson(api, food, cut)
  slowest = Math.max(slowest, performance.now() - start)
  const file = readFileSync('public/lessons/' + food.id + '-' + cut + '.bin')
  const expected = await unpackLesson(
    file.buffer.slice(file.byteOffset, file.byteOffset + file.length),
  )
  // The lesson file stores JSON, which drops undefined fields.
  const plain = ({ pieces, ...lesson }) =>
    JSON.parse(JSON.stringify([lesson, pieces.map(({ vertices, indices, ...meta }) => meta)]))
  assert.deepEqual(plain(actual), plain(expected), food.id + ' ' + cut)
  actual.pieces.forEach((p, i) => {
    assert.ok(
      Buffer.from(p.vertices.buffer).equals(
        new Uint8Array(expected.pieces[i].vertices.slice().buffer),
      ),
    )
    assert.deepEqual(p.indices, expected.pieces[i].indices)
  })
  const name = food.id + '-' + cut + '.br'
  const own = 'dist-wechat/foods/' + food.id + '/' + name
  const raw = brotliDecompressSync(readFileSync(existsSync(own) ? own : 'dist-wechat/' + name))
  const packed = unpack(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length))
  assert.deepEqual(plain(packed), plain(expected), name)
  // Vertices are renumbered in the package, so corners are compared in triangle order.
  expected.pieces.forEach((p, i) => assert.ok(corners(packed.pieces[i]).equals(corners(p)), name))
}
console.log(lessons.length, 'lessons identical, slowest', Math.round(slowest), 'ms')
