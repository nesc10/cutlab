// Paint the detailed surfaces once and save them for WeChat, where painting takes too long.
// Run again after changing board() or cleaver() in src/objects.ts.
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const server = await createServer({ server: { host: '127.0.0.1', port: 5198 }, logLevel: 'error' })
await server.listen()
const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  await page.route('**/blank', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<body></body>' }),
  )
  await page.goto('http://127.0.0.1:5198/blank')
  const pictures = await page.evaluate(async () => {
    const { board, cleaver } = await import('/src/objects.ts')
    const found = {}
    for (const group of [board(), cleaver()])
      group.traverse(({ material }) => {
        for (const { map } of [material ?? []].flat())
          if (['board', 'blade', 'handle'].includes(map?.name)) found[map.name] = map.image
      })
    return Object.fromEntries(
      Object.entries(found).map(([name, image]) => {
        const scale = Math.min(1, 1365 / image.width)
        const canvas = document.createElement('canvas')
        canvas.width = Math.floor(image.width * scale)
        canvas.height = Math.floor(image.height * scale)
        const g = canvas.getContext('2d')
        g.imageSmoothingQuality = 'high'
        g.drawImage(image, 0, 0, canvas.width, canvas.height)
        return [name, canvas.toDataURL('image/jpeg', 0.62).split(',')[1]]
      }),
    )
  })
  mkdirSync('wechat/textures', { recursive: true })
  for (const [name, data] of Object.entries(pictures))
    writeFileSync('wechat/textures/' + name + '.jpg', Buffer.from(data, 'base64'))
  console.log(Object.keys(pictures))
} finally {
  await browser.close()
  await server.close()
}
