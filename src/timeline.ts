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
  const t = stroke ? Math.max(0, (time - stroke.start) / (stroke.end - stroke.start)) : 0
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
    split: t >= 0.56 - 1e-8,
    spread: smooth((t - 0.56) / 0.18),
    arrange: smooth((time - duration + 2) / 1.35),
  }
}
export function lessonSteps(lesson: Lesson | undefined, prep: string) {
  const steps = [{ at: 0, title: '准备食材', tip: prep }]
  if (!lesson) return steps
  for (const s of lesson.strokes) {
    if (steps.at(-1)?.title !== s.label) steps.push({ at: s.start, title: s.label, tip: s.tip })
  }
  steps.push({
    at: lesson.duration,
    title: '查看成品',
    tip: '旋转观察切面，比较中心和边缘的形状。',
  })
  return steps
}

export function stops(lesson: Lesson) {
  const result = [0, intro]
  for (const s of lesson.strokes) {
    for (const phase of [0.26, 0.56, 0.76, 1]) result.push(s.start + (s.end - s.start) * phase)
  }
  return result.concat(lesson.duration)
}
export function jump(values: number[], time: number, direction: number) {
  return direction > 0
    ? (values.find((t) => t > time + 0.001) ?? values.at(-1)!)
    : (values.findLast((t) => t < time - 0.001) ?? 0)
}

// During parallel cuts only completed pieces move. The stock remains registered
// with the next plane. Close the gaps before a different cutting direction.
export function separations({ strokes }: Lesson) {
  let gaps = new Map<number, number>()
  let lanes = new Map<number, number>()
  return strokes.map((s, i) => {
    const prior = strokes[i - 1]
    const reset =
      !prior ||
      s.angle !== prior.angle ||
      s.roll !== prior.roll ||
      (s.label !== prior.label && (!s.pitch || s.pitch !== prior.pitch))
    // A transverse plane is invariant to offsets along the board's Z axis.
    // Retain the previous strips' spacing as each is cross-cut into dice.
    if (s.angle === 90 && prior?.angle === 0 && s.roll === prior.roll) {
      lanes = new Map(gaps)
    } else if (reset) lanes = new Map()
    for (const [parent, p, m] of s.parents) {
      const lane = lanes.get(parent)
      if (lane) {
        for (const id of [p, m]) {
          for (const part of s.fragments?.[id] ?? [id]) lanes.set(part, lane)
        }
      }
    }
    const old = gaps
    if (reset) gaps = new Map()
    const before = gaps
    gaps = new Map(before)
    if (!s.removed.length && !s.saved.length) {
      const step = Math.min(
        6,
        (s.pitch ?? 10) * 0.68,
        78 / strokes.filter((other) => other.label === s.label).length,
      )
      for (const id of s.plus) gaps.set(id, (gaps.get(id) ?? 0) + step)
    }
    return { old, before, after: gaps, reset, lanes }
  })
}
