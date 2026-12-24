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
  dishes: string[]
  cuts: string[]
  structure: string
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
    dishes: ['胡萝卜炖牛腩', '胡萝卜炒肉片', '胡萝卜炒饭'],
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
    dishes: ['土豆炖牛腩', '香煎土豆片', '土豆焖饭'],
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
    dishes: ['莲藕排骨汤', '清炒藕片', '酸辣藕丁'],
    cuts: ['round', 'roll', 'dice', 'moon', 'fan', 'chunk', 'half'],
  },
]

export const deg = Math.PI / 180
export function model(api: ManifoldToplevel, f: Food): Manifold {
  const { Mesh, Manifold: M } = api,
    { length: L, diameter: D, id } = f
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
      if (id === 'carrot') {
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
        radius *=
          0.89 + 0.1 * Math.sin(Math.PI * t) + 0.019 * Math.cos(5 * a + 2 * t)
      } else if (
        [
          'onion',
          'tomato',
          'sweet',
          'garlic',
          'daikon',
          'rice',
          'eggplant',
          'ginger',
        ].includes(id)
      ) {
        const tip = ['garlic', 'rice', 'daikon'].includes(id)
        radius *=
          Math.sin(Math.PI * u) ** (tip ? 0.54 : 0.83) *
          (1 + 0.035 * Math.cos(5 * a + 3 * t))
        if (tip) radius *= 1.24 - 0.77 * t
        if (id === 'sweet') {
          z = Math.sin(6 * t) * 4
          aspect = 0.85
        }
        if (id === 'eggplant') {
          radius *= 1.3 - 0.69 * t
          z = 4 * Math.sin(4 * t)
        }
        if (id === 'garlic') {
          aspect = 0.71
          z = 4 * t * t
        }
        if (id === 'ginger') {
          radius *= 0.92 + 0.12 * Math.cos(17 * t + 2 * a)
          aspect = 0.76
        }
      } else if (['pepper', 'bell'].includes(id)) {
        radius *=
          (0.86 + 0.095 * Math.cos(4 * a) + 0.023 * Math.sin(7 * a)) *
          (0.93 + 0.07 * Math.sin(t * Math.PI)) *
          (id === 'pepper' ? 1.1 - 0.29 * t : 1)
      } else if (id === 'king') {
        radius *=
          0.855 + 0.14 * (1 - t) + 0.22 * Math.exp(-((t - 0.89) ** 2) * 410)
        if (t > 0.9) radius *= Math.sqrt(10 * (1 - t))
      } else {
        radius *=
          0.96 + 0.017 * Math.cos(6 * a + 2 * t) + 0.015 * Math.sin(21 * t)
        if (id === 'lettuce' || id === 'yam') radius *= 1 - 0.22 * t
        if (id === 'zucchini') radius *= 1 - 0.1 * Math.cos(t * 4)
        if (id === 'cucumber') radius *= 1 - 0.14 * Math.cos(t * 6.28)
        if (id === 'bean' || id === 'longbean') {
          radius *= 0.94 + 0.07 * Math.cos(52 * t)
          aspect = 0.82
        }
        z = Math.sin(t * 4.7) * r * 0.17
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
      bore(5.3 + 0.55 * Math.cos(a * 3), [
        0,
        17.5 * Math.cos(a),
        17.5 * Math.sin(a),
      ])
    }
  }
  if (id === 'leek' || id === 'scallion')
    bore(r * (id === 'leek' ? 0.3 : 0.62), [0, 0, 0])
  if (id === 'pepper' || id === 'bell') {
    const inner = food.scale([1.2, 0.79, 0.79])
    const next = food.subtract(inner)
    food.delete()
    inner.delete()
    food = next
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
  dishes: string,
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
    dishes: dishes.split(' '),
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
    '洗净去须，选粗细接近的一段。',
    '萝卜炖羊肉 萝卜片汤 凉拌萝卜丝',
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
    '戴合适的手套去皮，擦干后放稳。',
    '山药炖排骨 清炒山药片 山药丁炒虾仁',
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
    '烤红薯角 香煎红薯片 红薯焖饭',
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
    '搓洗外皮，去两端，带皮切更爽脆。',
    '拍黄瓜 黄瓜炒鸡蛋 凉拌黄瓜丝',
    'bias roll diamond shred moon round stick chunk trim half quarter',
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
    '红烧茄子 香煎茄片 鱼香茄条',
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
    '烤西葫芦 西葫芦炒蛋 三色蔬菜丁',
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
    '洋葱炖牛肉 洋葱炒牛肉 洋葱炒饭',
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
    '番茄炒蛋 番茄沙拉 番茄拌饭',
    'wedge round half quarter',
  ),
  item(
    'pepper',
    '青椒',
    'Green pepper',
    fruit,
    99,
    59,
    '42813b',
    'bbd978',
    '椒壁包围空腔，内侧有残留的纵向筋。',
    '先去蒂去籽，切去突出的白筋。示范从净椒开始。',
    '酿青椒 青椒圈炒蛋 青椒肉丝',
    'pepper rings half quarter',
  ),
  item(
    'bell',
    '彩椒',
    'Bell pepper',
    fruit,
    85,
    70,
    'eb4930',
    'ff9671',
    '较厚的分瓣椒壁围成空腔。',
    '去蒂去籽，修净白筋，先洗净擦干。',
    '烤彩椒 彩椒圈沙拉 彩椒炒鸡丝',
    'rings pepper half quarter',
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
    '莴笋烧肉 莴笋炒肉片 凉拌莴笋丝',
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
    '油焖茭白 茭白肉片 茭白肉丝',
    'roll bias diamond shred stick chunk',
  ),
  item(
    'king',
    '杏鲍菇',
    'King oyster',
    fungus,
    114,
    49,
    'ede0c6',
    'fff8ea',
    '菌柄厚实，顶端菌盖较深。',
    '清理根部，擦净菌柄。',
    '红烧杏鲍菇 香煎杏鲍菇 杏鲍菇炒肉丁',
    'round diamond dice stick bias chunk half',
  ),
  item(
    'leek',
    '大葱',
    'Chinese leek',
    spice,
    138,
    24,
    'd6e4b1',
    'f4f2d6',
    '葱白层叠，中部有管腔。',
    '去根剥掉老叶，洗净葱白。',
    '葱烧豆腐 葱爆羊肉 葱花饼',
    'biasChunk chunk bias rings scallion',
  ),
  item(
    'scallion',
    '小葱',
    'Scallion',
    spice,
    96,
    10,
    '5f9a39',
    'd6e49e',
    '葱叶是细长的空心管。',
    '去根洗净，取葱绿一段。',
    '葱油拌面 葱油鸡 葱花炒蛋',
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
    '掐去两头、撕去老筋，烹调时充分煮熟。',
    '干煸四季豆 斜炒四季豆 四季豆炒饭',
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
    '豆角焖面 豆角炒肉 豆角炒蛋',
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
    '蒜子烧鸡 蒜片炒肉 蒜香炒饭',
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
    '姜母鸭 姜片蒸鱼 姜丝炒肉',
    'thin shred sheet',
  ),
)
