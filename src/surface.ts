// Website implementation. The WeChat build replaces this module.
import * as T from 'three'

export const rendererOptions = {
  alpha: true,
  antialias: true,
  powerPreference: 'high-performance',
} as const

export async function createSurface(container: HTMLElement) {
  const renderer = new T.WebGLRenderer(rendererOptions)
  const canvas = renderer.domElement
  container.append(canvas)
  let observer: ResizeObserver
  const small = matchMedia('(max-width: 800px)').matches
  return {
    renderer,
    meter: undefined as ((now?: number) => void) | undefined,
    // Receives the pointer events for the camera controls.
    pointer: canvas as HTMLElement,
    small,
    size: () => ({
      w: container.clientWidth,
      h: container.clientHeight,
      ratio: Math.min(devicePixelRatio, small ? 1.6 : 2),
    }),
    label(name: string) {
      const span = document.createElement('span')
      span.className = name
      container.append(span)
      return span
    },
    checkSize() {
      // ResizeObserver also covers layout-only changes on the web.
    },
    onResize(resize: () => void) {
      observer = new ResizeObserver(resize)
      observer.observe(container)
    },
    dispose() {
      observer.disconnect()
      container.replaceChildren()
    },
  }
}

export function paint(
  _name: string,
  w: number,
  h: number,
  draw: (g: CanvasRenderingContext2D) => void,
) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!)
  const map = new T.CanvasTexture(c)
  map.anisotropy = 8
  return map as T.Texture
}
