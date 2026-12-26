// WeChat implementation of src/platform.ts.
import { createElement } from 'react'
import Taro from '@tarojs/taro'
import { Ad, View } from '@tarojs/components'
import type { ManifoldToplevel } from 'manifold-3d'
import Module from '../../.engine/manifold.js'
import { buildLesson, type Lesson, type Manual } from '../../src/engine.ts'
import { foods, type Food } from '../../src/produce.ts'
import { unpack } from '../../src/lessonPack.ts'

declare const WXWebAssembly: any
declare const wx: any
declare const BANNER_UNIT: string
declare const __non_webpack_require__: any

// Sharing goes through the WeChat menu.
export const copyLink = undefined

const start = () =>
  new Promise<ManifoldToplevel>((resolve, reject) => {
    Module({
      instantiateWasm(imports, done) {
        WXWebAssembly.instantiate('/engine/manifold.wasm.br', imports).then(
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

// Written by build.mjs: one function per package, which downloads it when needed.
const packages: Record<string, () => Promise<unknown>> =
  __non_webpack_require__('../../packages.js')
const download = (name: string) =>
  packages[name]().catch(() => {
    throw Error('下载失败，请检查网络后重试。')
  })
const readFile = (filePath: string) =>
  new Promise<ArrayBuffer>((resolve, reject) =>
    wx.getFileSystemManager().readCompressedFile({
      filePath,
      compressionAlgorithm: 'br',
      success: ({ data }) => resolve(data),
      fail: () => reject(Error('课程读取失败，请重试。')),
    }),
  )

// Standard lessons were cut beforehand and come with the packages. Only free practice cuts here.
const opening = foods[0].id + '-' + foods[0].cuts[0]
let engine: Promise<ManifoldToplevel> | undefined
export async function loadLesson(
  food: Food,
  cut: string,
  manual: Manual[] | undefined,
  signal: AbortSignal,
  report: (done: number) => void,
): Promise<Lesson> {
  // The progress has to reach the page before this thread is occupied.
  async function reached(done: number) {
    report(done)
    await new Promise((shown) => setTimeout(shown, 40))
    if (signal.aborted) throw Error('aborted')
  }
  if (!manual) {
    const name = food.id + '-' + cut,
      root = 'foods/' + food.id
    const ready = download(root)
    // The opening lesson is already here. Its food's other lessons follow in the background.
    if (name === opening) ready.catch(() => {})
    else await ready
    await reached(0.6)
    const file = await readFile((name === opening ? '/' : '/' + root + '/') + name + '.br')
    await reached(0.8)
    return unpack(file)
  }
  await download('engine')
  await reached(0.4)
  const api = await (engine ??= start()).catch(() => {
    engine = undefined
    throw Error('当前设备无法启动几何计算。')
  })
  await reached(0.6)
  try {
    return buildLesson(api, food, cut, manual)
  } catch (error) {
    throw error instanceof Error ? error : Error('本次切割未完成，请调整后重试。')
  }
}

// WeChat sizes the banner itself and gives it no height while it has nothing to show.
export const Banner = () =>
  BANNER_UNIT
    ? createElement(View, { className: 'banner' }, createElement(Ad, { unitId: BANNER_UNIT }))
    : null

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
