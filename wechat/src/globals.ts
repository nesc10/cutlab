// Browser globals that the shared source and Three.js expect and mini programs lack.
export const performance = { now: () => Date.now() }

export class AbortController {
  signal = { aborted: false }
  abort() {
    this.signal.aborted = true
  }
}

// Frames are tied to a canvas here. Until one exists, a timer stands in.
let canvas
export const setFrameSource = (node) => {
  canvas = node
}
export const requestAnimationFrame = (callback) =>
  canvas
    ? canvas.requestAnimationFrame(() => callback(Date.now()))
    : setTimeout(() => callback(Date.now()), 16)
export const cancelAnimationFrame = (id) =>
  canvas ? canvas.cancelAnimationFrame(id) : clearTimeout(id)
