// WeChat implementation of src/platform.ts.
import { createElement, Fragment, useState, type ReactNode } from 'react'
import Taro from '@tarojs/taro'
import { Ad, AdCustom, View } from '@tarojs/components'
import type { ManifoldToplevel } from 'manifold-3d'
import type ManifoldModule from 'manifold-3d'
import { buildLesson, type Lesson, type Manual } from '../../src/engine.ts'
import { foods, type Food } from '../../src/produce.ts'
import { checksum, unpack } from '../../src/lessonPack.ts'
import type { LabAccess, LabUnlockResult } from '../../src/platform.ts'

declare const WXWebAssembly: any
declare const wx: any
declare const BANNER_UNIT: string
declare const TEMPLATE_UNIT: string
declare const INTERSTITIAL_UNIT: string
declare const REWARDED_UNIT: string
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

// Written by build.mjs: one function per grouped subpackage, which downloads it when needed.
const {
  packages,
  checksums,
  foodPackages,
  warmPackages,
}: {
  packages: Record<string, () => Promise<unknown>>
  checksums: Record<string, number>
  foodPackages: Record<string, string>
  warmPackages: string[]
} = __non_webpack_require__('../../packages.js')
const inFlight = new Map<string, Promise<unknown>>()
const download = (name: string) => {
  const existing = inFlight.get(name)
  if (existing) return existing
  const request = packages[name]().catch(() => {
    inFlight.delete(name)
    throw Error('下载失败，请检查网络后重试。')
  })
  inFlight.set(name, request)
  return request
}
let warmed = false
function scheduleWarmup() {
  if (warmed || !warmPackages.length || typeof wx?.getNetworkType !== 'function') return
  warmed = true
  // After the opening lesson settles, quietly download the remaining food groups on Wi-Fi only.
  setTimeout(() => {
    wx.getNetworkType({
      success({ networkType }: { networkType?: string }) {
        if (networkType !== 'wifi') return
        ;(async () => {
          for (const root of warmPackages) {
            try {
              await download(root)
            } catch {
              // Ignore background prefetch errors; on-demand loading will retry if needed.
            }
          }
        })()
      },
    })
  }, 2500)
}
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
        const pkg = foodPackages[food.id]
        await download(pkg)
        check()
        report(0.6)
        file = await readPackage('/' + pkg + '/' + food.id + '.br')
        check()
        saveCache(food.id, file)
      }
      report(0.8)
      lesson = unpack(file)
    }
    opened.set(key, lesson)
    if (opened.size > 3) opened.delete(opened.keys().next().value!)
    if (opening) scheduleWarmup()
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
  const ad = TEMPLATE_UNIT
    ? createElement(AdCustom, {
        unitId: TEMPLATE_UNIT,
        onLoad: () => show(true),
        onError: () => show(false),
        onClose: () => show(false),
      } as any)
    : BANNER_UNIT
      ? createElement(Ad, {
          unitId: BANNER_UNIT,
          adIntervals: 30,
          onLoad: () => show(true),
          onError: () => show(false),
          onClose: () => show(false),
        })
      : null
  return createElement(
    Fragment,
    null,
    ad && createElement(View, { className: 'ad' }, ad),
    !shown && children,
  )
}

export function notifyToast(title: string) {
  Taro.showToast({ title, icon: 'none' })
}

// Show an interstitial sparingly after switching between different ingredients.
const launchedAt = Date.now()
const INTERSTITIAL_DELAY_MS = 30_000
const INTERSTITIAL_COOLDOWN_MS = 180_000
const INTERSTITIAL_MAX_SHOWS = 2
let switches = 0
let lastShownAt = 0
let shownCount = 0
let interstitial: any
let showingInterstitial = false

export function notifyIngredientSwitch() {
  if (!INTERSTITIAL_UNIT || typeof wx?.createInterstitialAd !== 'function') return
  switches++
  const now = Date.now()
  if (
    showingInterstitial ||
    now - launchedAt < INTERSTITIAL_DELAY_MS ||
    switches < 3 ||
    switches % 3 !== 0 ||
    shownCount >= INTERSTITIAL_MAX_SHOWS ||
    (lastShownAt !== 0 && now - lastShownAt < INTERSTITIAL_COOLDOWN_MS)
  )
    return
  try {
    if (!interstitial) {
      interstitial = wx.createInterstitialAd({ adUnitId: INTERSTITIAL_UNIT })
      interstitial.onError?.(() => {})
    }
    showingInterstitial = true
    Promise.resolve(interstitial.show()).then(
      () => {
        showingInterstitial = false
        shownCount++
        lastShownAt = Date.now()
      },
      () => {
        showingInterstitial = false
      },
    )
  } catch {
    showingInterstitial = false
  }
}

