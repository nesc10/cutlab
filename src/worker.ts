import Module from 'manifold-3d'
import wasm from 'manifold-3d/manifold.wasm?url'
import { buildLesson } from './engine.ts'

const ready = Module({ locateFile: () => wasm }).then((api) => {
  api.setup()
  return api
})
self.onmessage = async ({ data }) => {
  const { food, cut, manual, key } = data
  try {
    const lesson = buildLesson(await ready, food, cut, manual)
    self.postMessage(
      { lesson, key },
      { transfer: lesson.pieces.flatMap((p) => [p.vertices.buffer, p.indices.buffer]) },
    )
  } catch (error) {
    self.postMessage({
      error: error instanceof Error ? error.message : '本次切割未完成，请调整后重试。',
      key,
    })
  }
}
