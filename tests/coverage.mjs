import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { foods } from '../src/produce.ts'
import { methods } from '../src/catalog.ts'

mkdirSync('evidence', { recursive: true })
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport: { width: 1330, height: 900 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 240))
  })
  await page.goto(process.env.CUTLAB_URL || 'http://127.0.0.1:4173/')
  await page.waitForSelector('.steps .now')
  const entries = page.locator('.left .food')
  const ingredients = [...new Set(foods.map((f) => f.name.split('·')[0]))]
  const labels = await entries
    .locator('span')
    .evaluateAll((rows) => rows.map((e) => e.firstChild.textContent))
  assert.deepEqual(labels, ingredients)
  assert.equal(await page.locator('.left .count').innerText(), ingredients.length + ' 种食材')
  console.log(ingredients.length, 'unique library rows')
  const results = []
  for (const [i, f] of foods.entries()) {
    const names = f.cuts.map((c) => methods[c].name)
    const report = await page.evaluate(
      async ({ food, names }) => {
        const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
        const read = (selector) => document.querySelector(selector)
        const all = (selector) => Array.from(document.querySelectorAll(selector))
        function check(flag, detail) {
          if (!flag) throw Error(food + ' ' + detail)
        }
        async function ready() {
          await frame()
          const end = performance.now() + 12000
          while (read('.loading') || !read('.step.now')) {
            check(performance.now() < end, 'lesson timeout')
            await frame()
          }
          await frame()
        }
        const [ingredient, form] = food.split('·')
        const item = all('.left .food').find(
          (b) => b.querySelector('span').firstChild.textContent === ingredient,
        )
        item.click()
        await ready()
        check(
          item.matches('.chosen[aria-current=true]') && all('.left .chosen').length === 1,
          'library selection',
        )
        if (form) {
          const button = all('.forms button').find((b) => b.textContent === form)
          check(button, 'missing form')
          button.click()
          await ready()
          item.click()
          await frame()
          check(read('.forms [aria-pressed=true]')?.textContent === form, 'form after reselect')
        } else check(!read('.forms'), 'redundant selector')
        check(read('.left .food.chosen img').naturalWidth > 0, 'thumbnail')
        for (const name of names) {
          read('.cut-section .link').click()
          await frame()
          const buttons = all('dialog .chips button')
          check(
            JSON.stringify(buttons.map((b) => b.textContent)) === JSON.stringify(names),
            'wrong picker names',
          )
          check(
            !read('dialog img,dialog small') && all('dialog [aria-pressed=true]').length === 1,
            'picker extras',
          )
          buttons.find((b) => b.textContent === name).click()
          await ready()
          const track = read('.track input')
          check(
            +track.value === 0 && +track.max > 0 && read('h1').textContent === name,
            name + ' start',
          )
          const steps = all('.step')
          check(
            steps.length >= 2 && !read('.steps').textContent.includes('准备食材'),
            name + ' outline',
          )
          check(
            steps[0].matches('[aria-current=step]') && all('.step.now').length === 1,
            name + ' highlight',
          )
          steps.at(-1).click()
          await frame()
          check(
            steps.at(-1).matches('.now') && steps.at(-1).textContent.includes('查看成品'),
            name + ' result',
          )
          check(Math.abs(+track.value - Number(track.max)) < 0.011, name + ' duration')
        }
        return { first: names[0], cuts: names.length }
      },
      { food: f.name, names },
    )
    results.push({ ingredient: f.id, ...report })
    if ((i + 1) % 10 === 0) console.log(i + 1, 'entries')
  }
  await page.setViewportSize({ width: 390, height: 844 })
  const library = page.locator('.mobile-select button').first()
  for (const [name, half] of [
    ['冬瓜', '半片'],
    ['南瓜', '半个'],
  ]) {
    await library.click()
    await page.locator('dialog .search input').fill('单片' + name)
    assert.equal(await page.locator('dialog .food').count(), 1)
    await page.locator('dialog .food').click()
    await page.locator('.step.now').waitFor()
    for (const form of ['整个', half, '单片']) {
      await page.locator('.forms button').filter({ hasText: form }).click()
      await page.locator('.step.now').waitFor()
      assert.equal((await library.innerText()).trim(), name + '·' + form)
      assert.equal(await page.locator('h1').innerText(), '切段')
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        true,
      )
      if (form === '整个') {
        await page.screenshot({ path: 'evidence/mobile-' + name + '.png', animations: 'disabled' })
        await library.click()
        const current = page.locator('dialog .food.chosen')
        assert.equal((await current.innerText()).split('\n')[0], name)
        assert.equal(await page.locator('dialog .food').count(), ingredients.length)
        assert.ok(
          await current.evaluate((el) => {
            const item = el.getBoundingClientRect(),
              list = el.parentElement.getBoundingClientRect()
            return item.top >= list.top && item.bottom <= list.bottom
          }),
        )
        await current.click()
        assert.equal((await library.innerText()).trim(), name + '·整个')
      }
    }
  }
  await page.setViewportSize({ width: 1330, height: 900 })
  assert.deepEqual(errors, [])
  await page.evaluate(async (foods) => {
    const grid = document.createElement('div')
    grid.id = 'overview'
    grid.style.cssText =
      'display:grid;grid-template-columns:repeat(7,190px);background:white;text-align:center;color:#1d543c;font-size:17px'
    document.body.replaceChildren(grid)
    document.body.style.cssText = 'display:block;overflow:visible;height:auto'
    for (const food of foods) {
      const entry = document.createElement('div')
      entry.style.cssText = 'padding:12px 6px 18px;border:1px solid #f2f4ef'
      const img = new Image(112, 112)
      img.style.cssText = 'display:block;margin:0 auto 6px;object-fit:contain'
      img.src = './produce/' + food.id + '.webp'
      entry.append(img, food.name)
      grid.append(entry)
    }
    await Promise.all([...grid.querySelectorAll('img')].map((img) => img.decode()))
  }, foods)
  await page.locator('#overview').screenshot({ path: 'evidence/ingredients.png' })
  writeFileSync('evidence/picker-check.json', JSON.stringify(results, null, 2) + '\n')
  console.log(
    results.length,
    'entries',
    results.reduce((s, r) => s + r.cuts, 0),
    'pairings',
  )
} finally {
  await browser.close()
}
