// Runs Martin's walkthrough (availability, job card sync, reconcile) and screenshots each step.
// Usage: node qa/tour-vor.mjs <outdir> [runs] [width] [height]
import { chromium } from 'playwright'
const [out = 'qa/shots/tour-vor', runs = '1', w = '1440', h = '900'] = process.argv.slice(2)
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium_headless_shell' })
const page = await browser.newPage({ viewport: { width: +w, height: +h } })
const errs = []
page.on('pageerror', (e) => errs.push(e.message))
page.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
await page.evaluate(() => localStorage.clear())
await page.reload({ waitUntil: 'networkidle' })
await page.waitForTimeout(600)
const state = () => page.evaluate(() => { const t = window.__tour.getState(); return { step: t.step, busy: t.busy, n: 0 } })
for (let run = 1; run <= +runs; run++) {
  if (run === 1) await page.getByText('Start the walkthrough').click()
  else { await page.click('[data-tour="profile"]'); await page.waitForTimeout(300); await page.click('[data-tour="reset"]'); await page.waitForTimeout(600); await page.click('[data-tour="help"]') }
  for (let i = 0; i < 13; i++) {
    const t0 = Date.now()
    await page.waitForTimeout(500)
    let s = await state()
    while (s.busy && Date.now() - t0 < 40000) { await page.waitForTimeout(250); s = await state() }
    await page.waitForTimeout(700)
    const info = await page.evaluate(() => ({ title: document.querySelector('[data-tour-card] h2')?.textContent, path: location.pathname }))
    console.log(`run ${run} step ${i + 1}: ${info.title} | ${info.path} | ${((Date.now() - t0) / 1000).toFixed(1)}s${s.busy ? ' STILL BUSY' : ''}${s.step !== i ? ' WRONG STEP' : ''}`)
    if (run === 1) await page.screenshot({ path: `${out}/step-${i + 1}-${w}.png` })
    if (i < 12) await page.click('[data-tour="tour-next"]')
  }
  const st = await page.evaluate(() => { const d = window.__demo.getState(); return { connection: d.connection, imports: d.imports, resolutions: Object.values(d.resolutions).map((r) => r.status), planned: d.plannedApplied.length, pending: d.pending.length } })
  console.log('state', JSON.stringify(st))
  await page.click('[data-tour="explore"]'); await page.waitForTimeout(400)
}
if (errs.length) console.log('ERRORS:\n' + [...new Set(errs)].join('\n'))
await browser.close()
