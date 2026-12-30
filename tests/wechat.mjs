// Run the built mini program in a phone-sized browser. See wechat/host.js for what this covers.
// Usage: node --experimental-strip-types tests/wechat.mjs [shard] [shards]   ENGINE=webkit for Safari.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, readdirSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname } from 'node:path'
import * as playwright from 'playwright'
import { methods } from '../src/catalog.ts'
import { foods } from '../src/produce.ts'

const [shard = 0, shards = 1] = process.argv.slice(2).map(Number)
const at = (path) => new URL('../' + path, import.meta.url).pathname
const built = at('dist-wechat/')
const hidden =
  'require,module,exports,globalThis,wx,App,Page,Component,getApp,getCurrentPages,WXWebAssembly,window,document,self,global,frames,location,navigator,localStorage,history,fetch,XMLHttpRequest,WebAssembly,Worker,performance,requestAnimationFrame,cancelAnimationFrame,ResizeObserver,AbortController,TextDecoder,Blob,matchMedia,OffscreenCanvas,HTMLElement,HTMLCanvasElement,HTMLImageElement,HTMLVideoElement,ImageData,Image,ImageBitmap,createImageBitmap,VideoFrame,WebGLRenderingContext,WebGL2RenderingContext,XRWebGLBinding,XRWebGLLayer,importScripts,process,MessageChannel,structuredClone,queueMicrotask,URL,URLSearchParams,crypto,atob,btoa'
const scripts = readdirSync(built, { recursive: true })
  .filter((f) => f.endsWith('.js'))
  .map(
    (f) =>
      `define(${JSON.stringify(f)}, function (${hidden}) {\n${readFileSync(built + f, 'utf8')}\n});`,
  )
