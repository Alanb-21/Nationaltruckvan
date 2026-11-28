// Ad-hoc QA: open a page, run clicks, take full-page or viewport shots. Usage: node qa/flow.mjs <json steps>
import { chromium } from 'playwright'
const steps = JSON.parse(process.argv[2])
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium_headless_shell' })
const p = await b.newPage({ viewport: { width: steps.w ?? 1440, height: steps.h ?? 900 } })
const errs = []
p.on('pageerror', (e) => errs.push(e.message))
p.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
await p.goto('http://localhost:5173' + steps.url, { waitUntil: 'networkidle' })
await p.evaluate(() => localStorage.clear()); await p.reload({ waitUntil: 'networkidle' })
await p.getByText('Explore on my own').click().catch(() => {})
await p.goto('http://localhost:5173' + steps.url, { waitUntil: 'networkidle' })
await p.waitForTimeout(600)
for (const s of steps.do ?? []) {
  if (s.click) { await p.locator(s.click).first().click(); await p.waitForTimeout(s.wait ?? 700) }
  if (s.goto) { await p.goto('http://localhost:5173' + s.goto, { waitUntil: 'networkidle' }); await p.waitForTimeout(900) }
  if (s.eval) { await p.evaluate(s.eval); await p.waitForTimeout(500) }
  if (s.shot) { if (s.el) { await p.locator(s.el).first().scrollIntoViewIfNeeded(); await p.locator(s.el).first().screenshot({ path: s.shot }) } else await p.screenshot({ path: s.shot, fullPage: !!s.full }) }
}
if (errs.length) console.log('ERRORS:\n' + [...new Set(errs)].join('\n'))
await b.close()
