import { intro, type Lesson } from './engine.ts'

export const smooth = (v: number) => {
  v = Math.max(0, Math.min(1, v))
  return v * v * (3 - 2 * v)
}
export function sample(lesson: Lesson, time: number) {
  const { strokes, duration } = lesson
  const finish = time >= duration - 2
  const idx = strokes.findIndex((s) => time < s.end)
  const i = idx === -1 ? strokes.length - 1 : idx
  const stroke = strokes[i],
    prior = strokes[i - 1]
  const t = stroke
    ? Math.max(0, (time - stroke.start) / (stroke.end - stroke.start))
    : 0
  const prev = prior?.roll ?? 0
  const roll = prev + ((stroke?.roll ?? 0) - prev) * smooth(t / 0.24)
  const fall = smooth((t - 0.36) / 0.2),
    rise = smooth((t - 0.59) / 0.17)
  const part =
    time < intro
      ? '备菜'
      : finish
        ? '成品'
        : t < 0.24 && prev !== stroke?.roll
          ? '滚动'
          : t < 0.36
            ? '对刀'
            : t < 0.56
              ? '落刀'
              : t < 0.76
                ? '提刀'
                : '分开'
  return {
    i,
    stroke,
    prior,
    t,
    part,
    roll,
    finish,
    down: fall - rise,
    split: t >= 0.56,
    spread: smooth((t - 0.56) / 0.18),
    arrange: smooth((time - duration + 2) / 1.35),
  }
}
export function stops(lesson: Lesson) {
  const result = [0, intro]
  for (const s of lesson.strokes) {
    for (const phase of [0.26, 0.56, 0.76, 1])
      result.push(s.start + (s.end - s.start) * phase)
  }
  return result.concat(lesson.duration)
}
export function jump(values: number[], time: number, direction: number) {
  return direction > 0
    ? (values.find((t) => t > time + 0.001) ?? values.at(-1)!)
    : (values.findLast((t) => t < time - 0.001) ?? 0)
}
