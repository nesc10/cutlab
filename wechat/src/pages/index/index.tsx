import { useState } from 'react'
import Taro, {
  useDidHide,
  useDidShow,
  useResize,
  useShareAppMessage,
  useShareTimeline,
} from '@tarojs/taro'
import { App } from '../../../../src/app.tsx'
import { sharedQuery } from '../../platform.ts'

const favoritesKey = 'cutlab.favoriteIngredients'
function readFavorites(): string[] {
  const saved = Taro.getStorageSync(favoritesKey)
  return Array.isArray(saved) ? saved.filter((id) => typeof id === 'string') : []
}

export default function Index() {
  const [visible, show] = useState(true)
  const [ids, setIds] = useState(() => {
    try {
      return readFavorites()
    } catch {
      return null
    }
  })
  function toggle(id: string) {
    try {
      // Retry a failed initial read before replacing the saved list.
      const current = ids ?? readFavorites()
      const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
      Taro.setStorageSync(favoritesKey, next)
      setIds(next)
    } catch {
      Taro.showToast({ title: '无法保存收藏，请稍后重试', icon: 'none' })
    }
  }
  // Match the sidebar breakpoint in style.css. Phones only need the library on demand.
  const [wide, setWide] = useState(() => Taro.getWindowInfo().windowWidth > 960)
  useResize(({ size }) => setWide(size.windowWidth > 960))
  useDidHide(() => show(false))
  useDidShow(() => show(true))
  const title = 'Cutlab刀工：看清每一刀怎么切'
  useShareAppMessage(() => ({ title, path: '/pages/index/index' + sharedQuery() }))
  useShareTimeline(() => ({ title, query: sharedQuery().slice(1) }))
  return <App visible={visible} wide={wide} favorites={{ ids: ids ?? [], toggle }} />
}
