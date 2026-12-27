// WeChat implementation of src/platform.ts.
import { createElement, Fragment, useState, type ReactNode } from 'react'
import Taro from '@tarojs/taro'
import { Ad, View } from '@tarojs/components'
import type { ManifoldToplevel } from 'manifold-3d'
import type ManifoldModule from 'manifold-3d'
import { buildLesson, type Lesson, type Manual } from '../../src/engine.ts'
import { foods, type Food } from '../../src/produce.ts'
import { checksum, unpack } from '../../src/lessonPack.ts'

declare const WXWebAssembly: any
declare const wx: any
declare const BANNER_UNIT: string
declare const __non_webpack_require__: any

// Import explicitly: Taro otherwise substitutes its timer-based RAF shim.
export {
  requestAnimationFrame as requestFrame,
  cancelAnimationFrame as cancelFrame,
} from './globals.ts'

// Sharing goes through the WeChat menu.
export const copyLink = undefined

const start = (Module: typeof ManifoldModule) =>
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
const {
  packages,
  checksums,
}: {
  packages: Record<string, () => Promise<unknown>>
  checksums: Record<string, number>
} = __non_webpack_require__('../../packages.js')
const download = (name: string) =>
  packages[name]().catch(() => {
    throw Error('下载失败，请检查网络后重试。')
  })
const readPackage = (filePath: string) =>
  new Promise<ArrayBuffer>((resolve, reject) =>
    wx.getFileSystemManager().readCompressedFile({
      filePath,
      compressionAlgorithm: 'br',
      success: ({ data }) => resolve(data),
      fail: () => reject(Error('课程读取失败，请重试。')),
    }),
  )

// One file per form. A changed pack replaces its old copy on the next visit.
const cachePath = (id: string) => wx.env.USER_DATA_PATH + '/cutlab-' + id + '.bin'
async function readCache(id: string) {
  try {
    const file = await new Promise<ArrayBuffer>((resolve, reject) =>
      wx.getFileSystemManager().readFile({
        filePath: cachePath(id),
        success: ({ data }) => resolve(data),
        fail: reject,
      }),
    )
    if (checksum(new Uint8Array(file)) === checksums[id]) return file
  } catch {
    // Missing or inaccessible files fall back to the original package.
  }
}

function saveCache(id: string, data: ArrayBuffer) {
  try {
    wx.getFileSystemManager().writeFile({ filePath: cachePath(id), data, fail: () => {} })
  } catch {
    // A device without writable storage can still play the lesson.
  }
}

// Keep only the three most recently unpacked sets of meshes in memory.
const opened = new Map<string, ReturnType<typeof unpack>>()
let engine: Promise<ManifoldToplevel> | undefined
export async function loadLesson(
  food: Food,
  cut: string,
  manual: Manual[] | undefined,
  signal: AbortSignal,
  report: (done: number) => void,
): Promise<Lesson> {
  function check() {
    if (signal.aborted) throw Error('aborted')
  }
  if (!manual) {
    const opening = food === foods[0] && cut === food.cuts[0]
    const key = opening ? 'opening' : 'foods/' + food.id
    let lesson = opened.get(key)
    if (lesson) {
      opened.delete(key)
    } else {
      let file = opening ? await readPackage('/opening.br') : await readCache(food.id)
      check()
      if (!file) {
        await download(key)
        check()
        report(0.6)
        file = await readPackage('/' + key + '/lessons.br')
        check()
        saveCache(food.id, file)
      }
      report(0.8)
      lesson = unpack(file)
    }
    opened.set(key, lesson)
    if (opened.size > 3) opened.delete(opened.keys().next().value!)
    return lesson(cut)
  }
  if (!engine) {
    const Module = await download('engine')
    check()
    report(0.4)
    engine ??= start(Module as typeof ManifoldModule).catch(() => {
      engine = undefined
      throw Error('当前设备无法启动几何计算。')
    })
  }
  const api = await engine
  check()
  report(0.6)
  // Let the loading indicator reach the view before synchronous cutting.
  await new Promise((done) => Taro.nextTick(done as () => void))
  check()
  try {
    return buildLesson(api, food, cut, manual)
  } catch (error) {
    throw error instanceof Error ? error : Error('本次切割未完成，请调整后重试。')
  }
}

// The tip fills the space whenever no ad is shown: without an ad unit, before one loads, after an
// error and once the learner closes it. The ad itself must stay in place after an error.
export function Banner({ children }: { children: ReactNode }) {
  const [shown, show] = useState(false)
  return createElement(
    Fragment,
    null,
    BANNER_UNIT &&
      createElement(
        View,
        { className: 'ad' },
        createElement(Ad, {
          unitId: BANNER_UNIT,
          onLoad: () => show(true),
          onError: () => show(false),
          onClose: () => show(false),
        }),
      ),
    !shown && children,
  )
}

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
