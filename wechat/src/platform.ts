// WeChat implementation of src/platform.ts.
import Taro from '@tarojs/taro'
import Module from '../../.engine/manifold.js'
import { cutLocally } from '../../src/local.ts'

declare const WXWebAssembly: any

// A tapped link copies its address, because mini programs cannot open outside pages.
export const links = true
// Sharing goes through the WeChat menu.
export const copyLink = undefined

export const loadLesson = cutLocally(
  () =>
    new Promise((resolve, reject) => {
      Module({
        instantiateWasm(imports, done) {
          WXWebAssembly.instantiate('/manifold.wasm.br', imports).then(
            ({ instance }) => done(instance),
            reject,
          )
          return {}
        },
      }).then(resolve, reject)
    }),
)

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
