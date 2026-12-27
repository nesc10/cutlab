// Lossless storage for the lessons of one food, small enough for mini program packages. Pieces
// repeat most of their parent's triangles and lessons repeat each other's, so every distinct vertex
// and triangle is stored once per food. Neighbouring triangles follow each other, so most of them
// only name a recent edge and one new vertex. Brotli compresses the resulting numbers well.
import type { Lesson, Piece } from './engine.ts'

type Triangle = { corners: number[]; id: number }
type Meta = Omit<Piece, 'vertices' | 'indices'> & { v: number; i: number }
type Head = Record<string, Omit<Lesson, 'pieces'> & { pieces: Meta[] }>

// How many recent edges and vertices a triangle can refer to. A power of two.
const recent = 32
const zigzag = (d: number) => ((d << 1) ^ (d >> 31)) >>> 0
const unzigzag = (v: number) => (v >>> 1) ^ -(v & 1)
const edge = (from: number, to: number) => from * 2 ** 26 + to

// Orders new triangles so that each one touches an earlier one where possible.
function neighbours(triangles: Triangle[]) {
  const owners = new Map<number, Triangle>()
  for (const t of triangles)
    t.corners.forEach((corner, i) => owners.set(edge(corner, t.corners[(i + 1) % 3]), t))
  const ordered = new Set<Triangle>()
  for (const first of triangles) {
    const stack = [first]
    for (let t = stack.pop(); t; t = stack.pop()) {
      if (ordered.has(t)) continue
      ordered.add(t)
      t.corners.forEach((corner, i) => {
        const next = owners.get(edge(t!.corners[(i + 1) % 3], corner))
        if (next && !ordered.has(next)) stack.push(next)
      })
    }
  }
  return ordered
}

