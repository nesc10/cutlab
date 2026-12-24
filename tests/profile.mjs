import Module from 'manifold-3d'
import { brotliCompressSync, constants } from 'node:zlib'
import { buildLesson } from '../src/engine.ts'
import { foods } from '../src/produce.ts'
const api = await Module()
api.setup()
const size = (chunks) =>
  brotliCompressSync(Buffer.concat(chunks), {
    params: { [constants.BROTLI_PARAM_QUALITY]: 5 },
  }).length
const json = (data) => Buffer.from(JSON.stringify(data))
const cases = [
  ['carrot', 'roll'],
  ['potato', 'dice'],
  ['lotus', 'round'],
  ['lotus', 'dice'],
]
for (const [item, cut] of cases) {
  const f = foods.find((food) => food.id === item)
  const start = performance.now()
  const { pieces, ...data } = buildLesson(api, f, cut)
  const ms = Math.round(performance.now() - start)
  const raw = [json(data)],
    compact = [json(data)]
  const ids = new Map(),
    table = []
  for (const { vertices, indices, ...meta } of pieces) {
    const header = json({ ...meta, v: vertices.length, i: indices.length })
    raw.push(header, Buffer.from(vertices.buffer), Buffer.from(indices.buffer))
    const remap = []
    for (let j = 0; j < vertices.length; j += 3) {
      const v = vertices.subarray(j, j + 3)
      const key = Buffer.from(v.buffer, v.byteOffset, 12).toString('hex')
      if (!ids.has(key)) {
        ids.set(key, ids.size)
        table.push(...v)
      }
      remap.push(ids.get(key))
    }
    if (ids.size > 65535) throw Error('Index range exceeded')
    compact.push(
      header,
      Buffer.from(new Uint16Array(remap).buffer),
      Buffer.from(new Uint16Array(indices).buffer),
    )
  }
  compact.push(Buffer.from(new Float32Array(table).buffer))
  console.log({
    item,
    cut,
    ms,
    meshes: pieces.length,
    raw: Buffer.concat(raw).length,
    br: size(raw),
    deduplicated: Buffer.concat(compact).length,
    deduplicatedBr: size(compact),
  })
}
