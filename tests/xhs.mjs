// Exercise the built Xiaohongshu package in a phone-sized browser that enforces the container rules.
// Usage: node --experimental-strip-types tests/xhs.mjs [shard] [shards]   ENGINE=webkit for Safari.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname } from 'node:path'
import * as playwright from 'playwright'
import { methods } from '../src/catalog.ts'
import { foods } from '../src/produce.ts'

const [shard = 0, shards = 1] = process.argv.slice(2).map(Number)
const root = new URL('../dist-xhs', import.meta.url).pathname
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.webp': 'image/webp',
}
const requested = new Set()
const server = createServer((req, res) => {
  const path = new URL(req.url, 'http://x').pathname
  requested.add(path)
  res.setHeader('content-type', types[extname(path)] ?? 'text/html')
  res.setHeader(
    'content-security-policy',
    "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'none'; worker-src 'none'; frame-src 'none'; form-action 'none'",
  )
  try {
    res.end(readFileSync(root + (path === '/' ? '/index.html' : path)))
  } catch {
    res.writeHead(404).end()
  }
}).listen(0, '127.0.0.1')
await new Promise((ready) => server.once('listening', ready))
const engine = process.env.ENGINE || 'chromium'
const browser = await playwright[engine].launch({
  args: engine === 'chromium' ? ['--enable-unsafe-swiftshader'] : [],
})
const dir = 'evidence/xhs-' + engine
mkdirSync(dir, { recursive: true })
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    hasTouch: true,
  })
  await context.addInitScript(() => {
    for (const name of [
      'WebAssembly',
      'Worker',
      'SharedWorker',
      'fetch',
      'XMLHttpRequest',
      'WebSocket',
      'EventSource',
    ])
      Object.defineProperty(window, name, { value: undefined })
    window.open = window.prompt = () => {
      throw Error('blocked window call')
    }
    // Values reported by the official simulator (0.2.0) for a full-screen tool.
    window.xhs = {
      miniTool: {
        getWindowInfo: async () => ({
          windowHeight: innerHeight,
          safeArea: { top: 44, bottom: innerHeight - 21 },
          menuButtons: { capsule: { left: innerWidth - 101, top: 52, bottom: 85 } },
        }),
        onWindowResize() {},
      },
    }
  })
  const page = await context.newPage()
  page.setDefaultTimeout(20000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 240)))
  await page.goto('http://127.0.0.1:' + server.address().port + '/')
  const ready = async () => {
    await page.waitForFunction(
      () => +document.querySelector('.track input')?.max > 0 && !document.querySelector('.loading'),
    )
    await page.waitForTimeout(80)
  }
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  // Nothing to tap may sit under the status bar, the menu buttons or the home bar.
  const uncovered = async (what) =>
    assert.deepEqual(
      await page.evaluate(() =>
        [...document.querySelectorAll('button, input, select')]
          .map((e) => [e, e.getBoundingClientRect()])
          .filter(([e, r]) => r.width && e.checkVisibility() && r.bottom > 0 && r.top < innerHeight)
          .filter(
            ([e, r]) =>
              r.top < 44 ||
              (r.top < 85 && r.right > innerWidth - 101) ||
              (e.closest('.player') && r.bottom > innerHeight - 21),
          )
          .map(([e]) => e.getAttribute('aria-label') || e.textContent),
      ),
      [],
      what,
    )
  await ready()
  assert.equal(await page.locator('canvas').count(), 1)
  assert.equal(await page.locator('a').count(), 0)
  assert.equal(await page.getByRole('button', { name: '复制课程链接' }).count(), 0)
  if (shard === 0) {
    await page.screenshot({ path: dir + '/home.png' })
    await uncovered('lesson')
    await page.locator('.scene-actions button').last().click()
    await page.waitForTimeout(300)
    await uncovered('full view')
    await page.screenshot({ path: dir + '/immersive.png' })
    await page.locator('.scene-actions button').last().click()
    await page.locator('.mobile-select button').first().click()
    await uncovered('picker')
    await page.locator('dialog header button').click()
    await click('下一刀')
    await page.screenshot({ path: dir + '/stroke.png' })
    const before = await page.locator('.scene').screenshot()
    const box = await page.locator('canvas').boundingBox()
    await page.mouse.move(box.x + 200, box.y + 200)
    await page.mouse.down()
    await page.mouse.move(box.x + 90, box.y + 160, { steps: 5 })
    await page.mouse.up()
    assert.ok(!before.equals(await page.locator('.scene').screenshot()), 'drag rotates the scene')
    await click('播放')
    await page.waitForTimeout(700)
    await click('暂停')
    assert.ok(+(await page.locator('.track input').inputValue()) > 2.8)
    await click('收藏课程')
    await page.reload()
    await ready()
    await page.getByRole('button', { name: '我的收藏' }).click()
    assert.equal(await page.locator('.matches button').count(), 1)
    await page.screenshot({ path: dir + '/saved.png' })
    await click('关闭')
    await page.locator('.mobile-select button').first().click()
    await page.screenshot({ path: dir + '/library.png' })
    await page.locator('dialog .food').filter({ hasText: '南瓜' }).click()
    await ready()
    await click('整个')
    await ready()
    await page.locator('.step').last().click()
    await page.screenshot({ path: dir + '/pumpkin.png', fullPage: true })
    await click('自由实验')
    await ready()
    for (const turn of ['90°', '120°']) {
      await click(turn)
      await click('执行切割')
      await ready()
    }
    await page.getByText('已执行 2 刀').waitFor()
    await click('撤销')
    await ready()
    await page.getByText('已执行 1 刀').waitFor()
    await page.screenshot({ path: dir + '/lab.png' })
    await click('刀工课堂')
    await ready()
  }
  const lessons = foods
    .flatMap((f) => f.cuts.map((c) => [f, c]))
    .filter((_, i) => i % shards === shard)
  let slowest = ['', 0]
  for (const [f, c] of lessons) {
    const wait = await page.evaluate(
      async ({ food, name }) => {
        const frame = () => new Promise(requestAnimationFrame)
        const read = (s) => document.querySelector(s)
        const all = (s) => [...document.querySelectorAll(s)]
        async function ready() {
          await frame()
          const end = performance.now() + 20000
          while (read('.loading') || !read('.step.now')) {
            if (performance.now() > end || read('[role=alert]'))
              throw Error(food + ' ' + name + ' did not load')
            await frame()
          }
          await frame()
        }
        const [ingredient, form] = food.split('·')
        all('.left .food')
          .find((b) => b.querySelector('span').firstChild.textContent === ingredient)
          .click()
        await ready()
        if (form)
          all('.forms button')
            .find((b) => b.textContent === form)
            .click()
        await ready()
        read('.cut-section .link').click()
        await frame()
        const start = performance.now()
        all('dialog .chips button')
          .find((b) => b.textContent === name)
          .click()
        await ready()
        const wait = performance.now() - start
        all('.step').at(-1).click()
        await frame()
        const track = read('.track input')
        if (read('h1').textContent !== name || Math.abs(+track.value - track.max) > 0.011)
          throw Error(food + ' ' + name + ' result')
        if (document.documentElement.scrollWidth > innerWidth)
          throw Error(food + ' ' + name + ' overflows')
        return wait
      },
      { food: f.name, name: methods[c].name },
    )
    if (wait > slowest[1]) slowest = [f.id + '-' + c, Math.round(wait)]
  }
  assert.deepEqual(errors, [])
  for (const path of requested)
    assert.match(path, /^\/$|^\/app\.(js|css)$|^\/produce\/\w+\.webp$|^\/favicon\.ico$/)
  console.log(engine, lessons.length, 'lessons, slowest', ...slowest)
} finally {
  await browser.close()
  server.close()
}
