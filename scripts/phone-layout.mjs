// lane W7: the phone layout measured in the real app (Playwright, system Chrome, as scripts/bots-ui.mjs): the throne's first
// decision screens at three phone sizes. Fails (exit code 1) when a part of a screen is cut off without a way to scroll to it,
// when a control is under 44 px, or when the page itself is wider than the window.
//   node scripts/phone-layout.mjs <base url, e.g. http://localhost:4173/> [--cards 3] [--out dir] [--query '?seed=42&seat=network:7:700&lang=1&v=6']
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
const require = createRequire(process.env.PLAYWRIGHT_FROM ?? '/home/claude/plans/perf-scripts/')
const { chromium, devices } = require('playwright')
const argv = process.argv.slice(2)
const arg = (k, d) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : d }
const N = Number(arg('cards', '3')), out = arg('out', '')
if (out) mkdirSync(out, { recursive: true })
const SIZES = [['upright', 390, 844], ['small', 375, 667], ['side', 844, 390]]
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, userAgent: devices['iPhone 13'].userAgent })
const page = await ctx.newPage()
let bad = 0
const MEASURE = () => {
  const s = document.querySelector('.seat-screen:not(.hidden)')
  const r = { faults: [], title: s.querySelector('.seat-banner-title').textContent }
  if (document.documentElement.scrollWidth > innerWidth) r.faults.push(`page ${document.documentElement.scrollWidth} px wide in ${innerWidth}`)
  for (const e of s.querySelectorAll('*')) {
    if (e.closest('svg') || e.closest('.seat-authority-why')) continue
    const c = getComputedStyle(e)
    if (c.overflowY !== 'visible' && c.overflowY !== 'auto' && e.scrollHeight > e.clientHeight + 2 && e.textContent.trim()) r.faults.push(`${e.className} cut: ${e.scrollHeight} in ${e.clientHeight}`)
  }
  for (const b of s.querySelectorAll('button')) { // (a control may reach past its box: an ::after, lane split)
    const q = b.getBoundingClientRect(), a = getComputedStyle(b, '::after'), more = a.position === 'absolute' ? -(parseFloat(a.top) + parseFloat(a.bottom)) : 0, height = q.height + Math.max(0, more || 0)
    if (q.width > 0 && (q.width < 44 || height < 44)) r.faults.push(`${b.className} ${Math.round(q.width)}x${Math.round(height)}`)
  }
  // the last option can be brought clear of the pinned foot
  const box = s.querySelector('.seat-scroll')
  box.scrollTop = box.scrollHeight
  const last = [...s.querySelectorAll('.seat-opt')].pop().getBoundingClientRect(), foot = s.querySelector('.seat-actions').getBoundingClientRect()
  if (last.bottom > foot.top + 1) r.faults.push(`the last option ends ${Math.round(last.bottom - foot.top)} px under the foot`)
  box.scrollTop = 0
  return r
}
await page.goto(new URL(arg('query', '?seed=61343&seat=polity%3A0%3A700&preset=dramatic&lang=1&v=4&scenes=0'), argv[0]).href, { waitUntil: 'commit' })
for (let k = 0; k < N; ) {
  await page.locator('.seat-screen:not(.hidden) .seat-opt, .seat-msg:not(.hidden) button').first().waitFor({ timeout: 600000 })
  const msg = page.locator('.seat-msg:not(.hidden) button')
  if (await msg.count()) { await msg.first().click(); await page.waitForTimeout(800); continue }
  k++
  for (const [name, width, height] of SIZES) {
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(400)
    const r = await page.evaluate(MEASURE)
    console.log(`${r.faults.length ? 'FAIL' : 'ok  '} ${r.title} (${name} ${width}x${height}) ${r.faults.join('; ')}`)
    bad += r.faults.length
    if (out) await page.screenshot({ path: `${out}/${k}-${name}.png` })
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(600)
  await page.locator('.seat-screen:not(.hidden) button.seat-opt').last().click()
  await page.waitForTimeout(450) // (lane split: by touch the first tap opens an option, its Choose decides)
  await page.locator('.seat-screen:not(.hidden) .seat-choose').click()
  await page.waitForTimeout(800)
}
await browser.close()
process.exit(bad ? 1 : 0)
