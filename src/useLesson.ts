import { useEffect, useMemo, useRef, useState } from 'react'
import { preparation, type Food } from './produce.ts'
import type { Lesson, Manual } from './engine.ts'
import { jump, lessonSteps, stops } from './timeline.ts'
import { unpackLesson } from './lessonFile.ts'
import type { Viewer } from './viewer.ts'
import type { Guides, Inspect } from './settings.ts'

export function useLesson(
  food: Food,
  cut: string,
  manual: Manual[] | undefined,
  stepping: boolean,
  inspect: Inspect,
  piece: number,
  guides: Guides,
  preview?: Manual,
) {
  const [lesson, setLesson] = useState<Lesson>(),
    [error, setError] = useState(''),
    [unsupported, fallback] = useState(false)
  const [time, setTime] = useState(0),
    [playing, play] = useState(false),
    [speed, rate] = useState(1),
    [loop, repeat] = useState(false)
  const host = useRef<HTMLDivElement>(null),
    view = useRef<Viewer | null>(null),
    clock = useRef(0)
  const cache = useRef<{ key: string; lesson: Lesson } | null>(null)
  const [busy, setBusy] = useState(true)
  const [retry, reload] = useState(0)
  const steps = useMemo(() => lessonSteps(lesson, preparation(food, cut)), [lesson, food, cut])
  const chapters = useMemo(() => steps.map((s) => s.at), [steps])
  function seek(t: number) {
    clock.current = t
    setTime(t)
  }
  useEffect(() => {
    let active = true
    import('./viewer.ts')
      .then(({ createViewer }) => {
        if (!active) return
        const viewer = createViewer(host.current!)
        view.current = viewer
        reload((n) => n + 1)
      })
      .catch(() => fallback(true))
    return () => {
      active = false
      view.current?.dispose()
    }
  }, [])
  useEffect(() => {
    const key = food.id + '-' + cut
    const controller = new AbortController()
    let worker: Worker | undefined
    play(false)
    setBusy(true)
    setError('')
    if (!manual) {
      setLesson(undefined)
      seek(0)
    }
    if (!retry && !unsupported) return
    const receive = (l: Lesson) => {
      if (controller.signal.aborted) return
      setBusy(false)
      setLesson(l)
      if (!manual) cache.current = { key, lesson: l }
      view.current?.load(l, food)
      seek(manual ? l.duration : 0)
    }
    function failure(msg: string) {
      if (controller.signal.aborted) return
      setBusy(false)
      setError(msg)
    }
    if (manual || !('DecompressionStream' in globalThis)) {
      worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
      worker.onmessage = ({ data }) => (data.error ? failure(data.error) : receive(data.lesson))
      worker.onerror = () => failure('当前设备无法启动几何计算，请返回标准课程。')
      worker.postMessage({ food, cut, manual, key })
    } else if (cache.current?.key === key) receive(cache.current.lesson)
    else
      fetch(import.meta.env.BASE_URL + 'lessons/' + key + '.bin', { signal: controller.signal })
        .then((r) => r.arrayBuffer())
        .then(unpackLesson)
        .then(receive)
        .catch(() => failure('课程加载失败，请刷新页面重试。'))
    return () => {
      controller.abort()
      worker?.terminate()
    }
  }, [food, cut, manual, retry, unsupported])
  function move(by: number, knife = false) {
    if (!lesson) return
    play(false)
    const points = knife
      ? [0, ...lesson.strokes.map((s) => s.start), lesson.duration]
      : stepping
        ? chapters
        : stops(lesson)
    seek(jump(points, clock.current, by))
  }
  function toggle() {
    if (!lesson || busy) return
    if (!playing && stepping && (clock.current < chapters[1] || clock.current >= lesson.duration)) {
      seek(clock.current >= lesson.duration ? 0 : chapters[1])
      return
    }
    if (clock.current >= lesson.duration) seek(0)
    play(!playing)
  }
  useEffect(() => {
    if (!lesson || busy) return
    const draw = () =>
      view.current?.draw(clock.current, guides, inspect, piece, !playing ? preview : undefined)
    draw()
    if (!playing) return
    const target = stepping
      ? (chapters.find((at) => at > clock.current) ?? lesson.duration)
      : lesson.duration
    let prev = performance.now(),
      last = prev,
      raf = 0
    function tick(now: number) {
      clock.current = Math.min(
        target,
        clock.current + (Math.max(0, Math.min(100, now - prev)) * speed) / 1000,
      )
      prev = now
      draw()
      if (clock.current >= target) {
        if (loop && !stepping) seek(0)
        else {
          setTime(target)
          play(false)
          return
        }
      } else if (now - last > 65) {
        last = now
        setTime(clock.current)
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [
    lesson,
    busy,
    playing,
    retry,
    speed,
    loop,
    stepping,
    chapters,
    guides,
    inspect,
    piece,
    preview,
    playing ? null : time,
  ])
  return {
    host,
    steps,
    view,
    lesson,
    busy,
    error,
    unsupported,
    time,
    seek,
    playing,
    play,
    speed,
    rate,
    loop,
    repeat,
    move,
    toggle,
  }
}
