// Xiaohongshu implementation of src/platform.ts. The container blocks network requests, workers,
// WebAssembly, the clipboard and outside links, so lessons are cut on the device in plain JavaScript.
import Module from '../.engine/manifold.js'
import engine from '../.engine/manifold-asm.js'
import { cutLocally } from '../src/local.ts'

// The status bar, the menu buttons and the home bar are drawn over the page.
const host = (globalThis as any).xhs?.miniTool
async function fit() {
  const { safeArea, menuButtons, windowHeight } = await host.getWindowInfo({})
  const { style } = document.documentElement
  const covered = Math.max(safeArea.top, menuButtons?.capsule?.bottom ?? 0)
  style.setProperty('--above', covered + 6 + 'px')
  style.setProperty('--below', windowHeight - safeArea.bottom + 'px')
}
if (host?.getWindowInfo) {
  fit()
  host.onWindowResize?.(fit)
}

export const links = false
export const copyLink = undefined
export const openingQuery = () => ''
export const showQuery = () => {}

export const loadLesson = cutLocally(() =>
  Module({ instantiateWasm: (imports, done) => done({ exports: engine(imports) }) }),
)

export const load = (key: string) => localStorage.getItem(key)
export const store = (key: string, value: string) => localStorage.setItem(key, value)
export const thumbnail = (id: string) => './produce/' + id + '.webp'

export function revealChosen(list: HTMLElement | null, block: ScrollLogicalPosition) {
  list?.querySelector('.food.chosen')?.scrollIntoView({ block })
}
