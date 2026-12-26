import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
mkdirSync('evidence', { recursive: true })
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage()
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 200))
  })
  page.on('pageerror', console.error)
  await page.goto('http://127.0.0.1:5173/')
  const plates = await page.evaluate(async () => {
    const { createViewer } = await import('/src/viewer.ts')
    const { foods } = await import('/src/produce.ts')
    const { methods } = await import('/src/catalog.ts')
    const { guides } = await import('/src/settings.ts')
    const { unpackLesson } = await import('/src/lessonFile.ts')
    const area = document.createElement('div')
    area.style.cssText = 'position:fixed;top:0;left:0;width:332px;height:238px'
    document.body.append(area)
    const viewer = await createViewer(area)
    const sheet = document.createElement('canvas')
    sheet.width = 332 * 4
    sheet.height = 238 * 4
    const ctx = sheet.getContext('2d'),
      photos = []
    let i = 0
    for (const f of foods)
      for (const c of f.cuts) {
        const l = await unpackLesson(
          await (await fetch('/lessons/' + f.id + '-' + c + '.bin')).arrayBuffer(),
        )
        viewer.load(l, f)
        if (i % 16 === 0) {
          ctx.fillStyle = '#f6f4ef'
          ctx.fillRect(0, 0, sheet.width, sheet.height)
        }
        const x = (i % 4) * 332,
          y = Math.floor((i % 16) / 4) * 238
        viewer.draw(l.duration, guides, 'live', 0)
        ctx.drawImage(area.querySelector('canvas'), x, y)
        ctx.font = '14px sans-serif'
        ctx.fillStyle = '#111'
        ctx.fillText(f.name + ' ' + methods[c].name + ' ' + l.results.length, x + 10, y + 17)
        i++
        if (i % 16 === 0) photos.push(sheet.toDataURL('image/jpeg', 0.92).split(',')[1])
      }
    if (i % 16) photos.push(sheet.toDataURL('image/jpeg', 0.92).split(',')[1])
    viewer.dispose()
    return photos
  })
  plates.forEach((data, i) =>
    writeFileSync('evidence/gallery-' + (i + 1) + '.jpg', Buffer.from(data, 'base64')),
  )
} finally {
  await browser.close()
}
