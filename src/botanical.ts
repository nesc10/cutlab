import type { ManifoldToplevel, Vec3 } from 'manifold-3d'
import type { Food } from './produce.ts'

const tau = 2 * Math.PI
function ease(v: number) {
  const t = Math.max(0, Math.min(1, v))
  return t * t * (3 - 2 * t)
}

// Successive sections can turn back along X, e.g. under the mushroom cap.
function sweep(
  api: ManifoldToplevel,
  rows: number,
  sides: number,
  point: (i: number, angle: number) => Vec3,
  loop = false,
  flat = false,
) {
  const vertices: number[] = [],
    triangles: number[] = []
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < sides; j++) {
      vertices.push(...point(i, (tau * j) / sides))
      const a = i * sides + j,
        b = i * sides + ((j + 1) % sides)
      if (loop || i < rows - 1) {
        const d = i === rows - 1 ? -(rows - 1) * sides : sides
        triangles.push(a, b, a + d, b, b + d, a + d)
      }
      if (flat && (i === 0 || i === rows - 1) && j < sides / 2) {
        // Pair the top and bottom edges instead of spanning the concave rib with a fan.
        const offset = (k: number) => i * sides + ((k + (sides * 3) / 4) % sides)
        const tri = (u: number, v: number, w: number) =>
          triangles.push(offset(u), offset(i ? v : w), offset(i ? w : v))
        if (j) tri(j, j + 1, -j)
        if (j + 1 < sides / 2) tri(j + 1, -j - 1, -j)
      } else if (!flat && !loop && j > 0 && j < sides - 1) {
        if (!i) triangles.push(0, b, a)
        if (i === rows - 1) triangles.push(i * sides, a, b)
      }
    }
  }
  return new api.Manifold(
    new api.Mesh({
      numProp: 3,
      vertProperties: new Float32Array(vertices),
      triVerts: new Uint32Array(triangles),
    }),
  )
}

export function kingOyster(api: ManifoldToplevel, f: Food) {
  const profile = [
    [0, 0.53],
    [0.012, 0.59],
    [0.045, 0.68],
    [0.11, 0.75],
    [0.19, 0.79],
    [0.3, 0.81],
    [0.43, 0.77],
    [0.54, 0.71],
    [0.64, 0.61],
    [0.72, 0.52],
    [0.78, 0.47],
    [0.809, 0.469],
    [0.827, 0.51],
    [0.844, 0.62],
    [0.852, 0.74],
    [0.852, 0.86],
    [0.846, 0.95],
    [0.852, 0.99],
    [0.867, 1],
    [0.888, 0.988],
    [0.914, 0.93],
    [0.94, 0.82],
    [0.962, 0.69],
    [0.98, 0.51],
    [0.994, 0.31],
    [1, 0.09],
  ]
  return sweep(api, profile.length, 64, (i, a) => {
    const [t, size] = profile[i]
    const cap = ease((t - 0.78) / 0.07)
    const r =
      f.diameter *
      0.5 *
      size *
      (1 +
        0.026 * Math.sin(3 * a + t * 7) +
        0.012 * Math.cos(5 * a) +
        cap * 0.019 * Math.sin(8 * a))
    const edge =
      cap *
      size *
      ease((1 - t) / 0.035) *
      (1.25 * Math.cos(a * 3) + 0.72 * Math.sin(a * 7) + 1.4 * Math.cos(a))
    return [
      (t - 0.5) * f.length + edge,
      r * Math.cos(a) + 2 * Math.sin(t * 5),
      r * Math.sin(a) + 3.6 * Math.sin(4 * t),
    ]
  })
}

// One closed, continuous leaf. Its central rib thins out into the lamina.
export function flatLeaf(api: ManifoldToplevel, f: Food) {
  const napa = f.id === 'napa',
    spinach = f.id === 'spinach'
  const rows = napa ? 56 : 40
  return sweep(
    api,
    rows + 1,
    64,
    (i, a) => {
      const t = i / rows,
        w = Math.sin(a),
        v = Math.cos(a)
      const blade = ease((t - (spinach ? 0.32 : 0.17)) / (spinach ? 0.28 : 0.38))
      const tip = Math.sqrt(1 - 0.996 * Math.max(0, (t - 0.68) / 0.32) ** 2)
      const base = spinach ? 0.073 : napa ? 0.44 : 0.32
      const width = f.diameter * 0.5 * (base + (1 - base) * blade) * tip
      const edge = blade * Math.abs(w) ** 2
      const ripple = Math.sin(t * 63 + 5 * w) + 0.58 * Math.cos(t * 131 - 3 * w)
      const z = width * w * (1 + edge * ripple * (napa ? 0.066 : 0.032))
      const ribWidth = (spinach ? 1.9 : napa ? 21 : 12) * (1 - 0.93 * t)
      const rib = Math.exp(-1.25 * (z / ribWidth) ** 2)
      const thickness = 0.56 + (spinach ? 1.15 : napa ? 5.4 : 4.7) * (1 - t) ** 1.6 * rib
      const relief = napa ? 1.7 : 0.82
      const lift =
        (3.3 * w * w +
          relief * edge * ripple +
          blade * Math.sin(z * 0.51 - 8 * t) * Math.abs(w) * 0.91) *
        tip
      const y = lift + thickness * (1 + Math.sign(v) * Math.abs(v) ** 0.56)
      return [f.length * (t - 0.5), y, z]
    },
    false,
    true,
  )
}

