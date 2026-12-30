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
      const base = spinach ? 0.073 : napa ? 0.44 : f.id === 'cabbageLeaf' ? 0.53 : 0.32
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

// The middle 28 mm has the exact contour of the separately sold round.
// The long axis lies across the board, so rolling the disk flat is a rigid X rotation.
export function winterStock(api: ManifoldToplevel, f: Food) {
  const whole = f.id === 'winterWhole'
  const profile = whole
    ? [
        [-106, 4],
        [-105, 14],
        [-102, 31],
        [-95, 48],
        [-84, 62],
        [-70, 71],
        [-53, 76],
        [-31, 77.7],
        [-14, 78],
        [14, 78],
        [39, 77.8],
        [60, 76],
        [78, 70],
        [89, 59],
        [98, 42],
        [103, 26],
        [105, 9],
        [104, 3],
      ]
    : [
        [-14, 78],
        [14, 78],
      ]
  const melon = sweep(api, profile.length, 96, (i, a) => {
    const [z, r] = profile[i]
    return [r * Math.cos(a), r * Math.sin(a), z]
  })
  let stock = whole ? melon : melon.rotate(90, 0, 0)
  if (!whole) melon.delete()
  if (f.id === 'winterHalf') {
    const half = stock.trimByPlane([Math.SQRT1_2, 0, -Math.SQRT1_2], 0)
    stock.delete()
    stock = half
  }
  const result = stock.asOriginal()
  stock.delete()
  return result
}

// Ellipsoidal spoon envelope. The smaller void leaves a layer of seed-bearing pulp.
export function pumpkinCore(api: ManifoldToplevel, empty = false) {
  const ball = api.Manifold.sphere(1, 40)
  const core = empty ? ball.scale([35, 22, 35]) : ball.scale([45, 29, 45])
  ball.delete()
  return core
}
export function pumpkinStock(api: ManifoldToplevel, f: Food) {
  const whole = f.id === 'pumpkinWhole'
  // The hard stem is already removed. The depressed ends and lobes remain.
  const profile = [
    [-46, 3],
    [-48, 10],
    [-53, 18],
    [-56, 29],
    [-55, 39],
    [-51, 48],
    [-44, 57],
    [-34, 65],
    [-22, 70],
    [-9, 73],
    [0, 74],
    [13, 73],
    [25, 70],
    [36, 65],
    [45, 57],
    [52, 45],
    [55, 34],
    [55, 23],
    [52, 12],
    [50, 3],
  ]
  const outer = sweep(api, profile.length, 80, (i, a) => {
    const [x, r] = profile[i]
    const groove = (0.5 - 0.5 * Math.cos(a * 10 + 0.3)) ** 2
    const radius = r * (1.03 - 0.108 * groove + 0.009 * Math.sin(a * 5))
    return [radius * Math.cos(a), -x, radius * Math.sin(a)]
  })
  const core = pumpkinCore(api, whole)
  let stock = outer.subtract(core)
  outer.delete()
  core.delete()
  if (!whole) {
    // The prepared half and single slice both rest on a longitudinal face.
    const turned = stock.rotate(0, 0, 90)
    const resting = turned.rotate(90, 0, 0)
    const half = resting.trimByPlane([0, 1, 0], 0)
    resting.delete()
    turned.delete()
    stock.delete()
    stock = half
    if (f.id === 'pumpkin') {
      for (const side of [-1, 1]) {
        const slice = stock.trimByPlane([0, 0, side], -14)
        stock.delete()
        stock = slice
      }
    }
  }
  const result = stock.asOriginal()
  stock.delete()
  return result
}

export function celeryRib(api: ManifoldToplevel, f: Food) {
  const stock = sweep(
    api,
    23,
    48,
    (i, a) => {
      const t = i / 22,
        x = f.length * (t - 0.5),
        w = Math.sin(a),
        v = Math.cos(a)
      const width = f.diameter * 0.5 * (1.2 - 0.48 * t)
      const rib = 0.34 * Math.cos(w * 19.6 + 0.33 * t)
      return [x, width * (0.61 * w * w + 0.26 * v) + rib, width * w + 1.1 * Math.sin(5 * t)]
    },
    false,
    true,
  )
  const result = stock.asOriginal()
  stock.delete()
  return result
}

