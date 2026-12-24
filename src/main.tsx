import { useState, useEffect, useMemo, useRef, type ReactNode, type CSSProperties } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Bookmark,
  History,
  ChefHat,
  FlaskConical,
  CircleHelp,
  Search,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  Check,
  SlidersHorizontal,
  Maximize,
  Minimize,
  Box,
  RotateCcw,
  Plus,
  Minus,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Repeat2,
  StepBack,
  StepForward,
  Eye,
  Mouse,
  Lightbulb,
  X,
  ArrowUpRight,
  TriangleAlert,
  ListOrdered,
  Undo2,
  Redo2,
  Move3d,
  Clapperboard,
  BookOpenCheck,
  Scale3d,
  ArrowRight,
  ChartNoAxesColumnIncreasing,
  Link2,
} from 'lucide-react'
import { foods, type Food } from './produce.ts'
import { methods, safety, safetyLink, safetyVideo, meatSafety, meatSafetyLink } from './catalog.ts'
import { cameras, guides as defaults, type CameraName, type Inspect } from './settings.ts'
import { sample } from './timeline.ts'
import { cutRange, type Manual } from './engine.ts'
import { useLesson } from './useLesson.ts'
import { formatRoute, parseRoute, routeModes as modes, type RouteMode as Mode } from './url.ts'
import './style.css'

function Icon({
  title,
  action,
  children,
  selected = false,
  disabled = false,
}: {
  title: string
  action: () => void
  children: ReactNode
  selected?: boolean
  disabled?: boolean
}) {
  return (
    <button
      className={'icon ' + (selected ? 'selected' : '')}
      title={title}
      aria-label={title}
      onClick={action}
      disabled={disabled}
    >
      {children}
    </button>
  )
}
function read(key: string): string[] {
  try {
    return JSON.parse(localStorage.getItem('cutlab-' + key) || '[]')
  } catch {
    return []
  }
}
function write(key: string, data: string[]) {
  try {
    localStorage.setItem('cutlab-' + key, JSON.stringify(data))
  } catch {}
}
function clock(t: number) {
  return [
    String(Math.floor(t / 60)).padStart(2, '0'),
    String(Math.floor(t % 60)).padStart(2, '0'),
  ].join(':')
}
function Thumb({ food }: { food: Food }) {
  return <img src={import.meta.env.BASE_URL + 'produce/' + food.id + '.webp'} alt="" />
}
const foodKeywords = (f: Food) =>
  [
    f.name,
    f.name.split('·').reverse().join(''),
    f.name.replace('·', ''),
    f.en,
    f.meat?.aliases,
    f.category,
  ]
    .join(' ')
    .toLowerCase()