export function shanghaiBokChoy(api: ManifoldToplevel, f: Food) {
  const leaves = []
  for (let i = 0; i < 7; i++) {
    const inner = i >= 5
    const theta = inner ? (i - 5) * Math.PI + 0.57 : (tau * i) / 5 + 0.21
    const length = f.length * (inner ? 0.79 : 1 - 0.06 * Math.sin(i) ** 2)
    const leaf = sweep(
      api,
      33,
      32,
      (k, a) => {
        const t = k / 32,
          across = Math.sin(a)
        const blade = ease((t - 0.34) / 0.38)
        const tip = Math.sqrt(1 - 0.99 * Math.max(0, (t - 0.7) / 0.3) ** 2)
        const width = (8 + 3 * Math.sin(6 * t) + blade * 14) * tip * (inner ? 0.67 : 1)
        const edge = across * width * (1 + 0.044 * blade * Math.sin(42 * t + 2 * across))
        const center = inner ? 2 + 7 * t : 3 + 16 * ease(t / 0.27) + 9 * blade
        const radius =
          center +
          (1.1 + 4.8 * (1 - blade)) * Math.cos(a) -
          (3 + 3 * blade) * across ** 2 * tip +
          blade * 1.2 * Math.cos(28 * t + across)
        return [
          -f.length / 2 + t * length,
          radius * Math.cos(theta) - edge * Math.sin(theta),
          radius * Math.sin(theta) + edge * Math.cos(theta),
        ]
      },
      false,
      true,
    )
    leaves.push(leaf)
  }
  const bunch = api.Manifold.union(leaves)
  const result = bunch.asOriginal()
  bunch.delete()
  for (const leaf of leaves) leaf.delete()
  return result
}

export function pepperWall(api: ManifoldToplevel, f: Food) {
  const wall = sweep(
    api,
    25,
    40,
    (i, a) => {
      const t = i / 24,
        w = Math.sin(a),
        v = Math.cos(a)
      const width = f.diameter * 0.39 * (f.id === 'pepper' ? 1.06 - 0.19 * t : 1)
      const y = 3 * w * w + (f.id === 'pepper' ? 2.4 : 3.25) * Math.sign(v) * Math.abs(v) ** 0.35
      return [f.length * (t - 0.5), y + 0.5 * Math.sin(t * 8 + w * 5), width * w]
    },
    false,
    true,
  )
  const result = wall.asOriginal()
  wall.delete()
  return result
}

// Contoured leaf bundles with actual gaps, joined through the root.
export function cabbageHead(api: ManifoldToplevel, f: Food) {
  const napa = f.id !== 'cabbage',
    n = 24,
    sides = 48
  function section(t: number, a: number, scale: number): Vec3 {
    const crown = Math.sin(t * Math.PI)
    const width = napa
      ? (0.43 + 0.53 * ease(t / 0.45)) * Math.sqrt(1 - 0.99 * Math.max(0, (t - 0.76) / 0.24) ** 2)
      : Math.sqrt(1 - 0.99 * (2 * t - 1) ** 2)
    const lobes =
      0.043 * Math.cos(7 * a + t * 3) +
      0.026 * Math.cos(4 * a - t * 6) +
      0.016 * Math.sin(15 * a + 27 * t)
    const fold = 0.032 * Math.sin(36 * t + 11 * a + scale * 13) * ease(t * 1.5)
    const r = f.diameter * 0.5 * width * scale * (1 + (lobes + fold) * crown)
    return [(t - 0.5) * f.length, r * Math.cos(a), r * Math.sin(a)]
  }
  let stock = sweep(api, n + 1, sides, (i, a) => section(i / n, a, 1))
  for (const scale of [0.82, 0.63, 0.44, 0.25]) {
    const rows = n - 4
    const gap = sweep(
      api,
      2 * rows,
      sides,
      (i, a) => {
        const inside = i >= rows
        const j = inside ? 2 * rows - i - 1 : i
        return section((j + 3) / n, a, scale - (inside ? 0.042 : 0))
      },
      true,
    )
    const next = stock.subtract(gap)
    stock.delete()
    gap.delete()
    stock = next
  }
  if (f.id === 'napaHalf') {
    // The starting stock is one prepared half, resting on its longitudinal face.
    const half = stock.trimByPlane([0, 1, 0], 0)
    stock.delete()
    stock = half
  }
  const result = stock.asOriginal()
  stock.delete()
  return result
}