// The white sheath branches into three tapering hollow leaves.
export function greenOnion(api: ManifoldToplevel, f: Food) {
  const large = f.id === 'leek'
  const start = -f.length / 2,
    r = f.diameter / 2
  const branch = large ? 24 : -36
  const rows = [
    [15, 0.39],
    [17, 0.74],
    [21, 0.96],
    [28, 1],
    [38, 0.88],
    [46, 0.78],
    [branch - start - 7, 0.81],
    [branch - start + 6, 0.72],
    [branch - start + 12, 0.46],
  ]
  const parts = [
    sweep(api, rows.length, 24, (i, a) => {
      const [x, radius] = rows[i]
      return [
        start + x,
        r * radius * Math.cos(a),
        r * radius * Math.sin(a) + 1.5 * Math.sin(x * 0.064),
      ]
    }),
  ]
  for (let j = 0; j < 7; j++) {
    const theta = (j * tau) / 7
    parts.push(
      sweep(api, 6, 7, (i, a) => {
        const t = i / 5,
          radius = (0.22 + 0.36 * t) * (large ? 1.4 : 1)
        return [
          start + 2.1 * (j % 3) + (18 - 2.1 * (j % 3)) * t,
          (r * 0.22 + 2 * (1 - t)) * Math.cos(theta) + radius * Math.cos(a),
          1 +
            (r * 0.21 + 6 * (1 - t)) * Math.sin(theta) +
            radius * Math.sin(a) +
            0.65 * Math.sin(i * 1.63 + j),
        ]
      }),
    )
  }
  for (let j = -1; j <= 1; j++) {
    const length = -start - branch - (j === 1 ? 24 : j === -1 ? 11 : 0)
    const leaf = sweep(
      api,
      26,
      16,
      (i, a) => {
        const inside = i >= 13,
          t = (inside ? 25 - i : i) / 12
        const reach = t * (0.35 + 0.65 * ease(t / 0.58))
        const radius =
          r *
          (j === 0 ? 0.56 : 0.47) *
          (1 - 0.29 * t - 0.43 * ease((t - 0.83) / 0.17)) *
          (inside ? 0.66 : 1)
        const spread = j * (r * 0.38 + (large ? 31 : 22) * reach)
        const curve = Math.sin(6 * t + j) * t * 3.8
        return [
          branch + length * t,
          radius * Math.cos(a) - r * 0.55 * t + (j === 0 ? 3.6 : -1) * Math.sin(Math.PI * t),
          spread + curve + radius * Math.sin(a),
        ]
      },
      true,
    )
    parts.push(leaf)
  }
  const bunch = api.Manifold.union(parts)
  const result = bunch.asOriginal()
  bunch.delete()
  parts.forEach((p) => p.delete())
  return result
}

