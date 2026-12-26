import { useShareAppMessage, useShareTimeline } from '@tarojs/taro'
import { App } from '../../../../src/app.tsx'
import { sharedQuery } from '../../platform.ts'

export default function Index() {
  const title = 'Cutlab 刀工课堂：看清每一刀怎么切'
  useShareAppMessage(() => ({ title, path: '/pages/index/index' + sharedQuery() }))
  useShareTimeline(() => ({ title, query: sharedQuery().slice(1) }))
  return <App />
}
