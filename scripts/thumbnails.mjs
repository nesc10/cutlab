import { chromium } from 'playwright'
import { writeFileSync } from 'node:fs'
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage()
  page.on('pageerror', console.error)
  await page.goto('http://127.0.0.1:5173/tests/thumbnail.html')
  await page.waitForFunction(() => !!window.photos)
  const photos = await page.evaluate(() => window.photos())
  for (const [id, photo] of Object.entries(photos))
    writeFileSync('public/produce/' + id + '.webp', Buffer.from(photo, 'base64'))
} finally {
  await browser.close()
}