// The shoulder folds back around the stem. The blind cavity folds around
// the placenta, leaving the centre attached only at the stem end.
export function wholePepper(api: ManifoldToplevel, f: Food) {
  const green = f.id === 'pepper'
  function surface(rows: number[][], inside: boolean) {
    return sweep(api, rows.length, 56, (i, a) => {
      const [t, width] = rows[i]
      const stem = !inside && i <= 5
      const core = inside && i < 5
      const lobe = (1 + Math.cos(4 * a + 0.18 * t)) / 2
      const dip = (1 - lobe) ** 3
      const ridge = stem ? 0.05 * Math.cos(6 * a) : (core ? 0.04 : 0.15) * (0.42 - dip)
      const taper = green ? 1.07 - 0.235 * t : 1.035 - 0.105 * t
      const radius =
        f.diameter *
        0.5 *
        width *
        taper *
        (1 + ridge + 0.043 * Math.sin(3 * a - 3 * t) + 0.015 * Math.cos(a * 7 + t))
      const bend = stem ? (1 - t / 0.2) ** 2 : 0
      const end =
        !stem && !core
          ? 0.061 * width * dip * (ease((0.32 - t) / 0.16) - ease((t - 0.72) / 0.19))
          : 0
      return [
        (t + end - 0.5) * f.length,
        radius * Math.cos(a) + 18 * bend,
        radius * Math.sin(a) - 8 * bend,
      ]
    })
  }
  const outer = surface(
    [
      [0, 0.094],
      [0.047, 0.12],
      [0.104, 0.136],
      [0.14, 0.158],
      [0.156, 0.23],
      [0.178, 0.36],
      [0.15, 0.45],
      [0.124, 0.56],
      [0.119, 0.67],
      [0.139, 0.785],
      [0.191, 0.891],
      [0.263, 0.94],
      [0.365, 0.952],
      [0.49, 0.942],
      [0.64, 0.946],
      [0.763, 0.939],
      [0.845, 0.921],
      [0.91, 0.86],
      [0.962, 0.764],
      [0.992, 0.62],
      [1, 0.48],
      [0.993, 0.32],
      [0.967, 0.19],
      [0.946, 0.064],
    ],
    false,
  )
  const voidShape = surface(
    [
      [0.466, 0.05],
      [0.452, 0.19],
      [0.397, 0.326],
      [0.327, 0.34],
      [0.26, 0.29],
      [0.231, 0.435],
      [0.209, 0.59],
      [0.23, 0.69],
      [0.265, 0.75],
      [0.359, 0.79],
      [0.49, 0.793],
      [0.647, 0.789],
      [0.778, 0.787],
      [0.86, 0.731],
      [0.904, 0.635],
      [0.929, 0.473],
      [0.916, 0.303],
      [0.883, 0.15],
      [0.88, 0.04],
    ],
    true,
  )
  const stock = outer.subtract(voidShape)
  const result = stock.asOriginal()
  for (const solid of [outer, voidShape, stock]) solid.delete()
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

// Opened, cleaned squid mantle laid flat with its softer inner side facing up.
export function squidSheet(api: ManifoldToplevel, f: Food) {
  const rows = 44,
    sides = 56
  const stock = sweep(
    api,
    rows + 1,
    sides,
    (i, angle) => {
      const a = angle + Math.PI / sides
      const t = i / rows,
        w = Math.sin(a),
        v = Math.cos(a)
      const head = Math.sqrt(1 - 0.96 * Math.max(0, (0.07 - t) / 0.07) ** 2)
      const tail = Math.sqrt(1 - 0.96 * Math.max(0, (t - 0.88) / 0.12) ** 2)
      const halfW = f.diameter * 0.5 * (0.98 - 0.24 * t) * head * tail
      const z = halfW * Math.sign(w) * Math.abs(w) ** 0.52 * (1 + 0.014 * Math.sin(14 * t))
      const thick = (8.4 - 0.8 * t) * (1 - 0.08 * w * w)
      // Keep the underside flat on the board so partial scoring leaves a uniform base.
      const y = -4.2 + thick * ((Math.sign(v) * Math.abs(v) ** 0.36 + 1) * 0.5)
      return [f.length * (t - 0.5), y, z]
    },
    false,
    false,
  )
  const result = stock.asOriginal()
  stock.delete()
  return result
}

// Cleaned hollow squid mantle tube: open collar at -X, closed tapered tip at +X.
export function squidTube(api: ManifoldToplevel, f: Food) {
  const r = f.diameter / 2
  const outerRows = [
    [-0.5, 0.96],
    [-0.44, 1.0],
    [-0.32, 0.97],
    [-0.16, 0.91],
    [0.02, 0.82],
    [0.18, 0.71],
    [0.31, 0.57],
    [0.41, 0.4],
    [0.47, 0.22],
    [0.5, 0.06],
  ]
  const innerRows = [
    [-0.54, 0.72],
    [-0.44, 0.74],
    [-0.32, 0.71],
    [-0.16, 0.65],
    [0.02, 0.56],
    [0.18, 0.45],
    [0.31, 0.31],
    [0.36, 0.12],
    [0.38, 0.02],
  ]
  const surface = (rows: number[][], inside: boolean) =>
    sweep(api, rows.length, 48, (i, a) => {
      const [t, scale] = rows[i]
      const rad = r * scale * (1 + (inside ? 0 : 0.015 * Math.cos(3 * a + t * 5)))
      return [t * f.length, rad * 0.88 * Math.cos(a), rad * Math.sin(a)]
    })
  const outer = surface(outerRows, false)
  const cavity = surface(innerRows, true)
  const stock = outer.subtract(cavity)
  const result = stock.asOriginal()
  for (const solid of [outer, cavity, stock]) solid.delete()
  return result
}

// Peeled plump prawn resting belly-down with an arched, segmented dorsal back along Z = 0.
export function shrimpBody(api: ManifoldToplevel, f: Food) {
  const rows = 44
  const stock = sweep(
    api,
    rows + 1,
    40,
    (i, a) => {
      const u = (i + 0.35) / (rows + 0.7),
        t = (1 - Math.cos(u * Math.PI)) / 2
      const env = Math.sin(Math.PI * u) ** 0.56
      const taper = 1.15 - 0.62 * t
      const seg = 1 + 0.048 * Math.sin(t * 6 * Math.PI) ** 2 * Math.sin(Math.PI * t)
      const w = Math.sin(a),
        v = Math.cos(a)
      const halfZ = f.diameter * 0.5 * env * taper * (0.94 + 0.06 * seg)
      const dorsal = f.diameter * 0.78 * env * taper * seg
      const belly = -10 + 1.4 * Math.sin(Math.PI * t)
      // Rounded arched dorsal side, slightly flattened belly so a dorsal split keeps a steady hinge.
      const profileY = v >= 0 ? Math.abs(v) ** 0.72 : -(Math.abs(v) ** 0.45) * 0.16
      const y = belly + dorsal * (profileY + 0.16)
      const z = halfZ * Math.sign(w) * Math.abs(w) ** 0.82
      return [f.length * (t - 0.5), y, z]
    },
    false,
    false,
  )
  const result = stock.asOriginal()
  stock.delete()
  return result
}
