import { useEffect, useMemo, useRef, useState } from 'react'
import { type Food } from './produce.ts'
import type { Lesson, Manual } from './engine.ts'
import { jump, lessonSteps, stops } from './timeline.ts'
import { loadLesson } from './platform.ts'
import type { Viewer } from './viewer.ts'
import type { Guides, Inspect } from './settings.ts'

export function useLesson(
  food: Food,
  cut: string,
  manual: { cuts: Manual[]; accept?: () => void } | undefined,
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
  // The first lesson loads behind an opening screen, together with the scene itself.
  const [opened, open] = useState(false),
    [progress, setProgress] = useState(0.1)
  const [retry, reload] = useState(0)
  const steps = useMemo(() => lessonSteps(lesson), [lesson])
  const chapters = useMemo(() => steps.map((s) => s.at), [steps])
  function seek(t: number) {
    clock.current = t
    setTime(t)
  }
  useEffect(() => {
    let active = true
    import('./viewer.ts')
      .then(({ createViewer }) => createViewer(host.current!))
      .then((viewer) => {
        if (!active) return viewer.dispose()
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
    play(false)
    setBusy(true)
    setError('')
    if (!manual) {
      setLesson(undefined)
      seek(0)
    }
    if (!retry && !unsupported) return
    const base = opened ? 0.1 : 0.4
    const report = (done: number) => setProgress(base + (1 - base) * done)
    report(0)
    const receive = (l: Lesson) => {
      if (controller.signal.aborted) return
      if (!manual) cache.current = { key, lesson: l }
      const at = manual ? l.duration : 0
      // The first drawing prepares the graphics card, so it happens before the scene is revealed.
      view.current?.load(l, food)
      view.current?.draw(at, guides, 'live', 0)
      setBusy(false)
      open(true)
      setLesson(l)
      manual?.accept?.()
      seek(at)
    }
    function failure(msg: string) {
      if (controller.signal.aborted) return
      setBusy(false)
      setError(msg)
    }
    if (!manual && cache.current?.key === key) receive(cache.current.lesson)
    else
      loadLesson(food, cut, manual?.cuts, controller.signal, report)
        .then(receive)
        .catch((error: Error) => failure(error.message))
    return () => controller.abort()
  }, [food, cut, manual, retry, unsupported])
  function move(by: number, knife = false) {
    if (!lesson) return
    play(false)
    const points = knife
      ? [...lesson.strokes.map((s) => s.start), lesson.duration]
      : stepping
        ? chapters
        : stops(lesson)
    seek(jump(points, clock.current, by))
  }
  function toggle() {
    if (!lesson || busy) return
    if (clock.current >= lesson.duration) {
      seek(0)
      if (stepping) return
    }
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
    opened,
    progress,
    error,
    clearError: () => setError(''),
    again: () => reload((n) => n + 1),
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
