// WeChat implementation of src/surface.ts. The canvas is a native node that has to be looked up
// after it is on the page, and touches arrive as mini program events instead of pointer events.
import * as T from 'three'
import Taro from '@tarojs/taro'
import { Canvas } from '@tarojs/components'
import { setFrameSource } from './globals.ts'

declare const wx: any

export const rendererOptions = {
  alpha: true,
  // Avoid a multisampled drawing buffer on phones. Pause uses a higher pixel ratio.
  antialias: false,
  powerPreference: 'default',
} as const

const measure = (id: string): Promise<any> =>
  new Promise((resolve) =>
    Taro.createSelectorQuery()
      .select('#' + id)
      .fields({ node: true, size: true })
      .exec(([found]) => resolve(found)),
  )

// The documented pairing is a "webgl" canvas with a webgl2 context. Some client versions want the
// canvas itself declared as webgl2, so that is tried second.
async function mount(container, type = 'webgl') {
  const element: any = document.createElement(Canvas as any)
  const id = 'scene-' + type
  element.setAttribute('id', id)
  element.setAttribute('type', type)
  element.setAttribute('disableScroll', true)
  element.setAttribute('class', 'surface')
  container.appendChild(element)
  await new Promise((done) => Taro.nextTick(done as () => void))
  const found = await measure(id)
  const context = found?.node?.getContext('webgl2', rendererOptions)
  if (context) return { element, id, context, canvas: found.node, w: found.width, h: found.height }
  container.removeChild(element)
  if (type === 'webgl') return mount(container, 'webgl2')
  throw Error('WebGL 2 is unavailable')
}

// The part of a DOM element that OrbitControls uses.
function pointerTarget(element, size: () => { w: number; h: number }) {
  const listeners: Record<string, Set<(e: unknown) => void>> = {}
  const target = {
    style: {},
    addEventListener: (type, listener) => (listeners[type] ??= new Set()).add(listener),
    removeEventListener: (type, listener) => listeners[type]?.delete(listener),
    setPointerCapture() {},
    releasePointerCapture() {},
    getRootNode: () => target,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: size().w, height: size().h }),
    get clientWidth() {
      return size().w
    },
    get clientHeight() {
      return size().h
    },
    get ownerDocument() {
      return target
    },
  }
  for (const [touch, pointer] of [
    ['touchstart', 'pointerdown'],
    ['touchmove', 'pointermove'],
    ['touchend', 'pointerup'],
    ['touchcancel', 'pointerup'],
  ])
    element.addEventListener(touch, (event) => {
      for (const t of event.changedTouches ?? event.mpEvent.changedTouches) {
        const x = t.x ?? t.clientX,
          y = t.y ?? t.clientY
        const detail = {
          pageX: x,
          pageY: y,
          clientX: x,
          clientY: y,
          button: 0,
          preventDefault() {},
        }
        for (const listener of [...(listeners[pointer] ?? [])])
          listener({ ...detail, type: pointer, pointerId: t.identifier, pointerType: 'touch' })
      }
    })
  return target
}

// Painting these stroke by stroke takes too long on a phone, so scripts/textures.mjs did it
// beforehand. A 2D canvas may not exceed 1365 px here. A picture that fails to load is painted.
const canvas2d = (w: number, h: number) => {
  const scale = Math.min(1, 1365 / Math.max(w, h))
  return wx.createOffscreenCanvas({
    type: '2d',
    width: Math.floor(w * scale),
    height: Math.floor(h * scale),
  })
}
const pictures: Record<string, { canvas; image }> = {}
const loadPictures = () =>
  Promise.all(
    Object.entries({ board: [2048, 1360], blade: [768, 384], handle: [512, 128] }).map(
      ([name, [w, h]]) =>
        new Promise<void>((done) => {
          const canvas = canvas2d(w, h),
            image = canvas.createImage()
          image.onload = () => {
            pictures[name] = { canvas, image }
            done()
          }
          image.onerror = () => done()
          image.src = '/textures/' + name + '.jpg'
        }),
    ),
  )

