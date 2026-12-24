// Prüft den Testseiten-Export im Browser gegen "npm run preview"
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')
const b = await chromium.launch()
const p = await (await b.newContext({ viewport: { width: 820, height: 1180 }, hasTouch: true })).newPage()
p.on('console', (m) => m.type() === 'error' && console.log('Konsole:', m.text()))
p.on('pageerror', (e) => console.log('Fehler:', e.message))
await p.goto('http://localhost:4173/')
await p.getByRole('button', { name: 'Zu unserem Regal' }).click(); await p.getByRole('button', { name: 'Trotzdem hier weiter' }).click()
for (const f of ['a4hoch', 'a4quer', 'quadrat20']) {
  await p.getByRole('button', { name: 'Menü' }).click(); await p.getByRole('button', { name: 'Testseiten exportieren' }).click()
  await p.locator('select').selectOption(f)
  const t = Date.now()
  await p.getByRole('button', { name: 'Testseiten erstellen' }).click()
  await p.getByText(/^Fertig:/).waitFor({ timeout: 240000 })
  console.log(f, Date.now() - t, 'ms', await p.getByText(/^Fertig:/).textContent())
  const [d] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'ZIP laden' }).click()])
  await d.saveAs(`testdaten/test-${f}.zip`)
  await p.getByRole('button', { name: 'Schließen' }).click()
}
await b.close()
