import { chromium, webkit, firefox } from 'playwright'
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
const base = process.env.CUTLAB_URL || 'http://127.0.0.1:5173/'
const sizes = [
  [1440, 900],
  [1280, 720],
  [1920, 1080],
  [320, 568],
  [390, 844],
  [430, 932],
  [844, 390],
]
const dir = 'evidence'
mkdirSync(dir, { recursive: true })
const messages = []
for (const engine of [chromium, webkit, firefox]) {
  const name = engine.name()
  if (process.env.ENGINE && process.env.ENGINE !== name) continue
  const browser = await engine.launch({
    args: name === 'chromium' ? ['--enable-unsafe-swiftshader'] : [],
  })
  const errors = []
  const page = await browser.newPage({
    hasTouch: name === 'webkit',
    viewport: { width: 1440, height: 900 },
  })
  page.setDefaultTimeout(7000)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 210))
  })
  const btn = (n) => page.getByRole('button', { name: n, exact: true })
  const click = (n) => btn(n).click()
  const cutOptions = page.locator('dialog .chips button')
  const checkPotatoCuts = async () => {
    assert.deepEqual(await cutOptions.allTextContents(), [
      '滚刀块',
      '切丁',
      '切丝',
      '切条',
      '圆片',
      '楔形块',
      '规整粗条',
      '细丁',
      '长方片',
      '对半切',
      '四等分',
    ])
    assert.equal(await page.locator('dialog [aria-pressed=true]').innerText(), '滚刀块')
    assert.equal(await page.locator('dialog img, dialog small').count(), 0)
  }
  const progress = page.locator('.track input')
  const at = async () => +(await progress.inputValue())
  const ready = async () => {
    await page.waitForFunction(
      () => +document.querySelector('.track input')?.max > 0 && !document.querySelector('.loading'),
    )
    await page.waitForTimeout(190)
  }
  const shot = async (n, scene = false) => {
    await page.waitForTimeout(120)
    const dest = { path: dir + '/' + n + '.png' }
    await (scene ? page.locator('.scene').screenshot(dest) : page.screenshot(dest))
  }
  async function seek(t) {
    await progress.evaluate((e, v) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, v)
      e.dispatchEvent(new Event('input', { bubbles: true }))
    }, String(t))
    await page.waitForTimeout(110)
  }
  const check = async () => {
    const issues = await page.evaluate(() => [
      document.documentElement.scrollWidth > innerWidth,
      ...[
        ...document.querySelectorAll(
          '.food,.step,.modes button,.chips button,.forms button,.play-row,.mobile-select button,.top',
        ),
      ]
        .filter((n) => n.clientWidth > 0 && n.scrollWidth > n.clientWidth + 2)
        .map((n) => n.textContent),
    ])
    assert.deepEqual(issues, [false])
  }
  try {
    await page.goto(base)
    await ready()
    assert.equal(await page.title(), 'Cutlab · 3D 交互式刀工课堂')
    assert.equal(await page.locator('.brand').innerText(), 'Cutlab')
    const navigation = ['刀工课堂', '自由实验']
    assert.deepEqual(await page.locator('nav button').allTextContents(), navigation)
    const render = (await page.locator('canvas').count()) ? 'webgl' : 'text fallback'
    console.log(name, browser.version(), render)
    if (name !== 'chromium') {
      const activate = async (locator) => {
        if (name !== 'webkit') return locator.click()
        const b = await locator.boundingBox()
        await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2)
        await page.waitForTimeout(200)
      }
      await activate(btn('下一刀'))
      assert.equal(await at(), 2.7)
      await btn('下一刀').press('Enter')
      assert.equal(await at(), 5.4)
      await shot(name)
      await activate(page.locator('.food').filter({ hasText: '莲藕' }))
      await ready()
      assert.equal(await page.locator('h1').innerText(), '圆片')
      assert.deepEqual(errors, [])
      console.log(name, errors)
      messages.push({ name, version: browser.version(), render, errors })
      continue
    }
    assert.equal(render, 'webgl')
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height })
      await page.waitForTimeout(210)
      await check()
      if (height > 500) {
        assert.deepEqual(await page.locator('nav button:visible').allTextContents(), navigation)
        const nav = await page.locator('nav').boundingBox()
        assert.ok(Math.abs(nav.x + nav.width / 2 - width / 2) < 1, 'the header tabs are centred')
      }
      if (width === 320) {
        const bar = await page.locator('.player').boundingBox()
        const forms = await page.locator('.forms').boundingBox()
        assert.ok(forms.y + forms.height <= bar.y)
      }
      await shot('viewport-' + width + 'x' + height)
      if (width === 390) {
        await page.locator('.mobile-select button').first().click()
        assert.equal(await page.locator('dialog .food').count(), 42)
        await page.locator('dialog .food').filter({ hasText: '土豆' }).click()
        await ready()
        assert.match(await page.locator('.mobile-select').innerText(), /土豆/)
        await page.locator('.mobile-select button').last().click()
        await checkPotatoCuts()
        await shot('mobile-methods')
        await page.locator('dialog').getByRole('button', { name: '切丁', exact: true }).click()
        await ready()
        assert.equal(await page.locator('h1').innerText(), '切丁')
        await click('下一刀')
        assert.ok((await at()) > 0)
        await shot('mobile-dice')
        await page.locator('.mobile-select button').first().click()
        await page.locator('dialog .food').first().click()
        await ready()
      }
    }
    await page.setViewportSize({ width: 1440, height: 900 })
    const steps = page.locator('.steps .step')
    const currentStep = page.locator('.step[aria-current="step"]')
    const coloredSteps = () =>
      steps.evaluateAll((rows) =>
        rows
          .filter((row) => getComputedStyle(row).backgroundColor !== 'rgba(0, 0, 0, 0)')
          .map((row) => row.getAttribute('aria-current')),
      )
    await steps.nth(1).hover()
    await page.waitForTimeout(200)
    assert.deepEqual(await coloredSteps(), ['step'])
    assert.match(await currentStep.innerText(), /切去根蒂/)
    await steps.nth(1).click()
    assert.match(await currentStep.innerText(), /修去细尖/)
    assert.deepEqual(await coloredSteps(), ['step'])
    await click('重新开始')
    await click('播放')
    await page.waitForTimeout(510)
    await click('暂停')
    const paused = await at()
    assert.ok(paused > 0)
    await page.waitForTimeout(220)
    assert.equal(paused, await at())
    await click('重新开始')
    await click('下一步')
    assert.equal(await at(), 0.7)
    await click('上一步')
    assert.equal(await at(), 0)
    await click('下一刀')
    await click('下一刀')
    await click('上一刀')
    assert.equal(await at(), 2.7)
    await click('循环播放')
    assert.match(await btn('循环播放').getAttribute('class'), /selected/)
    await click('循环播放')
    for (const rate of [0.25, 0.5, 1, 1.5, 2])
      await page.getByLabel('播放速度').selectOption(String(rate))
    await click('分步教学')
    await click('重新开始')
    await click('继续下一步')
    await page.waitForTimeout(330)
    await page.locator('.learn-action button').click()
    assert.ok((await at()) > 0 && (await at()) < 2.7)
    for (const [target, title] of [
      [2.7, '修去细尖'],
      [5.4, '斜切第一块'],
      [8.1, '滚动后再斜切'],
      [18.9, '分匀最后两块'],
      [24.5, '查看成品'],
    ]) {
      await click('继续下一步')
      await btn('播放').waitFor({ timeout: 18000 })
      assert.ok(Math.abs((await at()) - target) < 0.01)
      assert.match(await page.locator('.step.now').innerText(), new RegExp(title))
    }
    await click('从头练习')
    assert.equal(await at(), 0)
    await click('下一步')
    await click('下一步')
    assert.equal(await at(), 5.4)
    await click('上一步')
    assert.equal(await at(), 2.7)
    await click('自由观察')
    for (const [id, t] of [
      ['preview', 6.2],
      ['slice', 6.7],
      ['lift', 7.4],
      ['rotation', 8.45],
      ['successive', 16.8],
      ['result', 500],
    ]) {
      await seek(t)
      await shot('roll-' + id, true)
    }
    await click('单块观察')
    await click('下一块')
    await shot('isolated', true)
    await click('前后对比')
    await shot('compare', true)
    await click('前后对比')
    await click('重新开始')
    for (const c of ['俯视图', '正视图', '侧视图', '厨师视角', '等轴视角']) {
      await page.locator('.camera').click()
      await page.locator('.preset button').filter({ hasText: c }).click()
      await shot('camera-' + c, true)
    }
    await click('放大')
    await click('缩小')
    await click('重置视角')
    await click('教学辅助')
    await page.getByLabel('局部坐标').check()
    await click('恢复默认')
    await click('教学辅助')
    await page.locator('.left .food').filter({ hasText: '土豆' }).click()
    await ready()
    assert.equal(await page.locator('h1').innerText(), '滚刀块')
    assert.deepEqual(await page.locator('.tabs button').allTextContents(), ['刀法步骤', '要点提示'])
    await page.locator('.cut-section .link').click()
    await checkPotatoCuts()
    await shot('desktop-methods')
    const searchCut = page.getByPlaceholder('搜索刀法或别名')
    await searchCut.fill('半月切')
    assert.equal(await page.locator('dialog .empty').innerText(), '没有匹配的刀法')
    await searchCut.fill('轮切')
    assert.deepEqual(await cutOptions.allTextContents(), ['圆片'])
    await click('关闭')
    await seek(6.7)
    await shot('potato-roll', true)
    await click('播放')
    await click('切丁')
    await ready()
    assert.equal(await at(), 0)
    await seek(22.2)
    await shot('potato-sticks', true)
    await seek(500)
    await shot('potato-dice', true)
    await click('播放')
    await page.locator('.food').filter({ hasText: '莲藕' }).click()
    await ready()
    assert.equal(await at(), 0)
    await seek(500)
    await shot('lotus-round', true)
    await click('单块观察')
    await page.locator('.camera').click()
    await page.locator('.preset button').filter({ hasText: '侧视图' }).click()
    await shot('lotus-holes', true)
    await click('重置视角')
    await page.locator('.food').first().click()
    await ready()
    await click('菱形片')
    await ready()
    await seek(500)
    await shot('diamond', true)
    await click('自由实验')
    await ready()
    await click('执行切割')
    await ready()
    await click('120°')
    await click('执行切割')
    await ready()
    await shot('experiment')
    await page.locator('.food.chosen').click()
    await click('整根')
    await click('自由实验')
    assert.match(await page.locator('.lab').innerText(), /已执行 2 刀/)
    await click('撤销')
    await ready()
    assert.match(await page.locator('.lab').innerText(), /已执行 1 刀/)
    const offset = page.locator('.lab input').nth(2)
    await offset.press('End')
    const warning = page.locator('.lab [role=alert]')
    assert.match(await warning.innerText(), /落刀位置调到.*mm/)
    assert.doesNotMatch(await warning.innerText(), /Error|撤销/)
    assert.ok(await btn('执行切割').isDisabled())
    assert.ok(await btn('重做').isEnabled())
    assert.match(await page.locator('.lab').innerText(), /已执行 1 刀/)
    await shot('experiment-range')
    // This plane grazes the edge of the actual carrot. It passes the projection
    // check but produces less than the split tolerance on one side.
    const controls = page.locator('.lab input')
    await controls.nth(0).fill('30')
    await controls.nth(1).fill('95')
    await offset.fill('67')
    await click('执行切割')
    await ready()
    assert.match(await warning.innerText(), /^这一刀没有切开余料/)
    await shot('experiment-graze')
    assert.ok(await btn('重做').isEnabled())
    assert.match(await page.locator('.lab').innerText(), /已执行 1 刀/)
    await offset.fill('0')
    assert.equal(await warning.count(), 0)
    assert.ok(await btn('执行切割').isEnabled())
    await click('重做')
    await ready()
    assert.match(await page.locator('.lab').innerText(), /已执行 2 刀/)
    await offset.press('End')
    await warning.waitFor()
    await offset.fill('-10')
    assert.equal(await warning.count(), 0)
    await click('执行切割')
    await ready()
    assert.match(await page.locator('.lab').innerText(), /已执行 3 刀/)
    const librarySearch = page.getByPlaceholder('搜索食材')
    await librarySearch.fill('半片冬瓜')
    assert.equal(await page.locator('.left .count').innerText(), '1 种食材')
    await page.locator('.left .food').click()
    await ready()
    assert.equal(await page.locator('.forms [aria-pressed=true]').innerText(), '半片')
    await click('整个')
    await ready()
    assert.equal(await librarySearch.inputValue(), '')
    assert.match(await page.locator('.lab-title').innerText(), /冬瓜·整个/)
    assert.match(await page.locator('.lab').innerText(), /已执行 0 刀/)
    await shot('lab-forms')
    await click('刀工课堂')
    await ready()
    await page.locator('.food').first().click()
    await ready()
    const ingredient = async (name) => {
      await page.locator('.food').filter({ hasText: name }).first().click()
      await ready()
    }
    await ingredient('上海青')
    await shot('shanghai', true)
    await ingredient('青椒')
    assert.equal(await page.locator('h1').innerText(), '切圈')
    await shot('pepper-whole', true)
    await seek(3.69)
    await shot('pepper-core', true)
    await seek(500)
    await shot('pepper-rings', true)
    await click('纵切椒丝')
    await ready()
    assert.match(await page.locator('.step.now').innerText(), /切下蒂端/)
    assert.match(await page.locator('.steps').innerText(), /取出籽芯[\s\S]*分出一瓣椒壁/)
    await seek(15.5)
    await shot('pepper-wall', true)
    await seek(500)
    await shot('pepper-strips', true)
    for (const name of ['青椒', '彩椒', '冬瓜', '小葱', '大葱']) {
      await ingredient(name)
      const count = await page.locator('.cut-section .chips button').count()
      for (let i = 0; i < count; i++) {
        const button = page.locator('.cut-section .chips button').nth(i)
        await button.click()
        await ready()
        assert.equal(await page.locator('h1').innerText(), await button.innerText())
        const steps = await page.locator('.steps').innerText()
        if (name === '冬瓜') assert.match(steps, /瓜片对半分[\s\S]*切去籽瓤[\s\S]*分次去皮/)
        if (name.endsWith('葱')) assert.match(steps, /切去根须[\s\S]*葱绿[\s\S]*葱白/)
        if (i === 0) {
          const overlay = page.locator('.annotation:not(.grain)')
          assert.equal(await overlay.isVisible(), false)
          await shot('whole-' + name, true)
          await seek(0.3)
          assert.equal(await overlay.isVisible(), true)
        }
        await seek(500)
        assert.match(await page.locator('.step.now').innerText(), /查看成品/)
        if (name === '青椒' && i === 2) await shot('pepper-halves', true)
        if (name === '冬瓜' && i === 2) await shot('winter-dice', true)
        if (name === '小葱' && i === 0) await shot('scallion-rings', true)
      }
    }
    for (const [name, half] of [
      ['冬瓜', '半片'],
      ['南瓜', '半个'],
    ]) {
      await ingredient(name)
      assert.equal(await page.locator('.forms [aria-pressed=true]').innerText(), '单片')
      await click('切丁')
      await ready()
      for (const form of ['整个', half, '单片']) {
        await page.locator('.forms').getByRole('button', { name: form, exact: true }).click()
        await ready()
        assert.equal(await page.locator('h1').innerText(), '切丁')
        assert.equal(await page.locator('.forms [aria-pressed=true]').innerText(), form)
        assert.equal((await page.locator('.food.chosen').innerText()).split('\n')[0], name)
        assert.equal(await at(), 0)
        await shot(name + '-' + form)
        if (form === '整个') {
          await seek(3.65)
          await shot(name + '-open', true)
        }
      }
    }
    await click('半个')
    await ready()
    await ingredient('小葱')
    await steps.last().hover()
    await page.locator('.steps').screenshot({ path: dir + '/scallion-hover.png' })
    await steps.nth(1).click()
    await page.locator('.steps').screenshot({ path: dir + '/scallion-current.png' })
    await ingredient('杏鲍菇')
    assert.equal(await page.locator('h1').innerText(), '纵切长片')
    await shot('king')
    await seek(500)
    await shot('king-planks', true)
    await click('切丁')
    await ready()
    assert.match(await page.locator('.steps').innerText(), /分开菌盖与菌柄/)
    await ingredient('大白菜')
    await check()
    await shot('napa-leaf')
    await click('宽叶切块')
    await ready()
    await seek(500)
    await shot('napa-pieces', true)
    await click('半颗')
    await ready()
    assert.equal(await page.locator('h1').innerText(), '留根切块')
    await seek(0.82)
    assert.match(await page.locator('.cue').innerText(), /留根 24 mm/)
    await shot('napa-half')
    await seek(500)
    await shot('napa-half-result', true)
    await click('整颗')
    await ready()
    await seek(500)
    await shot('napa-head')
    await click('四等分')
    await ready()
    await seek(500)
    assert.match(await page.locator('.step.now').innerText(), /查看成品/)
    await page.setViewportSize({ width: 390, height: 844 })
    await click('单叶')
    await ready()
    await click('分步教学')
    assert.match(await page.locator('.step.now').innerText(), /找准梗叶交界/)
    await click('继续下一步')
    await btn('播放').waitFor()
    assert.match(await currentStep.innerText(), /查看成品/)
    await click('从头练习')
    await check()
    await shot('mobile-napa')
    await click('自由观察')
    const library = page.locator('.mobile-select button').first()
    const selected = page.locator('dialog .food[aria-current="true"]')
    await library.click()
    await selected.waitFor()
    assert.equal((await selected.innerText()).split('\n')[0], '大白菜')
    assert.match(await library.innerText(), /大白菜·单叶/)
    assert.ok(
      await selected.evaluate((b) => {
        const row = b.getBoundingClientRect()
        const list = b.parentElement.getBoundingClientRect()
        return row.top >= list.top && row.bottom <= list.bottom && b.parentElement.scrollTop > 0
      }),
    )
    await shot('mobile-library')
    await page.locator('dialog input').fill('牛肉')
    await click('关闭')
    await library.click()
    await selected.waitFor()
    assert.equal((await selected.innerText()).split('\n')[0], '大白菜')
    assert.match(await library.innerText(), /大白菜·单叶/)
    await click('关闭')
    await page.setViewportSize({ width: 1440, height: 900 })
    const category = page.getByLabel('食材分类')
    await category.selectOption('肉类')
    assert.equal(await page.locator('.food').count(), 5)
    await page.getByPlaceholder('搜索食材').fill('牛肉')
    await page.locator('.food').click()
    await ready()
    await click('清除搜索')
    assert.equal(await page.locator('h1').innerText(), '逆纹切片')
    await shot('beef')
    await click('教学辅助')
    await page.getByLabel('肌纤维方向').uncheck()
    assert.equal(await page.locator('.grain').isVisible(), false)
    await click('恢复默认')
    await click('教学辅助')
    let meatLessons = 0
    for (const food of await page.locator('.food').all()) {
      await food.click()
      await ready()
      assert.equal(await page.locator('.grain').isVisible(), true)
      await click('要点提示')
      assert.match(await page.locator('.right-scroll').innerText(), /专用砧板/)
      for (const method of await page.locator('.chips button').all()) {
        await method.click()
        await ready()
        assert.equal(await page.locator('h1').innerText(), await method.innerText())
        await seek(500)
        assert.match(await page.locator('.step.now').innerText(), /查看成品/)
        meatLessons++
      }
    }
    assert.equal(meatLessons, 12)
    await category.selectOption('海鲜类')
    assert.equal(await page.locator('.food').count(), 4)
    let seafoodLessons = 0
    for (const food of await page.locator('.food').all()) {
      await food.click()
      await ready()
      const label = (await food.innerText()).split('\n')[0]
      assert.equal(await page.locator('.grain').isVisible(), false)
      await click('要点提示')
      assert.match(await page.locator('.right-scroll').innerText(), /专用砧板/)
      const forms = await page.locator('.forms button').all()
      const iterate = async () => {
        for (const method of await page.locator('.chips button').all()) {
          await method.click()
          await ready()
          const cutName = await method.innerText()
          assert.equal(await page.locator('h1').innerText(), cutName)
          await seek(label === '大虾' && cutName === '开背虾' ? 0.75 : 2.5)
          if (label === '三文鱼柳' && cutName === '鱼柳分段') await shot('salmon')
          if (label === '鲈鱼柳' && cutName === '斜片鱼片') await shot('seabass-slice', true)
          if (label === '鲈鱼柳' && cutName === '蝴蝶片') await shot('seabass-butterfly', true)
          if (label === '鱿鱼' && cutName === '十字花刀') await shot('squid-cross', true)
          if (label === '鱿鱼' && cutName === '麦穗花刀') await shot('squid-wheat', true)
          if (label === '鱿鱼' && cutName === '切鱿鱼圈') await shot('squid-rings', true)
          if (label === '大虾' && cutName === '开背虾') await shot('shrimp-back', true)
          await seek(500)
          assert.match(await page.locator('.step.now').innerText(), /查看成品/)
          if (label === '鱿鱼' && cutName === '十字花刀') await shot('squid-cross-result', true)
          if (label === '鱿鱼' && cutName === '麦穗花刀') await shot('squid-wheat-result', true)
          if (label === '鲈鱼柳' && cutName === '斜片鱼片')
            await shot('seabass-slice-result', true)
          if (label === '鲈鱼柳' && cutName === '蝴蝶片')
            await shot('seabass-butterfly-result', true)
          if (label === '大虾' && cutName === '开背虾') await shot('shrimp-back-result', true)
          seafoodLessons++
        }
      }
      if (forms.length) {
        for (const form of forms) {
          await form.click()
          await ready()
          await iterate()
        }
      } else {
        await iterate()
      }
    }
    assert.equal(seafoodLessons, 11)
    await category.selectOption('全部食材')
    await page.locator('.food').first().click()
    await ready()
    const fps = await page.evaluate(async () => {
      const dt = [],
        start = performance.now()
      document.querySelector('.play').click()
      let last = start
      while (performance.now() - start < 4000) {
        await new Promise((r) => requestAnimationFrame(r))
        const t = performance.now()
        dt.push(t - last)
        last = t
      }
      document.querySelector('.play').click()
      const gl = document.querySelector('canvas').getContext('webgl2')
      const ext = gl.getExtension('WEBGL_debug_renderer_info')
      return {
        rafHz: Math.round((1000 * dt.length) / (last - start)),
        p95: Math.round(dt.sort((a, b) => a - b)[Math.floor(dt.length * 0.95)]),
        gpu: ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),
      }
    })
    console.log('frame sample', fps)
    const fallback = await browser.newPage()
    await fallback.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        return type === 'webgl2' ? null : get.apply(this, [type, ...args])
      }
    })
    await fallback.goto(base)
    await fallback.locator('.fallback').waitFor({ timeout: 6000 })
    await fallback.getByLabel('下一刀').click()
    await fallback.close()
    const deep = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    const deepErrors = []
    deep.on('pageerror', (e) => deepErrors.push(e.message))
    await deep.goto(base + '?food=beef&cut=meatSlice')
    await deep.waitForFunction(
      () => +document.querySelector('.track input')?.max > 0 && !document.querySelector('.loading'),
    )
    assert.equal(await deep.locator('h1').innerText(), '逆纹切片')
    assert.equal(new URL(deep.url()).search, '?food=beef&cut=meatSlice')
    await deep.goto(base + '?food=pumpkinHalf&lab=1')
    await deep.waitForSelector('.lab')
    assert.match(await deep.locator('.lab-title').innerText(), /南瓜·半个/)
    assert.deepEqual(deepErrors, [])
    await deep.close()
    messages.push({ name, version: browser.version(), render, errors, fps })
    console.log(errors)
    assert.deepEqual(errors, [])
  } catch (e) {
    console.error(name, e, errors)
    await page.screenshot({ path: dir + '/failure-' + name + '.png' }).catch(() => {})
    process.exitCode = 1
  } finally {
    await browser.close()
  }
}
writeFileSync(dir + '/browser.json', JSON.stringify(messages, null, 2))
