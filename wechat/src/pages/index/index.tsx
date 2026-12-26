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

export default function Index() {
  const [visible, show] = useState(true)
  // Match the sidebar breakpoint in style.css. Phones only need the library on demand.
  const [wide, setWide] = useState(() => Taro.getWindowInfo().windowWidth > 960)
  useResize(({ size }) => setWide(size.windowWidth > 960))
  useDidHide(() => show(false))
  useDidShow(() => show(true))
  const title = 'Cutlab刀工：看清每一刀怎么切'
  useShareAppMessage(() => ({ title, path: '/pages/index/index' + sharedQuery() }))
  useShareTimeline(() => ({ title, query: sharedQuery().slice(1) }))
  return <App visible={visible} wide={wide} />
}
