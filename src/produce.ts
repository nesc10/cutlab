import {
  celeryRib,
  pumpkinStock,
  winterStock,
  greenOnion,
  kingOyster,
  flatLeaf,
  cabbageHead,
  shanghaiBokChoy,
  wholePepper,
  squidSheet,
  squidTube,
  shrimpBody,
} from './botanical.ts'
import type { Manifold, ManifoldToplevel, Vec3 } from 'manifold-3d'

export type Food = {
  id: string
  name: string
  en: string
  category: string
  length: number
  diameter: number
  skin: string
  flesh: string
  prep: string
  cuts: string[]
  structure: string
  aliases?: string
  halfOf?: string
  section?: { base: string; centre: number; length: number }
  meat?: { thickness: number; aliases: string; source: string }
}
export const foods: Food[] = [
  {
    id: 'carrot',
    name: '胡萝卜',
    en: 'Carrot',
    category: '根茎类',
    length: 185,
    diameter: 45,
    skin: '#f16b1d',
    flesh: '#ff963c',
    structure: '细端渐尖，中心有较浅的芯。',
    prep: '刷洗擦干，按需削皮，切去两端。',
    cuts: [
      'roll',
      'round',
      'bias',
      'diamond',
      'shred',
      'dice',
      'stick',
      'trim',
      'moon',
      'fan',
      'sheet',
      'baton',
      'brunoise',
      'chunk',
      'half',
      'quarter',
    ],
  },
  {
    id: 'potato',
    name: '土豆',
    en: 'Potato',
    category: '根茎类',
    length: 100,
    diameter: 64,
    skin: '#c99a60',
    flesh: '#ffe6a2',
    structure: '外形不规则，边缘自然带弧度。',
    prep: '选结实的小土豆，洗净擦干，按需削皮。大个先分半。',
    cuts: [
      'roll',
      'dice',
      'shred',
      'stick',
      'round',
      'wedge',
      'baton',
      'brunoise',
      'sheet',
      'half',
      'quarter',
    ],
  },
  {
    id: 'lotus',
    name: '莲藕',
    en: 'Lotus root',
    category: '根茎类',
    length: 136,
    diameter: 65,
    skin: '#d8b085',
    flesh: '#fff1d1',
    structure: '纵向气孔贯穿藕节，横切能保留孔环。',
    prep: '去节，洗净孔中泥沙，擦干表面。',
    cuts: ['round', 'roll', 'dice', 'moon', 'fan', 'chunk', 'half'],
  },
]