// Sample the existing playback loop. Holds advance the clock without drawing another frame.
function frameMeter(container, renderer: T.WebGLRenderer) {
  if (wx.getAccountInfoSync?.()?.miniProgram?.envVersion !== 'develop') return
  const label = document.createElement('view')
  label.setAttribute('class', 'dev-fps')
  const idle = 'FPS · 已暂停'
  label.textContent = idle
  container.appendChild(label)

  let start: number | undefined,
    ticks = 0,
    firstDraw = 0
  return (now?: number) => {
    if (now === undefined) {
      start = undefined
      label.textContent = idle
      return
    }
    const draws = renderer.info.render.frame
    if (start !== undefined) {
      ticks++
      const elapsed = now - start
      if (elapsed >= 0 && elapsed < 500) return
      if (elapsed > 0) {
        const rate = (n: number) => Math.round((n * 1000) / elapsed)
        const text = 'FPS · 播放 ' + rate(ticks) + ' · 绘制 ' + rate(draws - firstDraw)
        if (label.textContent !== text) label.textContent = text
      }
    } else label.textContent = 'FPS · 采样中'
    start = now
    firstDraw = draws
    ticks = 0
  }
}

export async function createSurface(container) {
  const [{ element, id, context, canvas, ...size }] = await Promise.all([
    mount(container),
    loadPictures(),
  ])
  canvas.style ??= {}
  canvas.addEventListener ??= () => {}
  canvas.removeEventListener ??= () => {}
  setFrameSource(canvas)
  const renderer = new T.WebGLRenderer({ ...rendererOptions, canvas, context })
  let disposed = false
  let resized = () => {}
  const checkSize = () =>
    Taro.nextTick(async () => {
      if (disposed) return
      const found = await measure(id)
      if (
        disposed ||
        !found?.width ||
        !found.height ||
        (found.width === size.w && found.height === size.h)
      )
        return
      size.w = found.width
      size.h = found.height
      resized()
    })
  wx.onWindowResize(checkSize)
  return {
    renderer,
    meter: frameMeter(container, renderer),
    pointer: pointerTarget(element, () => size) as unknown as HTMLElement,
    small: true,
    size: () => ({ ...size, ratio: wx.getWindowInfo().pixelRatio }),
    label(name: string) {
      const view: any = document.createElement('view')
      container.appendChild(view)
      let hidden = false,
        text = '',
        far = false
      const show = () =>
        view.setAttribute('class', name + (hidden ? ' hidden' : '') + (far ? ' far' : ''))
      show()
      return {
        style: view.style,
        classList: {
          toggle(_: string, on: boolean) {
            if (far === on) return
            far = on
            show()
          },
        },
        get hidden() {
          return hidden
        },
        set hidden(next) {
          if (hidden === next) return
          hidden = next
          show()
        },
        get textContent() {
          return text
        },
        set textContent(next) {
          if (text !== next) view.textContent = text = next
        },
      }
    },
    checkSize,
    onResize(resize: () => void) {
      resized = resize
    },
    dispose() {
      disposed = true
      wx.offWindowResize(checkSize)
      setFrameSource(undefined)
      container.textContent = ''
    },
  }
}

// Pixels are passed on as data, which every client accepts.
export function paint(
  name: string,
  w: number,
  h: number,
  draw: (g: CanvasRenderingContext2D) => void,
) {
  const picture = pictures[name]
  const canvas = picture?.canvas ?? canvas2d(w, h)
  const { width, height } = canvas
  const g = canvas.getContext('2d')
  g.roundRect ??= (x, y, rw, rh, r) => {
    g.moveTo(x + r, y)
    g.arcTo(x + rw, y, x + rw, y + rh, r)
    g.arcTo(x + rw, y + rh, x, y + rh, r)
    g.arcTo(x, y + rh, x, y, r)
    g.arcTo(x, y, x + rw, y, r)
    g.closePath()
  }
  if (picture) {
    g.drawImage(picture.image, 0, 0, width, height)
    delete pictures[name]
  } else {
    g.scale(width / w, height / h)
    draw(g)
  }
  const { data } = g.getImageData(0, 0, width, height)
  // Texture rows run from the bottom up.
  const flipped = new Uint8Array(data.length),
    row = width * 4
  for (let y = 0; y < height; y++)
    flipped.set(data.subarray(y * row, (y + 1) * row), (height - 1 - y) * row)
  const map = new T.DataTexture(flipped, width, height)
  map.anisotropy = 2
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map as T.Texture
}
