// Bilder der Widmung in iPad-Größe, gegen "npm run preview"
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')
const b = await chromium.launch()
await Promise.all([['hoch', 820, 1180], ['quer', 1180, 820], ['safari', 1180, 700]].map(async ([n, width, height]) => {
  const p = await (await b.newContext({ viewport: { width, height }, deviceScaleFactor: 2, serviceWorkers: 'block' })).newPage()
  await p.goto('http://localhost:4173/'); await p.waitForTimeout(7000); await p.screenshot({ path: `testdaten/w-${n}.png` })
  console.log(n, 'Höhe', await p.evaluate(() => document.querySelector('.widmung').scrollHeight), 'von', height)
}))
await b.close()