export const deg = Math.PI / 180
export function model(api: ManifoldToplevel, f: Food): Manifold {
  const { Mesh, Manifold: M } = api,
    { length: L, diameter: D, id } = f
  if (f.section) {
    const { base, centre } = f.section
    const whole = model(
      api,
      foods.find((food) => food.id === base)!,
    )
    const translated = whole.translate(-centre, 0, 0)
    const right = translated.trimByPlane([1, 0, 0], -L / 2)
    const middle = right.trimByPlane([-1, 0, 0], -L / 2)
    const stock = middle.asOriginal()
    for (const solid of [whole, translated, right, middle]) solid.delete()
    return stock
  }
  if (id === 'pepperPanel' || id === 'bellPanel') {
    const base = foods.find((item) => item.id === (id === 'pepperPanel' ? 'pepper' : 'bell'))!
    const pepper = wholePepper(api, base)
    const opened = pepper.trimByPlane([1, 0, 0], 9 - L / 2)
    const [wall, core] = opened.decompose().sort((a, b) => b.volume() - a.volume())
    const tube = wall.trimByPlane([-1, 0, 0], -9 - L / 2)
    const half = tube.trimByPlane([0, -Math.SQRT1_2, -Math.SQRT1_2], 0)
    const panel = half.trimByPlane([0, -Math.SQRT1_2, Math.SQRT1_2], 0)
    const centred = panel.translate(-9, 0, 0)
    const stock = centred.asOriginal()
    for (const part of [pepper, opened, wall, core, tube, half, panel, centred]) part.delete()
    return stock
  }
  if (f.halfOf) {
    const whole = model(
      api,
      foods.find((food) => food.id === f.halfOf)!,
    )
    const half = whole.trimByPlane([0, 0, -1], 0)
    const flat = half.rotate(90, 0, 0)
    const stock = flat.asOriginal()
    for (const solid of [whole, half, flat]) solid.delete()
    return stock
  }
  if (id === 'shiitakeWhole') {
    const cap = model(api, { ...f, id: 'shiitake' })
    const stalk = M.cylinder(28, 6.5, 8.5, 32)
    const turned = stalk.rotate(-90, 0, 0)
    const stem = turned.translate(0, -28, 0)
    const connected = cap.add(stem)
    const resting = connected.rotate(90, 0, 0)
    const stock = resting.asOriginal()
    for (const part of [cap, stalk, turned, stem, connected, resting]) part.delete()
    return stock
  }
  if (['king', 'napa', 'bok', 'spinach', 'shanghaiLeaf', 'cabbageLeaf'].includes(id)) {
    const mesh = id === 'king' ? kingOyster(api, f) : flatLeaf(api, f)
    const stock = mesh.asOriginal()
    mesh.delete()
    return stock
  }
  if (['napaHead', 'napaHalf', 'cabbage'].includes(id)) return cabbageHead(api, f)
  if (id === 'pepper' || id === 'bell') return wholePepper(api, f)
  if (id === 'scallion' || id === 'leek') return greenOnion(api, f)
  if (id === 'celery') return celeryRib(api, f)
  if (id.startsWith('pumpkin')) return pumpkinStock(api, f)
  if (id.startsWith('winter')) return winterStock(api, f)
  if (id === 'shanghai' || id === 'bokHead') return shanghaiBokChoy(api, f)
  if (id === 'squid') return squidSheet(api, f)
  if (id === 'squidTube') return squidTube(api, f)
  if (id === 'shrimp') return shrimpBody(api, f)
  if (['broccoli', 'cauliflower'].includes(id)) return floretModel(api)
  const r = D / 2,
    vs: number[] = [],
    tris: number[] = []
  const N = 48,
    rings = 36
  for (let i = 0; i <= rings; i++) {
    const u = i / rings,
      t = (1 - Math.cos(u * Math.PI)) / 2
    const x = (t - 0.5) * L
    for (let j = 0; j < N; j++) {
      const a = (2 * Math.PI * j) / N
      let radius = r,
        y = 0,
        z = 0,
        aspect = 1
      if (f.meat) {
        // Flatten the underside and sweep a rounded cross section along the grain.
        const poultry = id === 'chicken' || id === 'duck'
        const fish = id === 'salmon' || id === 'seabass'
        const bulge = Math.sin(Math.PI * u)
        let profile = 0.8 + 0.2 * bulge
        if (id === 'chicken') profile = (0.38 + 0.62 * bulge) * (1.24 - 0.62 * t)
        if (id === 'duck') profile = (0.48 + 0.52 * bulge) * (1.13 - 0.3 * t)
        if (id === 'lamb') profile = (0.56 + 0.44 * bulge) * (0.8 + 0.39 * t)
        if (id === 'salmon') profile = 1 - 0.21 * t
        if (id === 'seabass') profile = (0.62 + 0.38 * bulge) * (1.06 - 0.34 * t)
        const side = Math.sin(a),
          vertical = Math.cos(a)
        const curve = fish ? 0.46 : id === 'pork' ? 0.92 : 0.69
        const w = Math.sign(side) * Math.abs(side) ** curve
        const v = Math.sign(vertical) * Math.abs(vertical) ** curve
        const height = f.meat.thickness
        const taper = fish
          ? id === 'seabass'
            ? 1 - 0.22 * w - 0.24 * t
            : 1 - 0.28 * w - 0.16 * t
          : 0.18 + 0.82 * profile
        const shift = (poultry ? 0.12 : 0.04) * Math.sin(6.28 * t)
        z = r * (shift + profile * w * (1 + 0.038 * Math.sin(14 * t + a * 3)))
        y = height * ((v + 1) * 0.5 * taper * (1 + 0.035 * Math.cos(16 * t + 4 * a)) - 0.5)
        radius = 0
      } else if (id === 'shiitake') {
        radius *= Math.sin(Math.PI * u) ** 0.84 * (1 + 0.031 * Math.sin(7 * a + 9 * t))
        aspect = Math.cos(a) < 0 ? 0.12 : 0.58
      } else if (id === 'carrot') {
        radius *=
          Math.pow(1 - Math.pow(1 - t, 32), 0.36) *
          Math.pow(1 - t, 0.54) *
          (0.96 +
            0.058 * Math.sin(9 * t) +
            0.017 * Math.sin(4 * a + 7 * t) +
            0.01 * Math.sin(9 * a + t * 5) +
            0.012 * Math.cos(71 * t))
        z = 2.2 * Math.sin(5 * t)
      } else if (id === 'potato') {
        radius *=
          Math.pow(Math.sin(u * Math.PI), 0.83) *
          (1 +
            0.042 * Math.sin(3 * a + 6 * t) +
            0.026 * Math.cos(5 * a - 5 * t) +
            0.03 * Math.sin(a - 11 * t))
        y = 2 * Math.sin(8 * t)
        z = 1.5 * Math.cos(5 * t)
        aspect = 0.89
      } else if (id === 'lotus') {
        radius *= 0.89 + 0.1 * Math.sin(Math.PI * t) + 0.019 * Math.cos(5 * a + 2 * t)
      } else if (
        ['onion', 'tomato', 'sweet', 'garlic', 'daikon', 'rice', 'eggplant', 'ginger'].includes(id)
      ) {
        const tip = ['garlic', 'rice', 'daikon'].includes(id)
        radius *=
          Math.sin(Math.PI * u) ** (tip ? 0.54 : 0.83) * (1 + 0.035 * Math.cos(5 * a + 3 * t))
        if (id === 'daikon')
          radius =
            r *
            (1 - 0.52 * t) *
            (1 - (1 - t) ** 36) ** 0.24 *
            (1 - t ** 10) ** 0.49 *
            (1 + 0.02 * Math.sin(a * 5 + t))
        else if (tip) radius *= 1.24 - 0.77 * t
        if (id === 'onion') radius *= 1.14 - 0.38 * t + 0.035 * Math.cos(9 * a)
        if (id === 'tomato') radius *= 1 + 0.037 * Math.cos(5 * a + 4 * t)
        if (id === 'sweet') {
          z = Math.sin(6 * t) * 4
          aspect = 0.85
        }
        if (id === 'eggplant') {
          radius *= 1.3 - 0.69 * t
          z = 4 * Math.sin(4 * t)
        }
        if (id === 'garlic') {
          aspect = Math.cos(a) < 0 ? 0.22 : 0.92
          radius *= 1 + 0.085 * Math.cos(3 * a)
          z = 4 * t * t
        }
        if (id === 'ginger') {
          const bud = Math.exp(-((t - 0.32) ** 2) / 0.009) * Math.max(0, Math.sin(a)) ** 4
          radius *= 0.94 + 0.105 * Math.cos(18 * t + Math.sin(a) * 1.4) + 0.48 * bud
          aspect = 0.76
        }
      } else {
        radius *= 0.96 + 0.017 * Math.cos(6 * a + 2 * t) + 0.015 * Math.sin(21 * t)
        z = Math.sin(t * 4.7) * r * 0.17
        if (id === 'broccoliStem' || id === 'cauliflowerStem') {
          radius = r * (0.8 + 0.2 * t + 0.044 * Math.cos(5 * a + 1.4 * t) + 0.033 * Math.cos(3 * a))
          z = 0.9 * Math.sin(t * 6)
        }
        if (id === 'lettuce') radius *= (1.08 - 0.34 * t) * (1 + 0.025 * Math.cos(a * 10))
        if (id === 'yam') radius *= (1 - 0.18 * t) * (1 + 0.036 * Math.sin(11 * t + a))
        if (id === 'zucchini')
          radius *=
            (0.82 + 0.19 * t + 0.033 * Math.cos(9 * a)) *
            (1 - 0.28 * (1 - t) ** 23) *
            Math.sqrt(1 - 0.982 * t ** 14)
        if (id === 'cucumber')
          radius *= (1 - 0.1 * Math.cos(t * 6.28)) * (1 - 0.64 * (1 - t) ** 36 - 0.82 * t ** 36)
        if (id === 'bean' || id === 'longbean') {
          const pod = id === 'bean'
          radius *=
            (0.93 + 0.087 * Math.cos((pod ? 38 : 59) * t)) *
            (1 - 0.68 * (1 - t) ** 26 - 0.88 * t ** 23)
          radius *= 1 + 0.064 * Math.cos(4 * a)
          aspect = pod ? 0.61 : 0.84
          z = (pod ? 7 : 10) * Math.sin(3.65 * t + 0.35) + (pod ? 3 : 1.5) * Math.sin(9 * t)
        }
      }
      vs.push(x, y + radius * aspect * Math.cos(a), z + radius * Math.sin(a))
      const b = i * N + j,
        c = i * N + ((j + 1) % N)
      if (i < rings) tris.push(b, c, b + N, c, c + N, b + N)
      if (i === 0 && j > 0 && j < N - 1)
        tris.push(0, j + 1, j, rings * N, rings * N + j, rings * N + j + 1)
    }
  }
  const mesh = new Mesh({
    numProp: 3,
    vertProperties: new Float32Array(vs),
    triVerts: new Uint32Array(tris),
  })
  mesh.merge()
  let food = new M(mesh)
  function bore(rad: number, offset: Vec3) {
    const base = M.cylinder(L + 8, rad, rad, 24, true),
      turned = base.rotate(0, 90, 0),
      hole = turned.translate(offset)
    const next = food.subtract(hole)
    food.delete()
    base.delete()
    turned.delete()
    hole.delete()
    food = next
  }
  if (id === 'lotus') {
    bore(3.8, [0, 0, 0])
    for (let j = 0; j < 8; j++) {
      const a = (j * Math.PI) / 4
      bore(5.3 + 0.55 * Math.cos(a * 3), [0, 17.5 * Math.cos(a), 17.5 * Math.sin(a)])
    }
  }
  const original = food.asOriginal()
  food.delete()
  return original
}
function item(
  id: string,
  name: string,
  en: string,
  category: string,
  length: number,
  diameter: number,
  skin: string,
  flesh: string,
  structure: string,
  prep: string,
  cuts: string,
): Food {
  return {
    id,
    name,
    en,
    category,
    length,
    diameter,
    skin: '#' + skin,
    flesh: '#' + flesh,
    structure,
    prep,
    cuts: cuts.split(' '),
  }
}
const roots = '根茎类',
  fruit = '瓜果类',
  stem = '茎豆类',
  spice = '葱蒜类',
  fungus = '菌菇类'
