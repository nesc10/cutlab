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
    ['青椒', '纵切椒丝', 14],
    ['冬瓜·整个', '切丁', 12],
    ['南瓜·整个', '切段', 9],
    ['南瓜·单片', '切丁', 6],
    ['小葱', '切段', 7],
    ['胡萝卜', '滚刀块', 20],
    ['莲藕', '圆片', 9],
    ['土豆', '切丁', 15],
    ['杏鲍菇', '纵切长片', 7],
    ['大白菜·单叶', '宽叶切块', 6],
    ['大白菜·半颗', '留根切块', 7],
    ['大白菜·整颗', '对半切', 4],
    ['牛外脊', '横切肉条', 6],
  ]) {
    const [ingredient, form] = f.split('·')
    await p.locator('.left .food').filter({ hasText: ingredient }).click()
    if (form) await p.locator('.forms').getByRole('button', { name: form, exact: true }).click()
    await p.locator('.cut-section').getByRole('button', { name: method, exact: true }).click()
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
