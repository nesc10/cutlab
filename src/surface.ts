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
  return {
    renderer,
    // Receives the pointer events for the camera controls.
    pointer: canvas as HTMLElement,
    small: matchMedia('(max-width: 800px)').matches,
    size: () => ({ w: container.clientWidth, h: container.clientHeight, ratio: devicePixelRatio }),
    label(name: string) {
      const span = document.createElement('span')
      span.className = name
      container.append(span)
      return span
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
  return new T.CanvasTexture(c) as T.Texture
}