const builtCode = scripts.join('\n')
const hasInterstitial = builtCode.includes('createInterstitialAd')
const hasRewarded = builtCode.includes('createRewardedVideoAd')
const types = {
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.webp': 'image/webp',
  '.html': 'text/html',
}
const server = createServer((req, res) => {
  const path = new URL(req.url, 'http://x').pathname
  res.setHeader(
    'content-type',
    types[extname(path)] ?? (path === '/' ? 'text/html' : 'application/octet-stream'),
  )
  // No runtime code generation, as in the client.
  res.setHeader('content-security-policy', "script-src 'self' 'wasm-unsafe-eval'")
  if (path.endsWith('.br')) res.setHeader('content-encoding', 'br')
  try {
    if (path === '/') res.end(readFileSync(at('tests/wechat/index.html')))
    else if (path === '/package.js') res.end(scripts.join('\n') + '\nstart()')
    else if (path === '/compiled/style.js')
      // wcsc leaves a placeholder for the developer tools to fill in.
      res.end(readFileSync(at('.engine/wechat/style.js'), 'utf8').replace('\n%s\n', '\n'))
    else if (path.startsWith('/compiled/'))
      res.end(readFileSync(at('.engine/wechat/' + path.slice(10))))
    else if (path.startsWith('/host.')) res.end(readFileSync(at('tests/wechat' + path)))
    else res.end(readFileSync(built + path))
  } catch {
    res.removeHeader('content-encoding')
    res.writeHead(404).end()
  }
}).listen(0, '127.0.0.1')
await new Promise((ready) => server.once('listening', ready))
const engine = process.env.ENGINE || 'chromium'
const browser = await playwright[engine].launch({
  args: engine === 'chromium' ? ['--enable-unsafe-swiftshader'] : [],
})
const dir = 'evidence/wechat-' + engine
mkdirSync(dir, { recursive: true })
let page
async function run() {
  const address = 'http://127.0.0.1:' + server.address().port + '/'
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
  })
  await context.addInitScript(() => {
    const realNow = Date.now.bind(Date)
    window.__clockOffset = 0
    Date.now = () => realNow() + window.__clockOffset
  })
  page = await context.newPage()
  page.setDefaultTimeout(20000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.stack.slice(0, 600)))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 400)))
  if (process.env.PROFILE) {
    const { profile } = await import('./profile.mjs')
    await profile(page, address)
    assert.deepEqual(errors, [])
    return
  }
  await page.goto(address)
  const ready = async () => {
    await page
      .waitForFunction(
        () =>
          +document.querySelector('.track .range input')?.max > 0 &&
          !document.querySelector('.loading') &&
          document.querySelector('.step.now'),
        undefined,
        { timeout: 20000 },
      )
      .catch((e) => {
        throw Error(errors.join('\n') || e.message)
      })
    await page.waitForTimeout(80)
  }
  // Starting the cutting engine and cutting take a while, so the progress bar is awaited.
  const settled = async () => {
    await page.waitForTimeout(100)
    await page.locator('.loading').waitFor({ state: 'detached' })
    await page.waitForTimeout(80)
  }
  const button = (name) =>
    page
      .locator('.h5-button')
      .filter({ hasText: new RegExp('^' + name + '$') })
      .filter({ visible: true })
      .first()
  // The page is updated asynchronously, so counts are awaited.
  const count = async (selector, wanted, what) => {
    const end = Date.now() + 3000
    while ((await page.locator(selector).count()) !== wanted) {
      assert.ok(Date.now() < end, what)
      await page.waitForTimeout(30)
    }
  }
  await ready()
  if (shard === 0) {
    assert.deepEqual(await page.evaluate(() => calls.filter(([type]) => type === 'package')), [])
    assert.equal(await page.locator('.left .food').count(), 0)
    const meter = page.locator('.dev-fps')
    assert.equal(await meter.count(), 0, 'no FPS label in release')
    const nav = await page.locator('.h5-nav').boundingBox()
    assert.ok(Math.abs(nav.x + nav.width / 2 - 390 / 2) < 1, 'the header tabs are centred')
    await count('.banner .tip', 1, 'the tip fills the banner space without an ad')
    const checkTipPadding = async (what) => {
      const box = await page.locator('.banner .tip').boundingBox()
      const leftIcon = await page.locator('.banner .tip .h5-svg').first().boundingBox()
      const rightIcon = await page.locator('.banner .tip .h5-svg').last().boundingBox()
      const leftPad = leftIcon.x - box.x
      const rightPad = box.x + box.width - (rightIcon.x + rightIcon.width)
      assert.ok(
        Math.abs(leftPad - 14) < 1.5 && Math.abs(rightPad - 14) < 1.5,
        `${what}: uneven tip padding (left=${leftPad.toFixed(1)}, right=${rightPad.toFixed(1)})`,
      )
    }
    await checkTipPadding('home tip')
    await page.screenshot({ path: dir + '/home.png' })
    // Only a build with BANNER_UNIT or TEMPLATE_UNIT renders an ad. Events are dispatched by hand.
    const ad = page.locator('.banner wx-ad')
    const customAd = page.locator('.banner wx-ad-custom')
    if (await customAd.count()) {
      assert.equal(await ad.count(), 0, 'template ad replaces the standard banner')
      for (const [event, tips] of [
        ['load', 0],
        ['error', 1],
      ]) {
        await customAd.dispatchEvent(event)
        await count('.banner .tip', tips, 'the tip after the template ad event ' + event)
        await count('.banner wx-ad-custom', 1, 'the template ad stays in place')
      }
    } else if (await ad.count()) {
      assert.equal(
        await ad.getAttribute('ad-intervals'),
        '30',
        'banner auto-refresh interval is 30 seconds',
      )
      for (const [event, tips] of [
        ['load', 0],
        ['close', 1],
        ['load', 0],
        ['error', 1],
      ]) {
        await ad.dispatchEvent(event)
        await count('.banner .tip', tips, 'the tip after the ad event ' + event)
        await count('.banner wx-ad', 1, 'the ad stays in place')
      }
    }
    const library = () => page.locator('.mobile-select .h5-button').first().click()
    const favoriteBtn = () => page.locator('.top-right .h5-button').first()
    const filter = button('我的收藏')
    const chooseFood = async (name) => {
      await library()
      await page.locator('.drawer .food').filter({ hasText: name }).click()
      await page.locator('.mobile-select').filter({ hasText: name }).waitFor()
      await ready()
    }
    const loads = () =>
      page.evaluate(() =>
        calls.filter(([type]) => ['read', 'package', 'decompress'].includes(type)),
      )
    const builtApp = JSON.parse(readFileSync(built + 'app.json', 'utf8'))
    assert.equal(
      builtApp.subPackages.length,
      7,
      'foods are grouped into six subpackages plus engine',
    )
    assert.deepEqual(builtApp.preloadRule?.['pages/index/index'], {
      network: 'all',
      packages: ['engine', 'foods/roots', 'foods/meatAlliums'],
    })
    // Empty favorites in the library drawer and no per-row stars inside the list.
    await library()
    assert.equal(await page.locator('.drawer .favorite').count(), 0, 'no star inside food rows')
    await filter.click()
    await page.getByText(/还没有收藏/).waitFor()
    await filter.click()
    await page.locator('.dialog-layer').click({ position: { x: 5, y: 5 } })
    // Favorite the current ingredient from the top-right button without triggering downloads.
    await favoriteBtn().click()
    await count('.top-right .h5-button.pressed', 1, 'current ingredient favorited in top-right')
    assert.deepEqual(await page.evaluate(() => calls.filter(([t]) => t === 'package')), [])
    const potato = '/user/cutlab-potato.bin'
    await chooseFood('土豆')
    await page.waitForFunction(
      (path) => calls.some(([t, p]) => t === 'saved' && p === path),
      potato,
    )
    const rootDownloads = await page.evaluate(() => calls.filter(([t]) => t === 'package'))
    assert.deepEqual(rootDownloads, [['package', './foods/roots/ready.js']])
    await favoriteBtn().click()
    await count('.top-right .h5-button.pressed', 1, 'second ingredient favorited')
    await chooseFood('莲藕')
    assert.deepEqual(
      await page.evaluate(() => calls.filter(([t]) => t === 'package')),
      rootDownloads,
      'foods in the same grouped subpackage share one download',
    )
    const firstLoads = await loads()
    await chooseFood('土豆')
    await chooseFood('胡萝卜')
    assert.deepEqual(await loads(), firstLoads, 'recent foods and opening stay in memory')

    await page.reload()
    await ready()
    await count('.top-right .h5-button.pressed', 1, 'favorite survives a restart')
    // Switching forms of the same ingredient keeps the favorite state.
    await button('半根').click()
    await ready()
    await count('.top-right .h5-button.pressed', 1, 'favorite shared across forms')
    await library()
    await filter.click()
    await count('.drawer .food', 2, 'favorites filter lists both saved ingredients')
    await page.screenshot({ path: dir + '/favorites.png' })
    await page.locator('.drawer .choose .h5-select').evaluate((e) => e.choose(2))
    await count('.drawer .food', 0, 'category and favorites combine')
    await page.locator('.drawer .choose .h5-select').evaluate((e) => e.choose(0))
    await page.locator('.drawer input').fill('土豆')
    await count('.drawer .food', 1, 'search within favorites')
    await page.locator('.drawer .food').click()
    await ready()
    // Unfavoriting persists; failed storage writes keep the star and show a toast.
    await page.evaluate(() => (window.full = true))
    await favoriteBtn().click()
    await page.waitForFunction(() => calls.some(([t]) => t === 'toast'))
    await count('.top-right .h5-button.pressed', 1, 'failed writes keep the star')
    await page.evaluate(() => (window.full = false))
    await favoriteBtn().click()
    await count('.top-right .h5-button.pressed', 0, 'unfavoriting clears the star')
    await page.reload()
    await ready()
    await library()
    await filter.click()
    await count('.drawer .food', 1, 'removing a favorite persists')
    await page.locator('.dialog-layer').click({ position: { x: 5, y: 5 } })
    await favoriteBtn().click()
    await count('.top-right .h5-button.pressed', 0, 'last favorite cleared')
    await library()
    await filter.click()
    await page.getByText(/还没有收藏/).waitFor()
    await page.locator('.dialog-layer').click({ position: { x: 5, y: 5 } })

    await page.reload()
    await ready()
    await page.evaluate(() => (window.offline = true))
    await chooseFood('土豆')
    await page.locator('.mobile-select .h5-button').nth(1).click()
    await button('切丁').click()
    await ready()
    assert.equal(await page.locator('.h5-h1').innerText(), '切丁')
    assert.deepEqual(
      await loads(),
      [
        ['decompress', '/opening.br'],
        ['read', potato],
      ],
      'a restart needs no subpackage or decompression for the saved form',
    )

    await page.evaluate(
      (filePath) =>
        new Promise((success, fail) =>
          wx
            .getFileSystemManager()
            .writeFile({ filePath, data: new ArrayBuffer(8), success, fail }),
        ),
      potato,
    )
    await page.goto(address + '?food=potato&cut=dice')
    await ready()
    assert.deepEqual(
      await loads(),
      [
        ['read', potato],
        ['package', './foods/roots/ready.js'],
        ['decompress', '/foods/roots/potato.br'],
      ],
      'an invalid copy falls back to the current grouped package',
    )
    await page.evaluate(() => (window.full = true))
    await button('半个').click()
    await page.locator('.mobile-select').filter({ hasText: '土豆·半个' }).waitFor()
    await ready()
    assert.deepEqual((await loads()).at(-1), ['decompress', '/foods/roots/potatoHalf.br'])
    await page.goto(address + '?testVersion=trial')
    await ready()
    assert.equal(await meter.count(), 0, 'no FPS label in trial')
    await page.goto(address + '?testVersion=develop')
    await ready()
    assert.equal(await meter.innerText(), 'FPS · 已暂停')
    const underline = await page
      .locator('.tabs .active')
      .evaluate((e) => getComputedStyle(e, ':after').height)
    assert.ok(parseFloat(underline) > 0, 'the chosen tab is underlined')
    const scene = () => page.locator('.scene').screenshot()
    const move = page.locator('.transport .h5-button')
    await move.nth(4).click()
    await page.waitForTimeout(150)
    await page.screenshot({ path: dir + '/stroke.png' })
    const before = await scene()
    const box = await page.locator('wx-canvas').boundingBox()
    await page.mouse.move(box.x + 200, box.y + 200)
    await page.mouse.down()
    await page.mouse.move(box.x + 90, box.y + 160, { steps: 5 })
    await page.mouse.up()
    await page.waitForTimeout(150)
    assert.ok(!before.equals(await scene()), 'drag rotates the scene')
    const progress = page.locator('.track .range input')
    await move.nth(2).click()
    await page.waitForFunction(() =>
      /播放 [1-9]\d* · 绘制 [1-9]\d*/.test(document.querySelector('.dev-fps')?.textContent),
    )
    await page.screenshot({ path: dir + '/fps.png' })
    await page.evaluate(() => window.page.onHide())
    await page.waitForTimeout(150)
    assert.equal(await meter.innerText(), 'FPS · 已暂停')
    const paused = await page.evaluate(() => window.stats.frames)
    assert.ok(paused > 0, 'playback uses canvas frames')
    await page.waitForTimeout(300)
    assert.equal(await page.evaluate(() => window.stats.frames), paused, 'background stops frames')
    await page.evaluate(() => window.page.onShow())
    await page.waitForFunction((n) => window.stats.frames > n, paused)
    await page.waitForFunction(() =>
      document.querySelector('.dev-fps')?.textContent.includes('播放'),
    )
    await move.nth(2).click()
    await page.getByText('FPS · 已暂停').waitFor()
    assert.ok(+(await progress.inputValue()) > 2.8, 'playback advances')
    await page.locator('.speed .h5-select').evaluate((e) => e.choose(4))
    await page.waitForTimeout(100)
    assert.match(await page.locator('.speed').innerText(), /2×/)
    await page.locator('.camera').click()
    await button('俯视图').click()
    await page.waitForTimeout(150)
    await page.screenshot({ path: dir + '/top.png' })
    await page.locator('.scene-actions .icon').first().click()
    const guide = page.locator('.guides .h5-label').filter({ hasText: '切割面' })
    await guide.locator('.checked').waitFor()
    await guide.click()
    await guide.locator('.checked').waitFor({ state: 'detached' })
    await page.screenshot({ path: dir + '/guides.png' })
    await button('恢复默认').click()
    await page.locator('.method').click()
    await count('.guides', 0, 'a tap elsewhere closes the menu')
    // Full view changes the canvas size without a window resize.
    const height = () => page.locator('wx-canvas canvas').evaluate((c) => c.height)
    const small = await height()
    await page.locator('.scene-actions .icon').last().click()
    await page.waitForTimeout(400)
    assert.ok((await height()) > small, 'full view enlarges the drawing buffer')
    await page.screenshot({ path: dir + '/immersive.png' })
    await page.locator('.scene-actions .icon').last().click()
    await page.waitForTimeout(300)
    await page.locator('.top-right .h5-button').last().click()
    await count('.h5-dialog', 1, 'help opens')
    await page.locator('.dialog-layer').click({ position: { x: 5, y: 5 } })
    await count('.h5-dialog', 0, 'a tap outside closes the dialog')
    await page.locator('.mobile-select .h5-button').first().click()
    await page.waitForTimeout(200)
    await page.screenshot({ path: dir + '/library.png' })
    await page.locator('.h5-dialog input').fill('南瓜')
    await page.locator('.h5-dialog .food').click()
    await ready()
    await button('整个').click()
    await ready()
    await button('要点提示').click()
    await page.locator('.notes .h5-a').first().click()
    assert.match((await page.evaluate(() => window.calls)).at(-1)[1], /^https:/)
    await button('刀法步骤').click()
    await page.locator('.step').last().click()
    await page.waitForTimeout(150)
    await checkTipPadding('short pumpkin tip')
    await page.screenshot({ path: dir + '/pumpkin.png', fullPage: true })
    await button('自由实验').click()
    await page.locator('.lab').waitFor()
    await settled()
    const slideToEnd = (i) =>
      page
        .locator('.lab .range input')
        .nth(i)
        .evaluate((e) => {
          e.value = e.max
          e.dispatchEvent(new Event('input', { bubbles: true }))
        })
    // Square cuts, so that the far end is certainly gone after the first one.
    await slideToEnd(0)
    for (const turn of ['90°', '120°']) {
      await button(turn).click()
      await page.locator('.lab .primary').click()
      await settled()
    }
    assert.match(await page.locator('.lab').innerText(), /已执行 2 刀/)
    await button('撤销').click()
    await settled()
    assert.match(await page.locator('.lab').innerText(), /已执行 1 刀/)
    await slideToEnd(2)
    await page.locator('.lab .alert').waitFor()
    await page.screenshot({ path: dir + '/lab.png', fullPage: true })
    const shared = await page.evaluate(() => window.page.onShareAppMessage({}))
    assert.equal(shared.path, '/pages/index/index?food=pumpkinWhole&lab=1')
    await page.goto(address + shared.path.replace(/^[^?]*/, ''))
    await page.locator('.lab').waitFor()
    assert.match(await page.locator('.mobile-select').innerText(), /南瓜·整个/)
    await button('刀工课堂').click()
    await ready()

    // Interstitial ad throttling: launch delay, switch cadence, form toggles, cooldown, errors & cap.
    await page.goto(address)
    await ready()
    const adCalls = (type) => page.evaluate((t) => calls.filter(([k]) => k === t).length, type)
    if (hasInterstitial) {
      // Three ingredient switches before the 30s launch delay must not show an interstitial.
      for (const name of ['土豆', '莲藕', '黄瓜']) await chooseFood(name)
      assert.equal(await adCalls('interstitial:show'), 0, 'no interstitial before launch delay')
      // After 30s, toggling forms on the same ingredient must not count as switching ingredients.
      await page.evaluate(() => (window.__clockOffset += 35_000))
      for (const form of ['半根', '整根', '半根']) {
        await button(form).click()
        await ready()
      }
      assert.equal(
        await adCalls('interstitial:show'),
        0,
        'form toggles do not trigger interstitial',
      )
      // Next 3 genuine ingredient switches (total 6) trigger the first interstitial.
      for (const name of ['土豆', '莲藕', '胡萝卜']) await chooseFood(name)
      await page.waitForFunction(
        () => calls.filter(([k]) => k === 'interstitial:show').length === 1,
      )
      assert.equal(await adCalls('interstitial:create'), 1, 'single interstitial instance')
      // Three more switches during the 3-minute cooldown must not trigger another show.
      for (const name of ['土豆', '莲藕', '黄瓜']) await chooseFood(name)
      await page.waitForTimeout(80)
      assert.equal(await adCalls('interstitial:show'), 1, 'cooldown blocks immediate repeat')
      // After cooldown, a failed show must not throw or consume the session cap.
      await page.evaluate(() => {
        window.__clockOffset += 185_000
        window.interstitialFail = true
      })
      for (const name of ['土豆', '莲藕', '胡萝卜']) await chooseFood(name)
      await page.waitForFunction(
        () => calls.filter(([k]) => k === 'interstitial:error').length === 1,
      )
      assert.equal(await adCalls('interstitial:show'), 1, 'failed show does not count toward cap')
      // Recovering allows the second (final) interstitial in this session.
      await page.evaluate(() => (window.interstitialFail = false))
      for (const name of ['土豆', '莲藕', '黄瓜']) await chooseFood(name)
      await page.waitForFunction(
        () => calls.filter(([k]) => k === 'interstitial:show').length === 2,
      )
      // Even after another cooldown, the session cap of 2 prevents a third show.
      await page.evaluate(() => (window.__clockOffset += 185_000))
      for (const name of ['土豆', '莲藕', '胡萝卜']) await chooseFood(name)
      await page.waitForTimeout(80)
      assert.equal(await adCalls('interstitial:show'), 2, 'session cap stops at 2 interstitials')
      assert.equal(await adCalls('interstitial:create'), 1, 'interstitial singleton reused')
    } else {
      assert.equal(await adCalls('interstitial:create'), 0, 'no interstitial without unit id')
    }

    // Rewarded video ad gating in lab mode (or completely ungated when REWARDED_UNIT is empty).
    await page.evaluate(() => {
      localStorage.removeItem('cutlab.labTrial')
      localStorage.removeItem('cutlab.labUnlockDay')
    })
    await page.goto(address + '?lab=1')
    await page.locator('.lab').waitFor()
    await settled()
    if (hasRewarded) {
      assert.equal(await page.locator('.lab-quota').innerText(), '今日还可免费试切 2 刀')
      await page.locator('.lab .primary').click()
      await settled()
      assert.match(await page.locator('.lab').innerText(), /已执行 1 刀/)
      assert.equal(await page.locator('.lab-quota').innerText(), '今日还可免费试切 1 刀')
      await page.locator('.lab .primary').click()
      await settled()
      assert.match(await page.locator('.lab').innerText(), /已执行 2 刀/)
      assert.equal(
        await page.locator('.lab-quota').innerText(),
        '今日 2 次免费试切已用完，观看视频可解锁今日无限试切',
      )
      // Undo and redo stay ungated even after free cuts are spent.
      await button('撤销').click()
      await settled()
      assert.match(await page.locator('.lab').innerText(), /已执行 1 刀/)
      await button('重做').click()
      await settled()
      assert.match(await page.locator('.lab').innerText(), /已执行 2 刀/)
      assert.equal(await page.locator('.h5-dialog').count(), 0)
      // Third cut opens the unlock dialog; cancelling leaves it at 2 cuts.
      await page.locator('.lab .primary').click()
      await count('.h5-dialog', 1, 'third cut opens unlock dialog')
      assert.match(await page.locator('.h5-dialog').innerText(), /解锁今日无限试切/)
      await button('暂不解锁').click()
      await count('.h5-dialog', 0, 'secondary button closes unlock dialog')
      assert.match(await page.locator('.lab').innerText(), /已执行 2 刀/)
      // Dismissing the video early does not unlock and warns via toast.
      await page.locator('.lab .primary').click()
      await count('.h5-dialog', 1, 'unlock dialog reopens on next cut attempt')
      await page.evaluate(() => (window.rewardedOutcome = 'dismissed'))
      await button('观看视频解锁').click()
      await page.waitForFunction(() =>
        calls.some(([k, v]) => k === 'toast' && v === '完整观看视频后才能解锁今日无限试切'),
      )
      await count('.h5-dialog', 1, 'dialog stays open after early dismissal')
      assert.match(await page.locator('.lab').innerText(), /已执行 2 刀/)
      // Watching to completion (including load retry) unlocks and runs the pending 3rd cut.
      await page.evaluate(() => (window.rewardedOutcome = 'retry-ended'))
      await button('观看视频解锁').click()
      await count('.h5-dialog', 0, 'dialog closes after video completes')
      await settled()
      await page.waitForFunction(() =>
        calls.some(([k, v]) => k === 'toast' && v === '已解锁今日无限试切'),
      )
      assert.match(await page.locator('.lab').innerText(), /已执行 3 刀/)
      assert.equal(await page.locator('.lab-quota').count(), 0, 'quota hint hides once unlocked')
      assert.equal(await adCalls('rewarded:create'), 1, 'single rewarded video instance')
      assert.equal(await adCalls('rewarded:onClose'), 1, 'no duplicate onClose listeners')
      assert.equal(await adCalls('rewarded:onError'), 1, 'no duplicate onError listeners')
      assert.equal(await adCalls('rewarded:load'), 1, 'retried load after initial show rejection')
      // Daily unlock persists across reload.
      await page.reload()
      await page.locator('.lab').waitFor()
      await settled()
      assert.equal(await page.locator('.lab-quota').count(), 0, 'daily unlock survives reload')
      await page.locator('.lab .primary').click()
      await settled()
      assert.match(await page.locator('.lab').innerText(), /已执行 1 刀/)
      assert.equal(await page.locator('.h5-dialog').count(), 0)
      // When ad fill fails completely, fallback unlocks today so users are never dead-ended.
      await page.evaluate(() => {
        const now = new Date(Date.now())
        const day = [
          now.getFullYear(),
          String(now.getMonth() + 1).padStart(2, '0'),
          String(now.getDate()).padStart(2, '0'),
        ].join('-')
        localStorage.removeItem('cutlab.labUnlockDay')
        localStorage.setItem('cutlab.labTrial', JSON.stringify({ day, used: 2 }))
      })
      await page.reload()
      await page.locator('.lab').waitFor()
      await settled()
      assert.equal(
        await page.locator('.lab-quota').innerText(),
        '今日 2 次免费试切已用完，观看视频可解锁今日无限试切',
      )
      await page.evaluate(() => (window.rewardedOutcome = 'error'))
      await page.locator('.lab .primary').click()
      await count('.h5-dialog', 1, 'dialog opens when trial exhausted')
      await button('观看视频解锁').click()
      await count('.h5-dialog', 0, 'dialog closes on ad error fallback')
      await settled()
      await page.waitForFunction(() =>
        calls.some(([k, v]) => k === 'toast' && v === '暂无可播放视频，已为你解锁今日试切'),
      )
      assert.equal(await adCalls('rewarded:load'), 1, 'attempted reload before fallback unlock')
      assert.match(await page.locator('.lab').innerText(), /已执行 1 刀/)
      assert.equal(await page.locator('.lab-quota').count(), 0)
    } else {
      assert.equal(await page.locator('.lab-quota').count(), 0, 'no quota hint without unit id')
      for (let i = 0; i < 3; i++) {
        await page.locator('.lab .primary').click()
        await settled()
      }
      assert.match(await page.locator('.lab').innerText(), /已执行 3 刀/)
      assert.equal(await page.locator('.h5-dialog').count(), 0, 'lab stays ungated without unit id')
      assert.equal(await adCalls('rewarded:create'), 0, 'no rewarded ad without unit id')
    }
    await page.goto(address)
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
        const until = async (test, what) => {
          const end = performance.now() + 20000
          while (!test()) {
            if (performance.now() > end) throw Error(food + ' ' + name + ' ' + what)
            await frame()
          }
          await frame()
        }
        const ready = async () => {
          await frame()
          await frame()
          await until(() => !read('.loading') && read('.step.now'), 'did not load')
        }
        const [ingredient, form] = food.split('·')
        read('.mobile-select .h5-button').click()
        await until(() => read('.drawer .food'), 'library')
        const entry = all('.drawer .food').find(
          (b) => b.querySelector('.h5-span').firstChild.textContent === ingredient,
        )
        entry.click()
        await ready()
        if (form) {
          all('.forms .h5-button')
            .find((b) => b.textContent === form)
            .click()
          await ready()
          await until(() => read('.mobile-select').textContent.includes(food), 'form')
        }
        all('.mobile-select .h5-button')[1].click()
        await until(() => read('.h5-dialog .chips'), 'picker')
        const start = performance.now()
        all('.h5-dialog .chips .h5-button')
          .find((b) => b.textContent === name)
          .click()
        await until(() => read('.h5-h1').textContent === name, 'title')
        await ready()
        const wait = performance.now() - start
        all('.step').at(-1).click()
        await until(() => all('.step').at(-1).matches('.now'), 'result')
        if (document.documentElement.scrollWidth > innerWidth)
          throw Error(food + ' ' + name + ' overflows')
        return wait
      },
      { food: f.name, name: methods[c].name },
    )
    if (wait > slowest[1]) slowest = [f.id + '-' + c, Math.round(wait)]
  }
  assert.deepEqual(errors, [])
  console.log(
    engine,
    lessons.length,
    'lessons, slowest',
    ...slowest,
    await page.evaluate(() => window.stats),
  )
}
try {
  await run()
} catch (e) {
  await page?.screenshot({ path: dir + '/failure-' + shard + '.png' }).catch(() => {})
  throw e
} finally {
  await browser.close()
  server.close()
}
