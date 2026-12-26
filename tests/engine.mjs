// The engine packaged for WeChat must return the same solids as the website's lessons, bit for bit,
// and so must the lesson files in its packages.
// Usage: node --experimental-strip-types tests/engine.mjs [shard] [shards]
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { brotliDecompressSync } from 'node:zlib'
import Module from '../.engine/ready.cjs'
import { buildLesson } from '../src/engine.ts'
import { unpackLesson } from '../src/lessonFile.ts'
import { unpack } from '../src/lessonPack.ts'
import { foods } from '../src/produce.ts'
import { solid } from './solid.ts'

const [shard = 0, shards = 1] = process.argv.slice(2).map(Number)
assert.deepEqual(readFileSync('.engine/ready.cjs'), readFileSync('dist-wechat/engine/ready.js'))
const wasm = brotliDecompressSync(readFileSync('dist-wechat/engine/manifold.wasm.br'))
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
const packed = new Map()
function open(path) {
  if (!packed.has(path)) {
    const raw = brotliDecompressSync(readFileSync(path))
    packed.set(path, unpack(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)))
  }
  return packed.get(path)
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
  const filePath =
    food === foods[0] && cut === food.cuts[0]
      ? 'dist-wechat/opening.br'
      : 'dist-wechat/foods/' + food.id + '/lessons.br'
  const own = open(filePath)(cut),
    name = filePath + ' ' + cut
  assert.deepEqual(plain(own), plain(expected), name)
  // Triangles are stored in another order in the package.
  const ids = new Map()
  expected.pieces.forEach((p, i) => {
    assert.equal(own.pieces[i].vertices.length, p.vertices.length, name)
    assert.ok(solid(own.pieces[i], ids).equals(solid(p, ids)), name)
  })
}
console.log(lessons.length, 'lessons identical, slowest', Math.round(slowest), 'ms')
