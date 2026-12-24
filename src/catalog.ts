export type Method = {
  name: string
  level: string
  goal: string
  size: string
  error: string
  source: string
  alias?: string
}
const k = 'https://www.kewpie.co.jp/recipes/cut/'
const book = 'https://www.tup.tsinghua.edu.cn/upload/books/yz/035540-01.pdf'
const chinese =
  'https://mooc1.chaoxing.com/mooc-ans/nodedetailcontroller/visitnodedetail?courseId=91288311&knowledgeId=121003146'
const slice = 'https://www.kikkoman.co.jp/homecook/basic/vege_cut/slice.html'
const western =
  'https://www.escoffier.edu/blog/culinary-arts/8-knife-cuts-every-professional-cook-should-know/'
const method = (
  name: string,
  level: number,
  goal: string,
  size: string,
  error: string,
  source: string | number,
  alias?: string,
): Method => ({
  name,
  level: ['入门', '基础', '进阶'][level],
  goal,
  size,
  error,
  source: typeof source === 'string' ? source : k + 'cut' + String(source).padStart(2, '0') + '/',
  alias,
})
export const methods: Record<string, Method> = {
  leaf: method(
    '梗叶分离',
    0,
    '在叶柄与叶片交接处横切，较厚的梗先入锅，叶片后放。',
    '按颜色和厚薄找交界',
    '叶片厚薄不一，分小把理齐后再切。',
    15,
  ),
  floret: method(
    '分朵',
    1,
    '对准花枝的空隙，从茎部纵向分开，尽量保留花蕾。',
    '按自然分叉取小朵',
    '不要直接横切花球。遇到紧密分枝，先从茎侧切开再用手分离。',
    'https://www.kikkoman.co.jp/homecook/tsushin/tips0025/',
    '西兰花分朵',
  ),
  accordion: method(
    '蓑衣刀',
    2,
    '在直黄瓜的一侧斜切，翻面再横切，两侧都保留底部连接。',
    '示例间距 5 mm，底部留 15 mm',
    '两侧放等高筷子帮助限深。翻面前先把刀移开。动画用窄槽显示刀缝，不演示拉伸。',
    'https://www.youtube.com/watch?v=yn4IUOO_h_Q',
    '蓑衣黄瓜',
  ),
  linked: method(
    '连刀片',
    2,
    '每组先切一刀留底，再切一刀到底，形成根部相连的双片。',
    '示例片厚 4 mm，底部留 8 mm',
    '第一刀切穿就会变成散片。先在两侧垫等高筷子练习限深，再单独切断。',
    'https://oss0.changxianggu.com/book/chapter/269_9787040550603.pdf#page=24',
    '夹刀片',
  ),
  roll: method(
    '滚刀块',
    1,
    '每切一刀就滚动食材，切出大小相近、切面各异的块，适合炖煮。',
    '看粗细调整进刀距离',
    '粗端仍按细端的间距下刀，容易切出过大的块。',
    14,
    '乱切り 滚切',
  ),
  round: method(
    '圆片',
    0,
    '垂直于长轴横切，保留完整横截面，让每一片受热接近。',
    '约 7 mm 厚',
    '刀刃偏斜会把圆片切成椭圆。',
    8,
    '轮切',
  ),
  bias: method(
    '斜切片',
    0,
    '让刀刃斜跨长轴，刀身保持竖直，扩大切面，方便快炒。',
    '沿轴进刀 6 mm',
    '斜放刀刃时不要同时歪斜刀身。',
    book,
    '斜片',
  ),
  diamond: method(
    '菱形片',
    2,
    '先斜切取段，再转向切薄片，得到两组对边平行的片，适合配色快炒。',
    '示例片厚 4 mm',
    '只斜切一次会得到椭圆片，需再沿长轴切片。',
    'https://www.xiachufang.com/recipe/101780603/',
    '象眼片',
  ),
  stick: method(
    '切条',
    1,
    '先切等厚的片，再放平改切成长条，粗细均匀更容易同时熟透。',
    '约 9 × 9 mm',
    '一次叠太多片容易滑动，可逐片操作。',
    book,
    '粗条 拍子木切',
  ),
  dice: method(
    '切丁',
    1,
    '先切片、再切条，最后等距横切，让丁块在翻炒时均匀受热。',
    '内侧约 14 mm 见方',
    '边料带弧度，另留做汤，不必强求每颗都是正方体。',
    4,
    '方块 大丁',
  ),
  shred: method(
    '切丝',
    2,
    '取短段，切成薄片后放平，顺长边细切成丝，适合快炒。',
    '约 3 × 3 mm',
    '少量叠齐，错位会使丝条粗细不一。',
    5,
    '细丝 火柴棒切 Julienne 姜丝',
  ),
  half: method(
    '对半切',
    0,
    '沿长轴从中间剖开，获得两个宽阔切面，为后续加工提供支撑。',
    '纵向二等分',
    '圆形食材要先放稳，不要在滑动时下刀。',
    6,
    '纵剖',
  ),
  quarter: method(
    '四等分',
    0,
    '纵切两半，将切面放稳，再沿中心分开，得到四根长瓣。',
    '纵向四等分',
    '找准中心线，防止内外两侧相差过大。',
    7,
  ),
  moon: method(
    '半圆片',
    0,
    '先纵剖为二，翻到平面后横切。半片便于夹取，也便于铺开。',
    '约 6 mm 厚',
    '切面贴板后再切，避免半圆食材晃动。',
    6,
    '半月切',
  ),
  fan: method(
    '扇形片',
    1,
    '先沿长轴分四瓣，再横切为四分之一圆，适合较粗的食材。',
    '约 6 mm 厚',
    '四瓣不要堆得太高，可分批横切。',
    7,
    '四分之一圆片 银杏切',
  ),
  chunk: method(
    '切段',
    0,
    '沿长轴等距横切，缩短纤维并保留整段形状。',
    '约 32 mm 长',
    '快到末端时先平分余料。',
    chinese,
    '直刀段',
  ),
  biasChunk: method(
    '斜刀段',
    0,
    '用平行斜刀切出长段，让两端露出较大切面，适合煨烧。',
    '沿轴进刀 26 mm',
    '不要边切边滚动，保持斜口平行。',
    chinese,
  ),
  wedge: method(
    '楔形块',
    1,
    '由两端连线向外分瓣，让每块都带有中心和外层，适合焖煮。',
    '围绕中心分成八瓣',
    '偏离中心会使外层散开，可将各瓣逐一放稳再切。',
    2,
    '舟形块 滚料切瓣',
  ),
  trim: method(
    '去头尾',
    0,
    '只切去根端和尾端，为后续切片留出平整端面。',
    '每端约 6 mm',
    '按实际可食部分调整，避免整段切除。',
    book,
    '切头去尾 去根',
  ),
  sheet: method(
    '长方片',
    1,
    '先取短段，修成宽条，再沿宽面切成薄片，方便配菜。',
    '长约 46 mm，厚 4 mm',
    '修下的弧形边料另用，保持两侧平行。',
    12,
    '短册切',
  ),
  thin: method(
    '薄片',
    1,
    '沿短轴薄切，让小片更快释放香气或吸收调味。',
    '约 3 mm 厚',
    '余料变小时停止追求薄度，先把手移开。',
    slice,
    '直切片',
  ),
  rings: method(
    '切圈',
    0,
    '横切去芯后的筒状食材，保留外圈和中心空隙。',
    '约 6 mm 宽',
    '先处理好芯和籽，再横向切环。',
    8,
    '葱圈',
  ),
  scallion: method(
    '葱花',
    1,
    '沿葱管横向细切，保持小圈完整，适合最后点缀。',
    '约 3 mm 宽',
    '避免来回碾压葱管。',
    9,
    '小口切',
  ),
  grain: method(
    '顺纹切',
    1,
    '剖开洋葱，沿根部到顶部的方向下刀，保留较长的纤维。',
    '约 5 mm 宽',
    '先找准根端，顺着根尖连线切。',
    slice,
    '洋葱顺纹切',
  ),
  across: method(
    '逆纹切',
    1,
    '把洋葱剖成两半，再垂直于根尖连线横切，缩短纤维。',
    '约 4 mm 厚',
    '确认刀刃横跨纵向纹路。',
    slice,
    '洋葱逆纹切',
  ),
  pepper: method(
    '纵切椒丝',
    1,
    '去蒂去籽后纵向对半，展开椒壁再沿纵向分成细条。',
    '沿横向进刀 5 mm',
    '先去籽和厚筋，弯曲椒壁分小片放稳。',
    1,
    '青椒丝',
  ),
  baton: method(
    '规整粗条',
    2,
    '取短段修方，再纵切成片和条，得到长短一致的粗条。',
    '约 6 × 6 × 50 mm',
    '先修去弧面，边料另用。',
    western,
    'Batonnet',
  ),
  brunoise: method(
    '细丁',
    2,
    '取一块修整后的薄板做示范，先切细条，再横切成小丁。',
    '示例边长 3 mm',
    '逐片练习，条宽要与片厚一致。',
    western,
    'Brunoise 小丁',
  ),
}
export const safety =
  '砧板下垫湿布防滑，食材擦干放稳。扶菜时指尖内扣，拇指收好。先提刀，再移动食材。'