// Free lab trial quota and daily rewarded-video unlock, active only when REWARDED_UNIT is set.
const LAB_FREE_CUTS = 2
const labTrialKey = 'cutlab.labTrial'
const labUnlockKey = 'cutlab.labUnlockDay'
let memoryTrial = { day: '', used: 0 }
let memoryUnlockDay = ''
let rewarded: any
let pendingUnlock: ((result: LabUnlockResult) => void) | null = null
let unlockPromise: Promise<LabUnlockResult> | null = null

function localDay() {
  const now = new Date(Date.now())
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-')
}

function isUnlockedToday(day: string) {
  try {
    if (Taro.getStorageSync(labUnlockKey) === day) return true
  } catch {
    // Fall back to in-memory unlock state when storage is unavailable.
  }
  return memoryUnlockDay === day
}

function markUnlockedToday(day: string) {
  memoryUnlockDay = day
  try {
    Taro.setStorageSync(labUnlockKey, day)
  } catch {
    // Storage failures never block an already earned unlock.
  }
}

function readUsedToday(day: string) {
  let stored = 0
  try {
    const saved = Taro.getStorageSync(labTrialKey)
    if (saved && saved.day === day && typeof saved.used === 'number' && saved.used >= 0)
      stored = saved.used
  } catch {
    // Fall back to in-memory count when storage is unavailable.
  }
  const mem = memoryTrial.day === day ? memoryTrial.used : 0
  return Math.max(stored, mem)
}

function finishUnlock(result: LabUnlockResult) {
  const done = pendingUnlock
  pendingUnlock = null
  unlockPromise = null
  done?.(result)
}

function ensureRewarded() {
  if (rewarded) return rewarded
  if (typeof wx?.createRewardedVideoAd !== 'function') return null
  try {
    rewarded = wx.createRewardedVideoAd({ adUnitId: REWARDED_UNIT })
    rewarded.onClose?.((res: { isEnded?: boolean } | undefined) => {
      if (!pendingUnlock) return
      if (!res || res.isEnded) {
        markUnlockedToday(localDay())
        finishUnlock('unlocked')
      } else {
        finishUnlock('dismissed')
      }
    })
    rewarded.onError?.(() => {})
    return rewarded
  } catch {
    rewarded = undefined
    return null
  }
}

export const labAccess: LabAccess | undefined = REWARDED_UNIT
  ? {
      remaining() {
        const day = localDay()
        return isUnlockedToday(day) ? null : Math.max(0, LAB_FREE_CUTS - readUsedToday(day))
      },
      recordFreeCut() {
        const day = localDay()
        if (isUnlockedToday(day)) return
        const next = Math.min(LAB_FREE_CUTS, readUsedToday(day) + 1)
        memoryTrial = { day, used: next }
        try {
          Taro.setStorageSync(labTrialKey, memoryTrial)
        } catch {
          // Storage failures never break cutting.
        }
      },
      unlockByVideo() {
        const day = localDay()
        if (isUnlockedToday(day)) return Promise.resolve('unlocked')
        if (unlockPromise) return unlockPromise
        const ad = ensureRewarded()
        if (!ad) {
          markUnlockedToday(day)
          return Promise.resolve('fallback')
        }
        unlockPromise = new Promise<LabUnlockResult>((resolve) => {
          pendingUnlock = resolve
          const fallback = () => {
            if (!pendingUnlock) return
            markUnlockedToday(localDay())
            finishUnlock('fallback')
          }
          try {
            Promise.resolve(ad.show())
              .catch(() => Promise.resolve(ad.load()).then(() => ad.show()))
              .catch(fallback)
          } catch {
            fallback()
          }
        })
        return unlockPromise
      },
    }
  : undefined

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