const categories = ['全部食材', ...new Set(foods.map((f) => f.category))]
const ingredientName = (f: Food) => f.name.split('·')[0]
const ingredients = Array.from(new Set(foods.map(ingredientName)), (name) => {
  const forms = foods.filter((f) => ingredientName(f) === name)
  const cover = forms.find((f) => f.name.includes('·整')) ?? forms[0]
  return { name, forms, cover }
})
const keyFor = (f: Food, c: string) => f.id + '-' + c
const lessons = foods.flatMap((f) => f.cuts.map((c) => ({ f, c, key: keyFor(f, c) })))
const speeds = [0.25, 0.5, 1, 1.5, 2]
function App() {
  const initial = useMemo(() => parseRoute(window.location.search, foods), [])
  const [food, choose] = useState(initial.food),
    [cut, method] = useState(initial.cut)
  const [mode, changeMode] = useState<Mode>(initial.mode),
    [lab, setLab] = useState(initial.lab)
  const [copied, setCopied] = useState(false)
  const copyTimer = useRef<number | undefined>(undefined)
  const [popup, open] = useState(''),
    [dialog, show] = useState(''),
    [immersive, expand] = useState(false)
  const [query, search] = useState(''),
    [keyword, lookup] = useState(''),
    [category, filter] = useState(categories[0])
  const [completed, complete] = useState(() => read('completed'))
  const [bookmarks, save] = useState(() => read('saved')),
    [recent, record] = useState(() => read('history'))
  const [guides, setGuides] = useState(defaults),
    [camera, setCamera] = useState<CameraName>('等轴视角')
  const [inspect, inspectAs] = useState<Inspect>('live'),
    [piece, pick] = useState(0),
    [more, details] = useState(false)
  const [tab, page] = useState('刀法步骤')
  const [history, setHistory] = useState<Manual[]>([]),
    [cursor, seekHistory] = useState(0)
  const [manual, setManual] = useState<Manual>({
    angle: 45,
    turn: initial.lab ? 0 : 90,
    at: initialPosition(initial.food),
  })
  function initialPosition(f: Food) {
    return Math.round(f.length * 0.26)
  }
  const [request, submit] = useState<{ cuts: Manual[]; accept?: () => void }>({ cuts: [] })
  const player = useLesson(
    food,
    cut,
    lab ? request : undefined,
    mode === modes[1] && !lab,
    inspect,
    piece,
    guides,
    lab ? manual : undefined,
  )
  const { lesson: l, view, time, play, playing, seek, toggle, move, busy } = player
  const total = l?.duration ?? 0,
    frame = l && sample(l, time),
    key = keyFor(food, cut)
  const current = methods[cut],
    saved = bookmarks.includes(key)
  const { steps } = player
  const active = steps.findLastIndex((s) => time >= s.at)
  const panel = useRef<HTMLDialogElement>(null)
  const sidebar = useRef<HTMLElement>(null)
  useEffect(() => {
    if (dialog) {
      panel.current?.showModal()
      if (dialog === '食材库')
        panel.current?.querySelector('.food.chosen')?.scrollIntoView({ block: 'center' })
      play(false)
      open('')
    } else panel.current?.close()
  }, [dialog])
  useEffect(() => {
    sidebar.current?.querySelector('.food.chosen')?.scrollIntoView({ block: 'nearest' })
  }, [food])
  useEffect(() => {
    const query = formatRoute(food, cut, lab, foods[0])
    if (window.location.search !== query) {
      window.history.replaceState(null, '', window.location.pathname + query + window.location.hash)
    }
  }, [food, cut, lab])
  useEffect(() => () => window.clearTimeout(copyTimer.current), [])
  function copyLink() {
    const href = window.location.href
    const finish = () => {
      setCopied(true)
      window.clearTimeout(copyTimer.current)
      copyTimer.current = window.setTimeout(() => setCopied(false), 1600)
    }
    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(href)
        .then(finish)
        .catch(() => {})
    }
  }
  useEffect(() => {
    if (l && !lab) {
      const items = [key, ...read('history').filter((e) => e !== key)].slice(0, 20)
      record(items)
      write('history', items)
    }
  }, [l, lab])
  useEffect(() => {
    if (!lab && l && time >= l.duration && !completed.includes(key)) {
      const done = [key, ...completed]
      complete(done)
      write('completed', done)
    }
  }, [time, total, lab, l, key])
  function mark() {
    const next = saved ? bookmarks.filter((k) => k !== key) : [key, ...bookmarks]
    save(next)
    write('saved', next)
  }
  function revealIngredient(f: Food) {
    if (list.some(({ matches }) => matches.includes(f))) return
    search('')
    filter(categories[0])
  }
  function browse(name: string) {
    if (name === '食材库') revealIngredient(food)
    lookup('')
    show(name)
  }
  function resetLab(f: Food) {
    submit({ cuts: [] })
    setHistory([])
    seekHistory(0)
    setManual({ angle: 45, turn: 0, at: initialPosition(f) })
  }
  function select(f: Food, c = f.cuts[0], keepLab = false) {
    revealIngredient(f)
    choose(f)
    method(c)
    play(false)
    seek(0)
    pick(0)
    inspectAs('live')
    page('刀法步骤')
    show('')
    open('')
    details(false)
    if (!keepLab) setLab(false)
    resetLab(f)
  }
  function selectStock(f: Food) {
    if (f === food) {
      show('')
      return
    }
    const keepCut = ingredientName(f) === ingredientName(food) && f.cuts.includes(cut)
    select(f, keepCut ? cut : f.cuts[0], lab)
  }
  function switchMode(m: Mode) {
    changeMode(m)
    play(false)
    inspectAs('live')
    open('')
    if (m === modes[1]) page('刀法步骤')
    if (m === modes[0]) {
      if (time >= total) seek(0)
      play(true)
    }
  }
  function jump(t: number) {
    play(false)
    inspectAs('live')
    seek(t)
  }
  function turnCamera(name: CameraName) {
    view.current?.view(name)
    setCamera(name)
    open('')
  }
  function observe(type: Inspect) {
    play(false)
    inspectAs(inspect === type ? 'live' : type)
    pick(0)
    open('')
  }
  function menu(s: string) {
    open(s === popup ? '' : s)
  }
  function playback() {
    if (inspect !== 'live') inspectAs('live')
    toggle()
  }
  function adjust(next: Manual) {
    jump(total)
    player.clearError()
    setManual(next)
  }
  function apply(next: Manual[], count: number) {
    jump(total)
    submit({
      cuts: next.slice(0, count),
      accept: () => {
        setHistory(next)
        seekHistory(count)
        const last = next[count - 1]
        setManual(
          count < cursor
            ? next[count]
            : {
                ...last,
                turn: 90,
                at: Math.max(
                  Math.ceil(-food.length / 2) + 1,
                  last.at - Math.round(food.length / 7),
                ),
              },
        )
      },
    })
  }
  const range = useMemo(
    () => (lab && l ? cutRange(l, manual.angle, manual.turn, food.length) : null),
    [lab, l, manual.angle, manual.turn, food.length],
  )
  const missed = range && (manual.at < range.min || manual.at > range.max)
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (dialog || /INPUT|SELECT/.test((e.target as HTMLElement)?.tagName)) return
      if (e.code === 'Space' && (e.target as HTMLElement)?.tagName === 'BUTTON') return
      if (e.code === 'Space') {
        e.preventDefault()
        playback()
      }
      if (e.key === 'ArrowLeft') move(-1, e.shiftKey)
      if (e.key === 'ArrowRight') move(1, e.shiftKey)
      if (e.key === 'Escape') {
        expand(false)
        open('')
      }
      if (e.key === 'Home') jump(0)
    }
    window.addEventListener('keydown', keys)
    return () => window.removeEventListener('keydown', keys)
  })
  const list = useMemo(() => {
    const term = query.trim().toLowerCase()
    return ingredients
      .filter(({ cover }) => category === categories[0] || cover.category === category)
      .map(({ name, cover, forms }) => ({
        name,
        cover,
        matches: forms.filter((f) => foodKeywords(f).includes(term)),
      }))
      .filter(({ matches }) => matches.length)
  }, [category, query])
  const controls = (
    <>
      <header className="section-title">
        <h2>食材库</h2>
        <span className="count">{list.length} 种食材</span>
      </header>
      <label className="search">
        <Search />
        <input placeholder="搜索食材" value={query} onChange={(e) => search(e.target.value)} />
        {query && (
          <button aria-label="清除搜索" onClick={() => search('')}>
            <X />
          </button>
        )}
      </label>
      <label className="choose">
        <select aria-label="食材分类" value={category} onChange={(e) => filter(e.target.value)}>
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <ChevronDown />
      </label>
      <div className="foods">
        {list.map(({ name, cover, matches }) => {
          const current = matches.includes(food)
          return (
            <button
              key={name}
              className={'food ' + (current ? 'chosen' : '')}
              aria-current={current}
              onClick={() => selectStock(current ? food : matches[0])}
            >
              <Thumb food={cover} />
              <span>
                {name}
                <small>{cover.en}</small>
              </span>
              {current && (
                <i>
                  <Check />
                </i>
              )}
            </button>
          )
        })}
        {!list.length && <p className="empty">没有匹配的食材</p>}
      </div>
    </>
  )
  const item = l?.pieces[l.results[piece % l.results.length]]
  const preview = lab && inspect === 'live' && time === total && !playing
  const angle = preview ? manual.angle : frame?.stroke?.angle
  const turn = preview ? manual.turn : (frame?.stroke?.roll ?? 0) - (frame?.prior?.roll ?? 0)
  const at = preview ? manual.at : frame?.stroke?.at
  const pitch = lab
    ? (history[cursor - 1]?.at ?? food.length / 2) - manual.at
    : frame?.stroke?.pitch
  const metrics = (
    <div className="metrics">
      {[
        ['刀刃夹角', angle + '°'],
        ['刀身与板面', '90°'],
        ['滚动角度', turn + '°'],
        [
          angle === 0 ? '横向进刀' : '轴向进刀',
          pitch === undefined ? '按落点' : Math.abs(pitch).toFixed(1) + ' mm',
        ],
      ].map(([label, value]) => (
        <div key={label}>
          <small>{label}</small>
          <strong>{value}</strong>
        </div>
      ))}
    </div>
  )
  const info = (
    <div className="notes">
      <h4>{food.name}的结构</h4>
      <p>
        {food.structure}
        {food.prep}
      </p>
      <h4>示例尺寸</h4>
      <p>{current.size}。可按食材粗细调整。</p>
      {cut === 'rootStrips' && (
        <p>
          用 0.55 mm 窄槽标出纵向刀口。最后一刀离根端 25
          mm，横切后按纵向刀口分块展示，根端和刀缝体积另计。
        </p>
      )}
      {cut === 'floret' && (
        <p>模型选用花球之间已有空隙的四枝小朵，只在茎部连合。实际分枝位置各不相同。</p>
      )}
      {['accordion', 'linked'].includes(cut) && (
        <p>为看清限深刀口，模型用 0.55 mm 宽的窄槽示意刀缝，并单列这部分体积。实际操作不用挖槽。</p>
      )}
      {[
        'dice',
        'stick',
        'shred',
        'wedge',
        'baton',
        'brunoise',
        'half',
        'moon',
        'fan',
        'quarter',
        'floret',
      ].includes(cut) && (
        <p>
          为了看清切面的关系，动画把分开的各片保持在原位一起转向。实际请分批取下，平面贴板放稳再切。
        </p>
      )}
      {food.meat && food.id !== 'salmon' && (
        <p>
          板上的双向箭头标出示例肉块的肌纤维走向。切换到俯视图，比较刀刃与箭头是平行还是垂直。实际操作要逐块确认纹路。
        </p>
      )}
      {cut === 'meatDice' && <p>动画并排展示各条的切面，实际操作请取少量肉条平放，分批横切。</p>}
      <h4>常见误区</h4>
      <p>{current.error}</p>
      {cut === 'roll' && (
        <>
          <h4>怎样判断下一刀</h4>
          <p>
            本课刀刃与长轴成 45°，刀身与砧板成 90°。每刀后示范滚动 90°，也有每次滚动 30° 至 45°
            的做法。实际以切面和目标块大小为准。细端留长、粗端收短，最后将余料平分。
          </p>
        </>
      )}
      {cut === 'roll' && (
        <a
          href="https://www.bilibili.com/video/BV15gZzYXE4N/?t=180"
          target="_blank"
          rel="noreferrer"
        >
          小角度滚动示范 <ArrowUpRight />
        </a>
      )}
      {cut === 'roll' && food.id === 'potato' && (
        <p>
          这次用小土豆直接滚切。大土豆先纵分，切面朝下摆稳，再按份处理。炖煮时小块更早软烂，大小接近更容易一起煮透。
        </p>
      )}
      {current.alias && (
        <>
          <h4>相关叫法</h4>
          <p>{current.alias}。各地规格可能不同。</p>
        </>
      )}
      <h4>
        <TriangleAlert /> 安全提示
      </h4>
      <p>{safety}</p>
      {food.meat && <p>{meatSafety}</p>}
      <a href={food.meat?.source ?? current.source} target="_blank" rel="noreferrer">
        {food.meat ? '部位参考' : '刀法参考'} <ArrowUpRight />
      </a>
      {current.video && (
        <a href={current.video} target="_blank" rel="noreferrer">
          中文视频参考 <ArrowUpRight />
        </a>
      )}
      {food.meat && (
        <a href={meatSafetyLink} target="_blank" rel="noreferrer">
          生熟分开 <ArrowUpRight />
        </a>
      )}
      <a href={safetyVideo} target="_blank" rel="noreferrer">
        握刀安全视频 <ArrowUpRight />
      </a>
      <a href={safetyLink} target="_blank" rel="noreferrer">
        安全参考 <ArrowUpRight />
      </a>
    </div>
  )
  const pieceControls = inspect === 'single' && item && l && (
    <div className="pieces">
      <Icon title="上一块" action={() => pick((piece + l.results.length - 1) % l.results.length)}>
        <ChevronLeft />
      </Icon>
      <span>
        第 {piece + 1} / {l.results.length} 块{' '}
        <small>
          外接尺寸 · {item.box.max.map((v, j) => (v - item.box.min[j]).toFixed(1)).join(' × ')} mm
        </small>
      </span>
      <Icon title="下一块" action={() => pick((piece + 1) % l.results.length)}>
        <ChevronRight />
      </Icon>
    </div>
  )
  const inspectControls = (
    <div className="inspect">
      <button className={inspect === 'single' ? 'on' : ''} onClick={() => observe('single')}>
        <Box />
        单块观察
      </button>
      <button className={inspect === 'compare' ? 'on' : ''} onClick={() => observe('compare')}>
        <Scale3d />
        前后对比
      </button>
    </div>
  )
  const experiment = (
    <div className="lab">
      <h2>自由实验</h2>
      <p>调整绿色切割面，在当前余料上试切。实验记录只在本次练习中保留。</p>
      {(['angle', 'turn', 'at'] as const).map((k, i) => (
        <label key={k}>
          {['刀刃与长轴夹角', '食材滚动角度', '落刀位置（中心为零）'][i]}
          <b>
            {manual[k]}
            {k === 'at' ? ' mm' : '°'}
          </b>
          <input
            type="range"
            disabled={busy}
            min={[30, 0, Math.ceil(-food.length / 2) + 1][i]}
            max={[90, 180, Math.floor(food.length / 2) - 1][i]}
            step={i === 2 ? 1 : 5}
            value={manual[k]}
            onChange={(e) => {
              adjust({ ...manual, [k]: +e.target.value })
            }}
          />
        </label>
      ))}
      <div className="quick">
        {[45, 90, 120, 180].map((n) => (
          <button
            disabled={busy}
            className={manual.turn === n ? 'on' : ''}
            key={n}
            onClick={() => {
              adjust({ ...manual, turn: n })
            }}
          >
            {n}°
          </button>
        ))}
      </div>
      {manual.angle === 90 && (
        <label>
          片厚调节（沿轴进刀）<b>{Math.abs(pitch ?? 0).toFixed(1)} mm</b>
          <input
            disabled={busy}
            aria-label="片厚"
            type="range"
            min={1}
            max={Math.max(
              1,
              Math.min(
                35,
                Math.floor((history[cursor - 1]?.at ?? food.length / 2) + food.length / 2 - 1),
              ),
            )}
            value={Math.abs(pitch ?? 0)}
            step={1}
            onChange={(e) => {
              adjust({
                ...manual,
                at: Math.floor(history[cursor - 1]?.at ?? food.length / 2) - Number(e.target.value),
              })
            }}
          />
        </label>
      )}
      {player.error ? (
        <p role="alert">{player.error}</p>
      ) : missed ? (
        <p role="alert">
          {range.min > range.max ? (
            '余料过薄，请改变角度或换一份食材。'
          ) : (
            <>
              当前落点切不到余料。请把落刀位置调到 {range.min} 至 {range.max} mm。
            </>
          )}
        </p>
      ) : (
        <p>与上个落点相距 {Math.abs(pitch ?? 0).toFixed(1)} mm。垂直横切时可用此距离控制片厚。</p>
      )}
      <button
        className="primary"
        disabled={busy || !!missed || !l}
        onClick={() => apply([...history.slice(0, cursor), manual], cursor + 1)}
      >
        执行切割 <ArrowRight />
      </button>
      <div className="undo">
        <button disabled={!cursor || busy} onClick={() => apply(history, cursor - 1)}>
          <Undo2 />
          撤销
        </button>
        <button
          disabled={cursor === history.length || busy}
          onClick={() => apply(history, cursor + 1)}
        >
          <Redo2 />
          重做
        </button>
        <button onClick={() => resetLab(food)}>
          <RotateCcw />
          清空
        </button>
      </div>
      {inspectControls}
      <h4>已执行 {cursor} 刀</h4>
      {history.slice(0, cursor).map((v, i) => (
        <p key={i}>
          第 {i + 1} 刀 · {v.angle}° 斜角 · 滚动 {v.turn}° · {v.at} mm
        </p>
      ))}
    </div>
  )
  const cutButton = (c: string) => (
    <button
      key={c}
      className={cut === c ? 'on' : ''}
      aria-pressed={cut === c}
      onClick={() => select(food, c)}
    >
      {methods[c].name}
    </button>
  )
  const { name, forms } = ingredients.find((item) => item.forms.includes(food))!
  const lessonPanel = (
    <>
      <div className="cut-section">
        <header className="section-title">
          <h2>选择刀法</h2>
          <button className="link" onClick={() => browse('可用刀法')}>
            全部 {food.cuts.length} <ChevronRight />
          </button>
        </header>
        <div className="chips">
          {(food.cuts.indexOf(cut) < 6 ? food.cuts : [cut, ...food.cuts.filter((c) => c !== cut)])
            .slice(0, 6)
            .map(cutButton)}
        </div>
      </div>
      <div className="right-scroll">
        <div className="method">
          <div className="title">
            <h1>{current.name}</h1>
            <span className="tag">
              <ChartNoAxesColumnIncreasing />
              {current.level}
            </span>
            <div className="title-actions">
              <Icon
                title={copied ? '已复制链接' : '复制课程链接'}
                action={copyLink}
                selected={copied}
              >
                {copied ? <Check /> : <Link2 />}
              </Icon>
              <Icon title={saved ? '取消收藏' : '收藏课程'} action={mark} selected={saved}>
                <Bookmark fill={saved ? 'currentColor' : 'none'} />
              </Icon>
            </div>
          </div>
          {mode !== '分步教学' && <p>{current.goal}</p>}
        </div>
        <div className="tabs">
          {['刀法步骤', '要点提示'].map((t) => (
            <button className={tab === t ? 'active' : ''} key={t} onClick={() => page(t)}>
              {t}
            </button>
          ))}
        </div>
        {tab === '刀法步骤' ? (
          <>
            {mode === '分步教学' && steps[active] && (
              <div className="learn-action">
                <small aria-live="polite">
                  {active + 1} / {steps.length} · {steps[active].title}
                  {steps[active + 1] && <> → {steps[active + 1].title}</>}
                </small>
                <button className="primary" disabled={busy || !l} onClick={playback}>
                  {playing ? '暂停' : time >= total ? '从头练习' : '继续下一步'}
                  <StepForward />
                </button>
              </div>
            )}
            <div className="steps">
              {steps.map((s, i) => (
                <button
                  className={'step ' + (i === active ? 'now' : i < active ? 'past' : '')}
                  key={i}
                  aria-current={i === active ? 'step' : undefined}
                  onClick={() => jump(s.at)}
                >
                  <i>{i < active ? <Check /> : i + 1}</i>
                  <span>
                    {s.title}
                    {i === active && <small>{s.tip}</small>}
                  </span>
                </button>
              ))}
            </div>
            {time > 0 && frame && !frame.finish && (
              <div className="live">
                <b>
                  第 {frame.i + 1} 刀 · {frame.part}
                </b>
                {metrics}
                <small>落点距中心 {at?.toFixed(1)} mm，数值为教学示例。</small>
              </div>
            )}
            {mode === '分步教学' && (
              <div className="notes">
                <h4>为什么这样切</h4>
                <p>{current.goal}</p>
                <h4>避免误区</h4>
                <p>{current.error}</p>
              </div>
            )}
            {inspectControls}
            <button className="tip" onClick={() => details(!more)}>
              <Lightbulb />
              <span>
                刀工小贴士
                <small>
                  {more
                    ? food.meat
                      ? meatSafety
                      : safety
                    : cut === 'roll'
                      ? '细处多切一点，粗处少切一点，让每块大小更接近。'
                      : current.error}
                </small>
              </span>
              <ChevronRight />
            </button>
          </>
        ) : (
          info
        )}
      </div>
    </>
  )
  const choosingCut = dialog === '可用刀法'
  const options = dialog === '最近查看' ? recent : dialog === '我的收藏' ? bookmarks : []
  const terms = keyword.trim().toLowerCase().split(/\s+/)
  const matches = (
    choosingCut
      ? lessons.filter(({ f }) => f === food)
      : options.map((k) => lessons.find((item) => item.key === k)!).filter(Boolean)
  ).filter(({ f, c }) => {
    const text = [choosingCut ? '' : foodKeywords(f), methods[c].name, methods[c].alias]
      .join(' ')
      .toLowerCase()
    return terms.every((term) => text.includes(term))
  })
  return (
    <div
      className={'app ' + (immersive ? 'immersive' : '')}
      onClick={(e) => {
        if (!(e.target as Element).closest('.menu')) open('')
      }}
    >
      <header className="top">
        <button
          className="brand"
          onClick={() => {
            select(foods[0])
            changeMode('自动演示')
            turnCamera('等轴视角')
          }}
        >
          <svg viewBox="0 0 40 40" fill="none">
            <rect width="40" height="40" rx="12" fill="#22684e" />
            <path d="M9 23Q6 12 22 14Q23 27 13 30Z" fill="#fafdf6" />
            <path d="M25 14 31 12Q36 25 17 31Z" fill="#b5d579" />
            <path d="m18 14-4-6m6 5 3-6" stroke="white" strokeWidth="2.7" strokeLinecap="round" />
          </svg>
          Cutlab
        </button>
        <nav>
          <button
            className={!lab ? 'active' : ''}
            onClick={() => {
              setLab(false)
              inspectAs('live')
            }}
          >
            <ChefHat />
            刀工课堂
          </button>
          <button
            className={lab ? 'active' : ''}
            onClick={() => {
              if (lab) return
              setLab(true)
              inspectAs('live')
              resetLab(food)
            }}
          >
            <FlaskConical />
            自由实验
          </button>
        </nav>
        <div className="top-right">
          <button aria-label="我的收藏" onClick={() => browse('我的收藏')}>
            <Bookmark />
            <span>我的收藏</span>
          </button>
          <Icon title="最近查看" action={() => browse('最近查看')}>
            <History />
          </Icon>
          <Icon title="使用帮助" action={() => browse('使用帮助')}>
            <CircleHelp />
          </Icon>
        </div>
      </header>
      <main>
        <aside className="left" ref={sidebar}>
          {controls}
        </aside>
        <div className="mobile-select">
          <button onClick={() => browse('食材库')}>
            <Thumb food={food} />
            {food.name}
            <ChevronDown />
          </button>
          {!lab && (
            <button onClick={() => browse('可用刀法')}>
              {current.name}
              <ChevronDown />
            </button>
          )}
        </div>
        <section className="center">
          <div className="scene">
            <div
              className="canvas"
              ref={player.host}
              aria-label={food.name + current.name + '三维场景'}
            />
            {busy && <span className="loading">准备三维场景…</span>}
            {player.unsupported && steps[active] && (
              <div className="fallback">
                <Thumb food={food} />
                <b>当前设备无法显示 WebGL 2</b>
                <p>
                  {steps[active].title} · {steps[active].tip}
                </p>
                <p>仍可使用时间轴和文字步骤学习。</p>
              </div>
            )}
            {!lab && player.error && (
              <span role="alert" className="loading">
                {player.error}
              </span>
            )}
            <div className="scene-head">
              {!lab ? (
                <div className="modes">
                  {modes.map((m, i) => {
                    const Symbol = [Clapperboard, ListOrdered, Eye][i]
                    return (
                      <button
                        key={m}
                        className={m === mode ? 'active' : ''}
                        onClick={() => switchMode(m)}
                      >
                        <Symbol />
                        {m}
                      </button>
                    )
                  })}
                </div>
              ) : (
                <span className="lab-title">
                  <FlaskConical />
                  {food.name} · 自由实验
                </span>
              )}
              <div className="scene-actions">
                <div className="menu">
                  <Icon
                    title="教学辅助"
                    action={() => menu('guides')}
                    selected={popup === 'guides'}
                  >
                    <SlidersHorizontal />
                  </Icon>
                  {popup === 'guides' && (
                    <div className="pop guides">
                      <h4>教学辅助</h4>
                      {Object.entries(guides)
                        .filter(([k]) => k !== '肌纤维方向' || (food.meat && food.id !== 'salmon'))
                        .map(([k, v]) => (
                          <label key={k}>
                            <input
                              type="checkbox"
                              checked={v}
                              onChange={() => setGuides({ ...guides, [k]: !v })}
                            />
                            {k}
                          </label>
                        ))}
                      <button onClick={() => setGuides(defaults)}>恢复默认</button>
                    </div>
                  )}
                </div>
                <Icon title={immersive ? '退出沉浸' : '沉浸视图'} action={() => expand(!immersive)}>
                  {immersive ? <Minimize /> : <Maximize />}
                </Icon>
              </div>
            </div>
            {pieceControls}
            {inspect === 'live' && frame && time > 0 && !preview && !frame.finish && (
              <div className="cue">
                <b>第 {frame.i + 1} 刀</b> · {frame.stroke.label} · {frame.part}
                {frame.stroke.rootStop ? ' · 留根 ' + frame.stroke.rootStop + ' mm' : ''}
                {frame.stroke.clearance ? ' · 留底 ' + frame.stroke.clearance + ' mm' : ''}
              </div>
            )}
            {inspect === 'compare' && (
              <button className="pieces" onClick={() => observe('live')}>
                原料与成品 · 返回
              </button>
            )}
            <div className="scene-foot">
              <div className="menu">
                <button className="camera" onClick={() => menu('camera')}>
                  <Box />
                  {camera}
                  <ChevronDown />
                </button>
                {popup === 'camera' && (
                  <div className="pop preset">
                    {Object.keys(cameras).map((c) => (
                      <button
                        key={c}
                        className={c === camera ? 'selected' : ''}
                        onClick={() => turnCamera(c as CameraName)}
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <span className="hint">
                <Mouse />
                拖动旋转 · 滚轮缩放
              </span>
              <div className="zoom">
                <Icon title="缩小" action={() => view.current?.zoom(0.83)}>
                  <Minus />
                </Icon>
                <Icon title="放大" action={() => view.current?.zoom(1.2)}>
                  <Plus />
                </Icon>
                <Icon title="重置视角" action={() => turnCamera('等轴视角')}>
                  <RotateCcw />
                </Icon>
              </div>
            </div>
          </div>
          <div className="player">
            <div className="track">
              <time>{clock(time)}</time>
              <div>
                <input
                  type="range"
                  aria-label="播放进度"
                  min="0"
                  max={total}
                  step=".01"
                  value={Math.min(time, total)}
                  onChange={(e) => {
                    const t = Number(e.target.value)
                    jump(total - t < 0.01 ? total : t)
                  }}
                  style={{ '--progress': (time / (total || 1)) * 100 + '%' } as CSSProperties}
                />
                {steps.slice(1, -1).map((s, i) => (
                  <i key={i} style={{ left: (100 * s.at) / (total || 1) + '%' }} />
                ))}
              </div>
              <time>{clock(total)}</time>
            </div>
            <div className="play-row">
              <div>
                <Icon title="重新开始" action={() => jump(0)}>
                  <RotateCcw />
                </Icon>
                <Icon
                  title="循环播放"
                  selected={player.loop}
                  action={() => player.repeat(!player.loop)}
                >
                  <Repeat2 />
                </Icon>
              </div>
              <div className="transport">
                <Icon
                  title="上一刀"
                  action={() => {
                    inspectAs('live')
                    move(-1, true)
                  }}
                >
                  <SkipBack />
                </Icon>
                <Icon
                  title="上一步"
                  action={() => {
                    inspectAs('live')
                    move(-1)
                  }}
                >
                  <StepBack />
                </Icon>
                <button
                  className="play"
                  aria-label={playing ? '暂停' : '播放'}
                  disabled={busy || !l}
                  onClick={playback}
                >
                  {playing ? <Pause /> : <Play />}
                </button>
                <Icon
                  title="下一步"
                  action={() => {
                    inspectAs('live')
                    move(1)
                  }}
                >
                  <StepForward />
                </Icon>
                <Icon
                  title="下一刀"
                  action={() => {
                    inspectAs('live')
                    move(1, true)
                  }}
                >
                  <SkipForward />
                </Icon>
              </div>
              <label className="speed">
                <select
                  aria-label="播放速度"
                  value={player.speed}
                  onChange={(e) => player.rate(+e.target.value)}
                >
                  {speeds.map((n) => (
                    <option key={n} value={n}>
                      {n}×
                    </option>
                  ))}
                </select>
                <ChevronDown />
              </label>
            </div>
          </div>
        </section>
        <aside className="right">
          {forms.length > 1 && (
            <div className="forms" role="group" aria-label={name + '起始形态'}>
              <span>起始形态</span>
              {forms.map((f) => (
                <button key={f.id} aria-pressed={food === f} onClick={() => selectStock(f)}>
                  {f.name.split('·')[1]}
                </button>
              ))}
            </div>
          )}
          {lab ? experiment : lessonPanel}
        </aside>
      </main>
      <dialog
        ref={panel}
        onCancel={() => show('')}
        onClick={(e) => {
          if (e.target === panel.current) show('')
        }}
      >
        <article>
          <header>
            {dialog}
            <Icon title="关闭" action={() => show('')}>
              <X />
            </Icon>
          </header>
          {dialog === '食材库' ? (
            <div className="drawer">{controls}</div>
          ) : dialog === '使用帮助' ? (
            <div className="notes">
              <h4>
                <Move3d /> 观察三维场景
              </h4>
              <p>
                拖动旋转，滚轮或双指开合缩放，右键或双指拖动平移。点视角菜单切换机位。单块观察可转到底面。
              </p>
              <h4>
                <BookOpenCheck /> 跟着练习
              </h4>
              <p>
                分步教学每次播放到目录中的下一步，同一步内的多刀会连续演示。空格播放或暂停，方向键切换步骤，配合
                Shift 逐刀移动。按 Home 回到开头。
              </p>
              <h4>怎样读角度</h4>
              <p>
                刀刃夹角从砧板上方看，以长轴为基准。刀身竖直时与板面成
                90°。滚动角是食材绕长轴转过的角度。横切时沿长轴测量进刀距离，纵切时沿宽度方向测量。
              </p>
              <h4>安全练习</h4>
              <p>
                {safety}{' '}
                动画为说明切面关系会保留分片的相对位置。实际操作请小批放平，勿整摞翻切。所有尺寸均为教学示例。
              </p>
              <a href={safetyVideo} target="_blank" rel="noreferrer">
                握刀安全视频 <ArrowUpRight />
              </a>
              <a href={safetyLink} target="_blank" rel="noreferrer">
                查阅刀具安全资料 <ArrowUpRight />
              </a>
            </div>
          ) : (
            <>
              <label className="search">
                <Search />
                <input
                  placeholder={choosingCut ? '搜索刀法或别名' : '搜索刀法、别名或食材'}
                  value={keyword}
                  onChange={(e) => lookup(e.target.value)}
                />
              </label>
              <div className={choosingCut ? 'chips' : 'matches'}>
                {matches.map(({ f, c, key: k }) =>
                  choosingCut ? (
                    cutButton(c)
                  ) : (
                    <button key={k} onClick={() => select(f, c)}>
                      <Thumb food={f} />
                      <span>
                        {f.name} · {methods[c].name}
                        {completed.includes(k) && <span className="done">已学</span>}
                        <small>
                          {methods[c].level} · {methods[c].size}
                        </small>
                      </span>
                      <ChevronRight />
                    </button>
                  ),
                )}
                {!matches.length && (
                  <p className="empty">
                    {dialog === '我的收藏' && !keyword
                      ? '点击刀法旁的书签，保存常学的课程。'
                      : choosingCut
                        ? '没有匹配的刀法'
                        : '没有匹配的课程'}
                  </p>
                )}
              </div>
            </>
          )}
        </article>
      </dialog>
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
