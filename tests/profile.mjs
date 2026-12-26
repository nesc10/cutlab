// Measure the built mini program in the browser host. These are not phone measurements.
import assert from 'node:assert/strict'

export async function profile(page, address) {
  await page.addInitScript(() => {
    window.draws = 0
    const gl = WebGL2RenderingContext.prototype
    for (const name of [
      'drawArrays',
      'drawElements',
      'drawElementsInstanced',
      'drawArraysInstanced',
    ]) {
      const original = gl[name]
      gl[name] = function (...args) {
        window.draws++
        return original.apply(this, args)
      }
    }
  })
  for (const scenario of ['opening', 'lotus-dice', 'continuous']) {
    const query = scenario === 'opening' ? '' : '?food=lotus&cut=dice'
    await page.goto(address + query)
    await page.waitForFunction(
      () => document.querySelector('.step.now') && !document.querySelector('.loading'),
    )
    const ready = Math.round(await page.evaluate(() => performance.now()))
    const range = page.locator('.track .range input')
    if (query) {
      // At 0.25x the 1.35 s arrangement supplies over five seconds of uninterrupted motion.
      const continuous = scenario === 'continuous'
      if (continuous) await page.locator('.speed .h5-select').evaluate((e) => e.choose(0))
      await range.evaluate(
        (input, offset) => {
          input.value = Number(input.max) - offset
          input.dispatchEvent(new Event('input', { bubbles: true }))
        },
        continuous ? 2 : 4.5,
      )
      await page.waitForTimeout(200)
    }
    const metrics = await page.evaluate(async () => {
      const frame = () => new Promise(requestAnimationFrame)
      const play = document.querySelectorAll('.transport .h5-button')[2]
      const times = []
      let peak = 0,
        drawn = 0
      play.click()
      await frame()
      const start = await frame()
      let last = start,
        calls = window.draws
      const updates = stats.updates,
        frames = stats.frames
      while (last - start < 4000) {
        const now = await frame()
        times.push(now - last)
        if (window.draws > calls) drawn++
        peak = Math.max(peak, window.draws - calls)
        calls = window.draws
        last = now
      }
      play.click()
      times.sort((a, b) => a - b)
      return {
        drawnHz: +((drawn * 1000) / (last - start)).toFixed(1),
        canvasHz: +(((stats.frames - frames) * 1000) / (last - start)).toFixed(1),
        rafHz: +((times.length * 1000) / (last - start)).toFixed(1),
        p95ms: +times[Math.floor(times.length * 0.95)].toFixed(1),
        peakDraws: peak,
        updates: stats.updates - updates,
      }
    })
    assert.ok(metrics.canvasHz > 0 && metrics.peakDraws > 0 && Number(await range.inputValue()) > 0)
    assert.ok(metrics.peakDraws < 100, 'keep the draw count independent of the number of pieces')
    console.log(scenario, { ready, ...metrics })
  }
}