export function pack(lessons: Record<string, Lesson>): Uint8Array {
  const vertexIds = new Map<string, number>(),
    vertexBits: Uint32Array[] = []
  const known = new Map<string, Triangle>(),
    triangles: Triangle[] = []
  const gaps: number[] = [],
    lengths: number[] = []
  function store({ vertices, indices, ...meta }: Piece): Meta {
    const bits = new Uint32Array(vertices.buffer, vertices.byteOffset, vertices.length)
    const ids: number[] = []
    for (let i = 0; i < bits.length; i += 3) {
      const vertex = bits.slice(i, i + 3),
        key = vertex.join()
      let id = vertexIds.get(key)
      if (id === undefined) {
        vertexIds.set(key, (id = vertexIds.size))
        vertexBits.push(vertex)
      }
      ids.push(id)
    }
    if (new Set(ids).size !== ids.length) throw Error('Repeated vertex in a piece')
    // Skin and cut faces stay in their own ranges. Inside a range the order is free.
    const limits = [0, meta.skinStart, meta.skinEnd, indices.length]
    for (let part = 0; part < 3; part++) {
      const used: Triangle[] = [],
        added: Triangle[] = []
      for (let i = limits[part]; i < limits[part + 1]; i += 3) {
        const c = [ids[indices[i]], ids[indices[i + 1]], ids[indices[i + 2]]]
        const low = c.indexOf(Math.min(...c))
        const corners = [c[low], c[(low + 1) % 3], c[(low + 2) % 3]],
          key = corners.join()
        let triangle = known.get(key)
        if (!triangle) {
          known.set(key, (triangle = { corners, id: 0 }))
          added.push(triangle)
        }
        used.push(triangle)
      }
      for (const triangle of neighbours(added)) triangle.id = triangles.push(triangle) - 1
      let last = 0,
        next = -1
      for (const id of used.map((t) => t.id).sort((a, b) => a - b)) {
        if (id === next) lengths[lengths.length - 1]++
        else {
          gaps.push(zigzag(id - last))
          lengths.push(1)
        }
        last = id
        next = id + 1
      }
    }
    return { ...meta, v: ids.length, i: indices.length }
  }
  const head: Head = {}
  for (const [name, { pieces, ...lesson }] of Object.entries(lessons))
    head[name] = { ...lesson, pieces: pieces.map(store) }

  // Vertices are numbered in the order the triangles introduce them.
  const numbers = new Map<number, number>(),
    seen: number[] = [],
    edges: number[] = []
  const joins: number[] = [],
    starts: number[] = [],
    tips: number[] = [],
    far: number[] = []
  let lastFar = 0
  // 0 is a new vertex, up to `recent` a recent one, and anything else is in the list `far`.
  function put(vertex: number, list: number[]) {
    const number = numbers.get(vertex)
    let back = 0
    if (number === undefined) numbers.set(vertex, numbers.size)
    else {
      do back++
      while (back <= recent && seen[seen.length - back] !== vertex)
      if (back > recent) {
        far.push(zigzag(number - lastFar))
        lastFar = number
      }
    }
    list.push(back)
    seen.push(vertex)
  }
  for (const { corners } of triangles) {
    const turns = [0, 1, 2].map((i) => [corners[i], corners[(i + 1) % 3], corners[(i + 2) % 3]])
    let back = 1,
      turn: number[] | undefined
    for (; back <= recent; back++) {
      turn = turns.find(([a, b]) => edges[edges.length - back] === edge(a, b))
      if (turn) break
    }
    const [a, b, c] = turn ?? corners
    joins.push(turn ? back : 0)
    if (!turn) {
      put(a, starts)
      put(b, starts)
      edges.push(edge(b, a))
    }
    put(c, tips)
    edges.push(edge(c, b), edge(a, c))
  }

  // Non-ASCII text is escaped, because mini programs have no TextDecoder.
  const json = JSON.stringify(head).replace(
    /[^\0-\x7f]/g,
    (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'),
  )
  const bytes: number[] = []
  // Every list starts with its length.
  function write(list: number[], width: number) {
    for (let byte = 0; byte < 4; byte++) bytes.push((list.length >>> (byte * 8)) & 255)
    for (let byte = 0; byte < width; byte++)
      for (const value of list) {
        if (width < 4 && value >>> (width * 8)) throw Error('Lesson too large')
        bytes.push((value >>> (byte * 8)) & 255)
      }
  }
  write(
    Array.from(json, (c) => c.charCodeAt(0)),
    1,
  )
  write(joins, 1)
  write(starts, 1)
  write(tips, 1)
  // Most vertex deltas fit in one byte. Keep the exceptions in a separate stream.
  write(
    far.map((v) => Math.min(v, 255)),
    1,
  )
  write(
    far.filter((v) => v >= 255),
    3,
  )
  write(gaps, 3)
  write(lengths, 3)
  for (let axis = 0; axis < 3; axis++) {
    // Many coordinates repeat an earlier one exactly, such as those on a straight cut.
    const latest = new Map<number, number>(),
      repeats: number[] = [],
      steps: number[] = []
    let last = 0
    ;[...numbers.keys()].forEach((id, i) => {
      const value = vertexBits[id][axis],
        same = latest.get(value)
      repeats.push(same === undefined ? 0 : i - same)
      if (same === undefined) steps.push(zigzag((value - last) | 0))
      latest.set(value, i)
      last = value
    })
    write(repeats, 3)
    write(steps, 4)
  }
  return Uint8Array.from(bytes)
}

// FNV-1a over the uncompressed pack. Check the same bytes at build time and on local reads.
export function checksum(bytes: Uint8Array) {
  let hash = 0x811c9dc5
  for (let i = 0; i < bytes.length; i++) hash = Math.imul(hash ^ bytes[i], 0x01000193)
  return hash >>> 0
}

// Returns a function that builds one of the lessons.
export function unpack(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer)
  let at = 0
  function read(width: number) {
    let count = 0
    for (let shift = 0; shift < 32; shift += 8) count |= bytes[at++] << shift
    if (width === 1) return bytes.subarray(at, (at += count))
    const list = new Uint32Array(count)
    for (let shift = 0; shift < width * 8; shift += 8)
      for (let i = 0; i < count; i++) list[i] |= bytes[at++] << shift
    return list
  }
  const text = read(1)
  let json = ''
  for (let i = 0; i < text.length; i += 4096)
    json += String.fromCharCode.apply(null, text.subarray(i, i + 4096) as unknown as number[])
  const head: Head = JSON.parse(json)
  const joins = read(1),
    starts = read(1),
    tips = read(1),
    far = read(1),
    overflow = read(3),
    gaps = read(3),
    lengths = read(3)
  const triangleCount = tips.length
  let positions = new Float32Array()
  for (let axis = 0; axis < 3; axis++) {
    const repeats = read(3),
      steps = read(4)
    if (!axis) positions = new Float32Array(repeats.length * 3)
    const bits = new Uint32Array(positions.buffer)
    for (let i = 0, step = 0, value = 0; i < repeats.length; i++) {
      value = repeats[i]
        ? bits[(i - repeats[i]) * 3 + axis]
        : (value + unzigzag(steps[step++])) >>> 0
      bits[i * 3 + axis] = value
    }
  }
  if (at !== bytes.length) throw Error('Invalid lesson size')

  const corners = new Uint32Array(triangleCount * 3)
  const seen = new Uint32Array(recent),
    from = new Uint32Array(recent),
    to = new Uint32Array(recent)
  let vertices = 0,
    seenCount = 0,
    edgeCount = 0,
    start = 0,
    farCount = 0,
    extra = 0,
    lastFar = 0
  function vertex(code: number) {
    let id
    if (code === 0) id = vertices++
    else if (code <= recent) id = seen[(seenCount - code) & (recent - 1)]
    else {
      const delta = far[farCount++]
      id = lastFar += unzigzag(delta === 255 ? overflow[extra++] : delta)
    }
    seen[seenCount++ & (recent - 1)] = id
    return id
  }
  function remember(a: number, b: number) {
    const slot = edgeCount++ & (recent - 1)
    from[slot] = a
    to[slot] = b
  }
  for (let t = 0; t < triangleCount; t++) {
    let a, b
    if (joins[t]) {
      const slot = (edgeCount - joins[t]) & (recent - 1)
      a = from[slot]
      b = to[slot]
    } else {
      a = vertex(starts[start++])
      b = vertex(starts[start++])
      remember(b, a)
    }
    const c = vertex(tips[t])
    remember(c, b)
    remember(a, c)
    corners[t * 3] = a
    corners[t * 3 + 1] = b
    corners[t * 3 + 2] = c
  }
  // Where the runs of each lesson begin.
  const runs: Record<string, number> = {}
  let run = 0
  for (const name in head) {
    runs[name] = run
    for (let left = head[name].pieces.reduce((sum, p) => sum + p.i / 3, 0); left > 0;)
      left -= lengths[run++]
  }

  const owner = new Uint32Array(positions.length / 3),
    local = new Uint32Array(positions.length / 3)
  let piece = 0
  return (name: string): Lesson => {
    let run = runs[name]
    const pieces = head[name].pieces.map(({ v, i: size, ...meta }) => {
      const vertices = new Float32Array(v * 3),
        indices = new Uint32Array(size)
      // Number the piece's vertices in the order its triangles use them.
      piece++
      let used = 0,
        last = 0
      const parts = [meta.skinStart, meta.skinEnd, size]
      for (let k = 0; k < size; run++) {
        if (parts.includes(k)) last = 0
        const first = last + unzigzag(gaps[run])
        last = first + lengths[run] - 1
        for (let j = first * 3; j <= last * 3 + 2; j++) {
          const id = corners[j]
          if (owner[id] !== piece) {
            owner[id] = piece
            for (let axis = 0; axis < 3; axis++)
              vertices[used * 3 + axis] = positions[id * 3 + axis]
            local[id] = used++
          }
          indices[k++] = local[id]
        }
      }
      return { ...meta, vertices, indices }
    })
    return { ...head[name], pieces }
  }
}