export const safetyLink =
  'https://homegrown.extension.ncsu.edu/2019/08/10/how-to-cut-with-a-chefs-knife/'
export function dishes(f: { id: string; dishes: string[] }, cut: string) {
  if (cut === 'accordion') return ['蓑衣黄瓜', '糖醋蓑衣黄瓜']
  if (cut === 'linked') return ['夹心黄瓜片', '黄瓜冷盘']
  if (f.id === 'cucumber' && cut === 'roll') return ['滚刀黄瓜拌木耳', '蒜香黄瓜块']
  if (f.id === 'ginger' && cut === 'shred') return ['姜丝炒肉', '姜丝蒸鱼']
  if (f.id === 'sweet' && cut === 'stick') return ['烤红薯条']
  if (f.id === 'carrot' && ['stick', 'baton'].includes(cut)) return ['黄油胡萝卜条', '蔬菜条拼盘']
  if (f.id === 'potato' && cut === 'dice') return ['土豆焖饭', '土豆丁炒肉']
  if (f.id === 'lotus' && cut === 'dice') return ['酸辣藕丁', '宫保藕丁']
  if (f.id === 'potato' && cut === 'roll') return ['土豆炖牛腩', '土豆烧鸡', '咖喱土豆', '红烧土豆']
  if (f.id === 'potato' && cut === 'shred') return ['酸辣土豆丝', '青椒土豆丝']
  if (f.id === 'carrot' && cut === 'shred') return ['凉拌胡萝卜丝', '胡萝卜丝炒蛋']
  if (f.id === 'potato' && ['stick', 'baton'].includes(cut)) return ['炸薯条', '干煸土豆条']
  const i = ['roll', 'half', 'quarter', 'chunk', 'biasChunk', 'wedge', 'leaf', 'floret'].includes(
    cut,
  )
    ? 0
    : ['dice', 'stick', 'pepper', 'shred', 'brunoise', 'baton', 'scallion'].includes(cut)
      ? 2
      : 1
  return [f.dishes[i]]
}
