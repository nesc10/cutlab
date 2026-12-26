// Xiaohongshu implementation of src/platform.ts. The container blocks network requests, workers,
// WebAssembly, the clipboard and outside links, so lessons are cut on the device in plain JavaScript.
import Module from '../.engine/manifold.js'
import engine from '../.engine/manifold-asm.js'
import { cutLocally } from '../src/local.ts'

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
