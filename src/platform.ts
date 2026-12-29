// Website implementation. The WeChat build replaces this module with its own file of the same
// shape, so everything that imports it stays shared.
import type { ReactNode } from 'react'
import type { Lesson, Manual } from './engine.ts'
import type { Food } from './produce.ts'
import { unpackLesson } from './lessonFile.ts'

export function loadLesson(
  food: Food,
  cut: string,
  manual: Manual[] | undefined,
  signal: AbortSignal,
  report: (done: number) => void,
): Promise<Lesson> {
  const key = food.id + '-' + cut
  if (!manual && 'DecompressionStream' in globalThis)
    return fetch(import.meta.env.BASE_URL + 'lessons/' + key + '.bin', { signal })
      .then((r) => r.arrayBuffer())
      .then((file) => {
        report(0.7)
        return unpackLesson(file)
      })
      .catch(() => {
        throw Error('课程加载失败，请检查网络后重试。')
      })
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }) => (data.error ? reject(Error(data.error)) : resolve(data.lesson))
    worker.onerror = () => reject(Error('当前设备无法启动几何计算，请返回标准课程。'))
    signal.addEventListener('abort', () => worker.terminate())
    worker.postMessage({ food, cut, manual, key })
  })
}

export const openingQuery = () => window.location.search
export function showQuery(query: string) {
  const { search, pathname, hash } = window.location
  if (search !== query) window.history.replaceState(null, '', pathname + query + hash)
}
// Undefined where a copied address would lead nowhere. The button is then left out.
export const copyLink: (() => Promise<void>) | undefined = async () =>
  navigator.clipboard.writeText(window.location.href)

export const thumbnail = (id: string) => import.meta.env.BASE_URL + 'produce/' + id + '.webp'

// The website carries no advertising.
export const Banner = ({ children }: { children: ReactNode }) => children
export const notifyIngredientSwitch: (() => void) | undefined = undefined
export const notifyToast: ((title: string) => void) | undefined = undefined

export type LabUnlockResult = 'unlocked' | 'dismissed' | 'fallback'
export interface LabAccess {
  remaining: () => number | null
  recordFreeCut: () => void
  unlockByVideo: () => Promise<LabUnlockResult>
}
export const labAccess: LabAccess | undefined = undefined

export function revealChosen(list: HTMLElement | null, block: ScrollLogicalPosition) {
  list?.querySelector('.food.chosen')?.scrollIntoView({ block })
}

export const requestFrame = (tick: FrameRequestCallback) => requestAnimationFrame(tick)
export const cancelFrame = (id: number) => cancelAnimationFrame(id)
