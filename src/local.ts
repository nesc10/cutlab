import type { ManifoldToplevel } from 'manifold-3d'
import { buildLesson, type Manual } from './engine.ts'
import type { Food } from './produce.ts'

// Cut on the calling thread, for hosts without workers or downloads.
export function cutLocally(start: () => Promise<ManifoldToplevel>) {
  let engine: Promise<ManifoldToplevel> | undefined
  return async (food: Food, cut: string, manual: Manual[] | undefined, signal: AbortSignal) => {
    // The loading label has to paint before this thread is occupied.
    await new Promise((done) => setTimeout(done, 40))
    if (signal.aborted) throw Error('aborted')
    engine ??= start().then((api) => {
      api.setup()
      return api
    })
    const api = await engine.catch(() => {
      throw Error('当前设备无法启动几何计算。')
    })
    if (signal.aborted) throw Error('aborted')
    try {
      return buildLesson(api, food, cut, manual)
    } catch (error) {
      throw error instanceof Error ? error : Error('本次切割未完成，请调整后重试。')
    }
  }
}