foods.push(
  item(
    'daikon',
    '白萝卜',
    'Daikon',
    roots,
    152,
    54,
    'eee9d3',
    'fffef0',
    '根部由粗渐细，肉质致密。',
    '洗净去须，去掉叶丛，粗端向左放稳。',
    'moon roll round fan shred sheet diamond chunk half quarter',
  ),
  item(
    'yam',
    '山药',
    'Chinese yam',
    roots,
    140,
    40,
    'b79369',
    'fffbe5',
    '外皮粗糙，切面细白且有黏液。',
    '洗净擦干后放稳。这里保留外皮示范，削皮时可戴合适的手套。',
    'roll bias round chunk moon dice trim',
  ),
  item(
    'sweet',
    '红薯',
    'Sweet potato',
    roots,
    136,
    60,
    'a54c43',
    'ffaa43',
    '长椭圆块根，中间粗，两端细。',
    '刷净泥沙去须，擦干防滑。',
    'wedge dice stick round roll moon half quarter',
  ),
  item(
    'cucumber',
    '黄瓜',
    'Cucumber',
    fruit,
    165,
    36,
    '367334',
    'e2f2b8',
    '深绿表皮包着浅色果肉，中间是三瓣籽区。',
    '搓洗外皮，擦干放稳。取较直的一根，按需修去两端。',
    'bias roll diamond shred moon round stick chunk trim half quarter accordion linked',
  ),
  item(
    'eggplant',
    '茄子',
    'Eggplant',
    fruit,
    145,
    53,
    '663569',
    'f5efcf',
    '外皮有韧性，内瓤较松软。',
    '去蒂洗净，保留紫皮。',
    'roll stick moon bias chunk round half quarter',
  ),
  item(
    'zucchini',
    '西葫芦',
    'Zucchini',
    fruit,
    162,
    54,
    '719745',
    'f1f3c2',
    '瓜肉紧实，中心有较软的籽瓤。',
    '洗净去蒂，选籽嫩的小瓜。',
    'moon fan round bias dice half quarter',
  ),
  item(
    'onion',
    '洋葱',
    'Onion',
    spice,
    78,
    83,
    'a95282',
    'fff2fb',
    '鳞片层层包裹，纹理沿根尖方向延伸。',
    '剥去干皮，修掉根须，辨认根端。',
    'grain across wedge half quarter round',
  ),
  item(
    'tomato',
    '番茄',
    'Tomato',
    fruit,
    69,
    80,
    'e94c34',
    'fa7656',
    '薄皮包住柔软的籽室和果肉。',
    '洗净去蒂，选结实果实，用锋利的刀轻切。',
    'wedge round half quarter',
  ),
  item(
    'pepper',
    '青椒·整个',
    'Green pepper',
    fruit,
    120,
    78,
    '438516',
    'bbd978',
    '青椒的蒂部向内凹，籽芯连在蒂下，四瓣椒壁围成空腔。',
    '取一整个青椒，洗净擦干，椒蒂朝左，找平稳的一面侧放。',
    'rings pepper half quarter pepperDice',
  ),
  item(
    'pepperPanel',
    '青椒·单瓣',
    'Pepper panel',
    fruit,
    66,
    56,
    '438516',
    'bbd978',
    '单瓣青椒呈弧形，内侧较浅，外侧有光泽。',
    '取去蒂、去籽并沿凹槽分好的单瓣，外皮朝下放稳。',
    'pepper pepperDice',
  ),
  item(
    'bell',
    '彩椒·整个',
    'Bell pepper',
    fruit,
    108,
    86,
    'ce291c',
    'ff9671',
    '彩椒肩部宽圆，分瓣椒壁包住中空的果腔，籽集中在蒂下。',
    '取一整个彩椒，洗净擦干，椒蒂朝左，找平稳的一面侧放。',
    'rings pepper half quarter pepperDice',
  ),
  item(
    'bellPanel',
    '彩椒·单瓣',
    'Bell panel',
    fruit,
    60,
    62,
    'ce291c',
    'ff9671',
    '分出的彩椒壁有一定厚度，内侧有浅色筋膜。',
    '取一瓣去籽彩椒，清去突出的白筋，外皮朝下放稳。',
    'pepper pepperDice',
  ),
  item(
    'lettuce',
    '莴笋',
    'Celtuce',
    stem,
    134,
    41,
    '86be63',
    'b7de8b',
    '削去硬皮后，嫩茎略带锥度。',
    '去叶去老皮，切掉粗纤维。',
    'diamond shred roll bias stick dice sheet',
  ),
  item(
    'rice',
    '茭白',
    'Water bamboo',
    stem,
    125,
    41,
    'ece5bb',
    'fff7da',
    '膨大的嫩茎向尖端收细。',
    '剥掉外鞘，削去老根。',
    'roll bias diamond shred stick chunk',
  ),
  item(
    'king',
    '杏鲍菇',
    'King oyster',
    fungus,
    124,
    56,
    'ede0c6',
    'fff8ea',
    '菌柄中部厚、近盖处收窄。浅棕菌盖的下缘有放射状菌褶。',
    '去掉硬根，擦净菌柄。菌盖朝右，选平稳的一面贴板。',
    'kingPlank round half bias chunk dice stick diamond',
  ),
  item(
    'leek',
    '大葱',
    'Chinese leek',
    spice,
    210,
    24,
    'd6e4b1',
    'f4f2d6',
    '较长的葱白由多层叶鞘包裹，葱绿分叉，内部中空。',
    '剥去老叶，冲净叶鞘间的泥沙。取一棵较短的大葱，根须朝左。',
    'biasChunk chunk bias rings scallion',
  ),
  item(
    'scallion',
    '小葱',
    'Scallion',
    spice,
    204,
    14,
    '5f9a39',
    'd6e49e',
    '葱白略鼓、层层包裹，往上渐绿，分出细长的空心葱叶。',
    '取一整株小葱，去老叶，洗净沥干。根须朝左，葱叶向右理顺。',
    'scallion chunk biasChunk',
  ),
  item(
    'bean',
    '四季豆',
    'Green bean',
    stem,
    138,
    12,
    '5e992e',
    'bfda7b',
    '豆荚细长，侧面带有纵棱。',
    '洗净，按需去两头和老筋，烹调时充分煮熟。',
    'chunk biasChunk bias trim',
  ),
  item(
    'longbean',
    '豆角',
    'Yardlong bean',
    stem,
    178,
    10,
    '729747',
    'ccd889',
    '长而略弯，豆粒处间隔鼓起。',
    '去老筋，取一段洗净，烹调时充分煮熟。',
    'chunk biasChunk trim',
  ),
  item(
    'garlic',
    '大蒜',
    'Garlic',
    spice,
    40,
    24,
    'f6ead1',
    'fff7d9',
    '单瓣蒜一侧扁平，尖端较窄。',
    '去干皮和根盘，平面贴板。',
    'thin half',
  ),
  item(
    'ginger',
    '生姜',
    'Ginger',
    roots,
    65,
    35,
    'c79c54',
    'fcdc7b',
    '选一段较直的姜块，长向纤维明显。',
    '掰下平直的一节，刷洗缝隙。',
    'thin shred sheet',
  ),
)
const leafy = '叶菜类'
foods.push(
  item(
    'winter',
    '冬瓜·单片',
    'Melon round',
    fruit,
    156,
    156,
    '427036',
    'f0f5da',
    '冬瓜横切厚片的中央是籽瓤，向外依次是白色瓜肉和绿色硬皮。',
    '取一整片厚约 28 mm 的冬瓜，洗净，切面朝下放稳。先分瓣，每次处理一瓣。',
    'chunk thin dice',
  ),
  item(
    'winterHalf',
    '冬瓜·半片',
    'Half round',
    fruit,
    156,
    156,
    '427036',
    'f0f5da',
    '半圆形厚片保留外皮和中心的籽瓤。',
    '取厚约 28 mm 的半片冬瓜，宽面朝下，沿直边中点再分瓣。',
    'chunk thin dice',
  ),
  item(
    'winterWhole',
    '冬瓜·整个',
    'Winter melon',
    fruit,
    156,
    212,
    '427036',
    'f0f5da',
    '整瓜从中央向两头收窄，绿色瓜皮外有一层浅色蜡粉。',
    '选择能稳定放在板上的小冬瓜，洗净擦干。瓜太大或容易滚动时可直接选单片。',
    'chunk thin dice thickRound',
  ),
  item(
    'pumpkin',
    '南瓜·单片',
    'Squash slice',
    fruit,
    112,
    28,
    '507233',
    'ffb626',
    '去瓤后纵切的南瓜片呈拱形，外圈保留薄绿皮。',
    '取厚约 28 mm 的去瓤南瓜片，大切面朝下。示例保留可食用的薄皮。',
    'chunk thin dice',
  ),
  item(
    'pumpkinHalf',
    '南瓜·半个',
    'Half pumpkin',
    fruit,
    112,
    152,
    '507233',
    'ffb626',
    '半个南瓜已去籽瓤，内侧有凹腔。',
    '将去瓤的半个南瓜切面朝下，放稳后再分片。示例保留可食用的薄皮。',
    'chunk thin dice',
  ),
  item(
    'pumpkinWhole',
    '南瓜·整个',
    'Pumpkin',
    fruit,
    152,
    152,
    '507233',
    'ffb626',
    '小型绿皮南瓜有纵向棱沟，橙黄色瓜肉包住中央的籽瓤。',
    '洗净擦干，先去硬蒂，沿平稳的一面放好。瓜皮过硬时不要强压，可改用已分切的南瓜。',
    'chunk thin dice half quarter',
  ),
  item(
    'bok',
    '小白菜·单叶',
    'Bok choy',
    leafy,
    145,
    70,
    '49823c',
    'd5e8a3',
    '白色叶柄比绿叶厚，中心嫩叶较小。',
    '逐叶掰下洗净，取一叶摊平，叶柄朝左。',
    'leaf chunk',
  ),
  item(
    'bokHead',
    '小白菜·整棵',
    'Bok choy',
    leafy,
    145,
    76,
    '377630',
    'd5e8a3',
    '白色叶柄在根端聚拢，较薄的叶片向外散开。',
    '挑小棵，洗净根部泥沙，根端朝左，保留根盘。',
    'half quarter leaf chunk',
  ),
  item(
    'shanghai',
    '上海青·整棵',
    'Shanghai bok choy',
    leafy,
    124,
    72,
    '347637',
    'c2db8d',
    '绿色叶柄宽厚，接近根部时聚拢。',
    '剥去老叶，洗净根部泥沙，取一小棵，根部朝左。',
    'leaf half chunk quarter',
  ),
  item(
    'shanghaiLeaf',
    '上海青·单叶',
    'Bok choy leaf',
    leafy,
    124,
    54,
    '437d39',
    'c2db8d',
    '单叶的浅绿叶柄向叶尖逐渐变薄。',
    '逐叶掰下冲洗，取一叶，梗端朝左放平。',
    'leaf chunk',
  ),
  item(
    'napa',
    '大白菜·单叶',
    'Napa leaf',
    leafy,
    180,
    90,
    '9bbb4e',
    'f7f5d0',
    '一片叶子的白色菜帮厚实，向叶尖渐薄，薄叶沿两侧展开。',
    '从外向内逐叶掰下，洗净沥干。取一叶摊平，菜帮朝左。',
    'leaf napaPieces chunk',
  ),
  item(
    'napaHalf',
    '大白菜·半颗',
    'Napa half',
    leafy,
    184,
    90,
    'a7c95a',
    'f8f5d7',
    '先纵剖取半颗，保留根心。根端把各层菜叶连在一起，方便横切。',
    '取半颗洗净的白菜，切面朝下，根端朝左。纵切时先让根部保持相连。',
    'rootStrips',
  ),
  item(
    'napaHead',
    '大白菜·整颗',
    'Napa cabbage',
    leafy,
    184,
    90,
    'a7c95a',
    'f8f5d7',
    '多层菜叶包住菜心，叶片在根部相连。保留根部可让各瓣不易散开。',
    '取小棵大白菜，去外层老叶，保留根部。根端朝左放稳，纵分后再逐层清洗。',
    'half quarter',
  ),
  item(
    'cabbage',
    '包菜',
    'Cabbage',
    leafy,
    104,
    108,
    'a4be5a',
    'ecf3c4',
    '叶片沿菜心层层卷合。',
    '选小棵，去外层老叶，根端朝左放稳。',
    'quarter half wedge',
  ),
  item(
    'cabbageLeaf',
    '包菜·单叶',
    'Cabbage leaf',
    leafy,
    132,
    119,
    '99bf61',
    'ebf4c7',
    '宽圆的叶片向外舒展，中心叶脉较厚。',
    '逐叶剥下洗净，取一片较软的内叶，切去硬梗后摊平。',
    'leafShred napaPieces',
  ),
  item(
    'spinach',
    '菠菜',
    'Spinach',
    leafy,
    151,
    50,
    '347530',
    'acc66c',
    '细长叶柄连着柔软的薄叶。',
    '去掉老根，洗净叶隙中的细沙。取一叶放平，叶柄朝左。',
    'leaf chunk',
  ),
  item(
    'celery',
    '芹菜',
    'Celery',
    stem,
    154,
    23,
    '99bf56',
    'd3eaa7',
    '纵向纤维明显，叶柄内侧有凹槽。',
    '去叶洗净，撕掉过粗的老筋。',
    'biasChunk chunk bias',
  ),
  item(
    'broccoli',
    '西兰花·花球',
    'Broccoli',
    stem,
    100,
    87,
    '35713d',
    'bfdf8f',
    '粗茎向上分叉，末端聚集着密集花蕾。',
    '取一枝有四个分叉的花球，将粗茎朝左，先找分叉。',
    'floret',
  ),
  item(
    'broccoliStem',
    '西兰花·嫩茎',
    'Broccoli stem',
    stem,
    78,
    34,
    '9ac36c',
    'd1eab3',
    '削去老皮的粗茎内侧颜色较浅，茎肉紧实。',
    '切下花枝，去掉底部木质部分，削净硬皮，较平的一面朝下。',
    'thin bias stick dice',
  ),
  item(
    'cauliflower',
    '花菜·花球',
    'Cauliflower',
    stem,
    98,
    84,
    'eee2be',
    'fff4d5',
    '浅色花球由密集的小枝组成。',
    '去外叶，露出粗茎，取一组花枝。',
    'floret',
  ),
  item(
    'cauliflowerStem',
    '花菜·嫩茎',
    'Cauliflower stem',
    stem,
    64,
    37,
    'dfe6b7',
    'fff4d5',
    '去掉外层硬皮后，内侧的嫩芯较平滑。',
    '分掉花枝，切去硬根，削净外皮，只取嫩茎放稳。',
    'thin bias stick dice',
  ),
  item(
    'shiitake',
    '香菇·菌盖',
    'Shiitake',
    fungus,
    66,
    60,
    '855338',
    'eadac1',
    '去柄的菌盖上部隆起，下面较平。',
    '擦净菌盖，去硬蒂，菌褶侧朝下放稳。',
    'thin half quarter',
  ),
  item(
    'shiitakeWhole',
    '香菇·整朵',
    'Shiitake',
    fungus,
    66,
    60,
    '855338',
    'eadac1',
    '菌柄连在菌盖中央，连接处有呈放射状的菌褶。',
    '擦净表面，把香菇侧放，露出菌柄和菌盖的交界。',
    'thin half quarter',
  ),
)
const meat = '肉类'
foods.push(
  {
    ...item(
      'chicken',
      '鸡胸肉',
      'Chicken breast',
      meat,
      144,
      70,
      'ecafa1',
      'f6bfb0',
      '一端厚实，另一端收窄，实际纹路会随部位改变。',
      '取去皮去骨鸡胸，薄端朝右。观察纤维方向，按纹路变化分区。',
      'meatStrip meatDice',
    ),
    meat: {
      thickness: 23,
      aliases: '鸡肉 鸡脯肉',
      source: 'https://www.laurafuentes.com/cut-chicken-breasts/',
    },
  },
  {
    ...item(
      'duck',
      '鸭胸肉',
      'Duck breast',
      meat,
      108,
      58,
      '9d3944',
      'bd5459',
      '去皮后可以直接看到深红肌肉上的长纹路。',
      '取去皮去骨鸭胸，修去多余脂肪，宽面朝下放稳。',
      'meatStrip meatSlice',
    ),
    meat: {
      thickness: 22,
      aliases: '鸭肉 鸭脯肉',
      source: 'https://www.gressinghamduck.co.uk/recipes/duck-oyster-sauce-stir-fry/',
    },
  },
  {
    ...item(
      'beef',
      '牛外脊',
      'Beef striploin',
      meat,
      108,
      66,
      'a52e37',
      'c24446',
      '瘦肉中可见浅色脂肪纹。辨认方向时，观察成束的肌纤维。',
      '取修净的牛外脊肉片，找出平行细纹，把纹路摆成左右走向。',
      'meatSlice meatStrip meatDice',
    ),
    meat: {
      thickness: 21,
      aliases: '牛肉 牛外脊肉 西冷 牛排',
      source: 'https://www.beefitswhatsfordinner.com/cuts/slice-and-save/slice-and-save-strip-loin',
    },
  },
  {
    ...item(
      'lamb',
      '羊腿肉',
      'Lamb leg',
      meat,
      108,
      64,
      'b44651',
      'cd5b5b',
      '羊腿包含多组肌肉，彼此的纤维方向可能不同。',
      '取去骨羊腿上纹路一致的一块，修净筋膜，平面朝下。',
      'meatSlice meatStrip meatDice',
    ),
    meat: {
      thickness: 22,
      aliases: '羊肉 羊后腿',
      source: 'https://recipes.co.nz/learn/how-to-stir-fry/',
    },
  },
  {
    ...item(
      'pork',
      '猪里脊',
      'Pork tenderloin',
      meat,
      144,
      47,
      'd67f80',
      'e99896',
      '里脊中段近似圆柱，长轴方向可见连续细纹。',
      '选去筋膜、粗细接近的里脊中段，较平的一面贴板放稳。',
      'medallion meatSlice',
    ),
    meat: {
      thickness: 37,
      aliases: '猪肉 猪小里脊 里脊肉',
      source:
        'https://www.pork.org/recipes/bacon-wrapped-pork-medallions-with-garlic-mustard-butter/',
    },
  },
)
const seafood = '海鲜类'
foods.push(
  {
    ...item(
      'salmon',
      '三文鱼柳',
      'Salmon fillet',
      seafood,
      144,
      69,
      'f17d58',
      'ff9067',
      '鱼柳一侧较薄，白色弧线是肌节之间的分界。',
      '取去皮去骨的三文鱼中段，检查并去除残刺，宽面贴板。',
      'fishPortion fishSlice meatDice',
    ),
    meat: {
      thickness: 22,
      aliases: '鱼肉 鱼片 鲑鱼 鲜鱼 刺身 海鲜',
      source: 'https://www.alaskaseafood.org/wp-content/uploads/Filleting_Salmon-1.pdf',
    },
  },
  {
    ...item(
      'seabass',
      '鲈鱼柳',
      'Sea bass fillet',
      seafood,
      144,
      66,
      'dfe5e4',
      'eff2ef',
      '白肉鱼柳底面带深银色鱼皮，从鱼背向鱼尾渐薄，肉质细腻。',
      '取去骨鲈鱼或黑鱼鱼柳，擦干表面水分，鱼皮朝下、鱼尾朝右放稳。',
      'fishSlice butterflySlice fishPortion',
    ),
    meat: {
      thickness: 20,
      aliases: '黑鱼柳 草鱼柳 鱼片 酸菜鱼 水煮鱼 白肉鱼 海鲜',
      source: 'https://oishya.com/journal/how-to-cut-fish-and-veggies-for-sushi-like-a-pro/',
    },
  },
  {
    ...item(
      'squid',
      '鱿鱼·鱿鱼板',
      'Squid sheet',
      seafood,
      136,
      86,
      'eadfd6',
      'f5eee7',
      '剖开摊平的鱿鱼身呈厚韧肉板，内侧较柔嫩，受热后易向内卷曲。',
      '去内脏、软骨与外膜，洗净擦干，将鱿鱼内侧朝上平铺在砧板上。',
      'crossScore wheatScore',
    ),
    aliases: '鱿鱼花 鱿鱼卷 鲜鱿 墨鱼 海鲜',
  },
  {
    ...item(
      'squidTube',
      '鱿鱼·鱿鱼筒',
      'Squid tube',
      seafood,
      132,
      44,
      'e8d8cf',
      'f6efe8',
      '去内脏的鱿鱼筒中空呈圆锥状，开口端较宽，尾端封闭收尖。',
      '抽出软骨、撕去外膜并洗净擦干，开口端朝左、尾尖朝右放稳。',
      'squidRings',
    ),
    aliases: '鱿鱼圈 鲜鱿 墨鱼 海鲜',
  },
  {
    ...item(
      'shrimp',
      '大虾',
      'Prawn',
      seafood,
      88,
      28,
      'f0c7b4',
      'f8e6dc',
      '去壳虾仁呈弧形分节，背部隆起且藏有虾线，腹部较窄。',
      '去头剥壳，擦干水分，让腹部贴板、弧形虾背朝上并扶稳。',
      'backSplit half',
    ),
    aliases: '鲜虾 虾仁 基围虾 明虾 开背虾 海鲜',
  },
)
// Portion endpoints use the same root, branch and cap landmarks as the complete stock.
for (const base of ['scallion', 'leek', 'king']) {
  const index = foods.findIndex((f) => f.id === base)
  const whole = foods[index]
  function section(
    id: string,
    name: string,
    en: string,
    start: number,
    end: number,
    cuts: string,
    structure: string,
    prep: string,
  ): Food {
    return {
      ...whole,
      id: base + id,
      name: whole.name + '·' + name,
      en,
      length: end - start,
      cuts: cuts.split(' '),
      structure,
      prep,
      section: { base, centre: (start + end) / 2, length: whole.length },
    }
  }
  if (base === 'king') {
    foods.splice(
      index + 1,
      0,
      section(
        'Stem',
        '菌柄',
        'Mushroom stem',
        -62,
        35,
        'round bias stick dice chunk',
        '粗菌柄一端向菌盖收窄，中心肉质紧实。',
        '取已分出菌盖的菌柄，修去硬根后放稳。',
      ),
    )
    whole.name += '·整朵'
  } else {
    const large = base === 'leek'
    const branch = large ? 24 : -36
    foods.splice(
      index + 1,
      0,
      section(
        'White',
        '葱白',
        'White stalk',
        -whole.length / 2 + 18,
        branch,
        large ? 'biasChunk chunk bias scallion' : 'scallion chunk biasChunk',
        '去根的白色叶鞘紧密包合，靠近分叉处渐绿。',
        '取去根的葱白，清理叶鞘间的泥沙，沥干放平。',
      ),
      section(
        'Green',
        '葱绿',
        'Green leaves',
        branch,
        whole.length / 2,
        'scallion chunk rings',
        '分叉的葱叶向尖端逐渐变细，叶管中空。',
        '取从分叉处分出的葱绿，顺着叶管理齐，避免压扁。',
      ),
    )
    whole.name += '·整株'
  }
}

