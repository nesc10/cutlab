import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdirSync } from 'node:fs'
mkdirSync('evidence', { recursive: true })
const fps = 18
const chromiumApp = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
const encoder = spawn(
  'ffmpeg',
  [
    '-hide_banner',
    '-loglevel',
    'error',
    '-y',
    '-f',
    'image2pipe',
    '-framerate',
    String(fps),
    '-i',
    'pipe:0',
    '-vcodec',
    'libx264',
    '-pix_fmt',
    'yuv420p',
    '-crf',
    '19',
    '-movflags',
    '+faststart',
    'evidence/cutlab.mp4',
  ],
  { stdio: ['pipe', 'ignore', 'inherit'] },
)
const done = once(encoder, 'exit')
try {
  const p = await chromiumApp.newPage({ viewport: { width: 1360, height: 850 } })
  await p.goto(process.env.CUTLAB_URL || 'http://127.0.0.1:5173/')
  await p.waitForSelector('.canvas canvas')
  for (const [f, method, seconds] of [
    [0, '滚刀块', 20],
    [2, '圆片', 9],
    [1, '切丁', 15],
  ]) {
    await p.locator('.food').nth(f).click()
    await p.locator('.chips button').filter({ hasText: method }).first().click()
    await p.waitForFunction(
      () => document.querySelector('.track input').max > 0 && !document.querySelector('.loading'),
    )
    await p.waitForTimeout(250)
    console.log('Recording', method)
    const slider = p.locator('.track input')
    for (let i = 0; i < (seconds + 1) * fps; i++) {
      await slider.evaluate(
        async (e, fraction) => {
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(
            e,
            String(Math.min(fraction, 1) * Number(e.max)),
          )
          e.dispatchEvent(new Event('input', { bubbles: true }))
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
        },
        i / (seconds * fps),
      )
      const jpg = await p.screenshot({ type: 'jpeg', quality: 92 })
      if (!encoder.stdin.write(jpg)) await once(encoder.stdin, 'drain')
    }
  }
} finally {
  encoder.stdin.end()
  await chromiumApp.close()
  if ((await done)[0]) throw Error('Encoding failed')
}
