// WeChat implementation of src/platform.ts.
import Taro from '@tarojs/taro'
import type { ManifoldToplevel } from 'manifold-3d'
import Module from '../../.engine/manifold.js'
import { buildLesson, type Lesson, type Manual } from '../../src/engine.ts'
import type { Food } from '../../src/produce.ts'

declare const WXWebAssembly: any

// Sharing goes through the WeChat menu.
export const copyLink = undefined

const start = () =>
  new Promise<ManifoldToplevel>((resolve, reject) => {
    Module({
      instantiateWasm(imports, done) {
        WXWebAssembly.instantiate('/manifold.wasm.br', imports).then(
          ({ instance }) => done(instance),
          reject,
        )
        return {}
      },
    }).then((api) => {
      api.setup()
      resolve(api)
    }, reject)
  })

// Lessons are cut on the device, so the package needs neither lesson files nor a download domain.
let engine: Promise<ManifoldToplevel> | undefined
export async function loadLesson(
  food: Food,
  cut: string,
  manual: Manual[] | undefined,
  signal: AbortSignal,
): Promise<Lesson> {
  // The loading label has to paint before this thread is occupied.
  await new Promise((done) => setTimeout(done, 40))
  if (signal.aborted) throw Error('aborted')
  const api = await (engine ??= start()).catch(() => {
    throw Error('当前设备无法启动几何计算。')
  })
  if (signal.aborted) throw Error('aborted')
  try {
    return buildLesson(api, food, cut, manual)
  } catch (error) {
    throw error instanceof Error ? error : Error('本次切割未完成，请调整后重试。')
  }
}

export const load = (key: string) => Taro.getStorageSync(key)
export const store = (key: string, value: string) => Taro.setStorageSync(key, value)

let query = ''
export const sharedQuery = () => query
export const showQuery = (next: string) => {
  query = next
}
export function openingQuery() {
  const { food, cut, lab } = Taro.getCurrentInstance().router?.params ?? {}
  return Object.entries({ food, cut, lab })
    .filter(([, value]) => value)
    .map(([key, value]) => key + '=' + value)
    .join('&')
}

export const thumbnail = (id: string) => '/produce/' + id + '.webp'

export function revealChosen() {}