// A prepared half skips the initial longitudinal cut. Keep stable IDs for existing lessons.
for (const [id, unit, cuts] of [
  ['carrot', '根', 'moon fan'],
  ['potato', '个', 'wedge moon'],
  ['lotus', '节', 'moon fan'],
  ['daikon', '根', 'moon fan'],
  ['yam', '根', 'moon'],
  ['sweet', '个', 'wedge moon'],
  ['cucumber', '根', 'moon fan'],
  ['eggplant', '根', 'moon'],
  ['zucchini', '根', 'moon fan'],
  ['onion', '个', 'grain across wedge'],
  ['tomato', '个', 'wedge thin'],
  ['cabbage', '颗', 'wedge'],
]) {
  const index = foods.findIndex((f) => f.id === id)
  const whole = foods[index]
  const half: Food = {
    ...whole,
    id: id + 'Half',
    halfOf: id,
    name: whole.name + '·半' + unit,
    en: 'Half ' + whole.en.toLowerCase(),
    cuts: cuts.split(' '),
    prep: '取已经纵剖的半' + unit + whole.name + '，切面朝下放稳。',
  }
  whole.name += '·整' + unit
  foods.splice(index + 1, 0, half)
}

function floretModel(api: ManifoldToplevel) {
  const M = api.Manifold,
    parts: Manifold[] = []
  function oval(center: Vec3, size: Vec3, angles: Vec3 = [0, 0, 0], quality = 16) {
    const sphere = M.sphere(1, quality),
      scaled = sphere.scale(size),
      turned = scaled.rotate(angles)
    parts.push(turned.translate(center))
    sphere.delete()
    scaled.delete()
    turned.delete()
  }
  oval([-27, 0, 0], [24, 12, 12])
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      oval([-3, a * 10, b * 10], [31, 6.8, 6.8], [0, -b * 24, a * 25])
      oval([26, 20 * a, 20 * b], [20, 17, 17])
      for (let i = 0; i < 12; i++) {
        const theta = (i * Math.PI) / 6
        oval(
          [
            33 + 5 * Math.cos(theta * 5),
            20 * a + 11 * Math.cos(theta),
            20 * b + 11 * Math.sin(theta),
          ],
          [12, 8, 8],
          [0, 0, 0],
          8,
        )
      }
    }
  const combined = M.union(parts),
    solid = combined.asOriginal()
  parts.forEach((p) => p.delete())
  combined.delete()
  return solid
}
