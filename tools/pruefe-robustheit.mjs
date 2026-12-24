// Offline, Abbrechen und Ersatzweg ohne Web Worker
import { createRequire } from 'node:module'
import { bilder, db, URL } from './durchlauf.mjs'
const { chromium } = createRequire(import.meta.url)('playwright')
const neu = async (b, vorher) => {
  const c = await b.newContext({ viewport: { width: 820, height: 1180 }, hasTouch: true })
  const p = await c.newPage(); p.setDefaultTimeout(20000)
  p.on('pageerror', (e) => console.log('SEITENFEHLER', e.message))
  if (vorher) await p.addInitScript(vorher)
  await p.goto(URL)
  await p.getByRole('button', { name: 'Zu unserem Regal' }).click(); await p.getByRole('button', { name: 'Trotzdem hier weiter' }).click()
  return { c, p, k: (n, o = {}) => p.getByRole('button', { name: n, ...o }) }
}
const testseiten = async (p, k) => { await k('Menü').click(); await k('Testseiten exportieren').click(); await k('Testseiten erstellen').click() }
const b = await chromium.launch()
// Zuerst allein, weil es auf den Zeitpunkt ankommt
await (async () => {
    const { p, k } = await neu(b)
    await testseiten(p, k); await p.getByText('2 von 13').waitFor(); await k('Abbrechen').click(); await p.locator('progress').waitFor({ state: 'detached' })
    console.log('Abbrechen: übrig gebliebene Dateien', (await db(p, 'exporte')).length)
  })()
await Promise.all([
  (async () => {
    const { c, p, k } = await neu(b)
    await p.waitForFunction(async () => (await navigator.serviceWorker.getRegistration())?.active?.state === 'activated')
    await c.setOffline(true); await p.reload(); await p.locator('.regal').waitFor()
    await testseiten(p, k); await p.getByText(/^Fertig:/).waitFor({ timeout: 60000 })
    console.log('Offline: Neustart und Export gehen')
  })(),
  (async () => {
    const { p, k } = await neu(b, () => { delete window.Worker })
    await testseiten(p, k); await p.getByText(/^Fertig:/).waitFor({ timeout: 60000 })
    console.log('Ohne Worker: Export im Hauptprogramm geht')
  })(),
  (async () => {
    // Randlose Seite mit großem Hochformatfoto und Import ohne Worker
    const { p, k } = await neu(b, () => { delete window.Worker })
    await k('Band 1 anlegen').click(); await p.getByLabel('Titel').fill('Test'); await k('Band anlegen', { exact: true }).click()
    const alle = bilder('urlaub1')
    await p.locator('input[type=file]').setInputFiles(alle.filter((f) => /IMG_0(019|057|037|074)/.test(f))) // 25, 75, 1, 2
    await p.locator('.karte .mini').nth(3).waitFor()
    await k('Auswählen', { exact: true }).click()
    for (let i = 0; i < 4; i++) { await k('Ja', { exact: true }).click(); await p.waitForTimeout(100) }
    await k('Buch', { exact: true }).click(); await p.locator('.film button').nth(2).click(); await p.waitForTimeout(500)
    await p.screenshot({ path: 'testdaten/r1.png' })
    console.log('Vorlagen:', (await db(p, 'baende'))[0].buch.slice(0, 8).map((s) => s.vorlageId).join())
    await p.setViewportSize({ width: 1180, height: 820 }); await p.locator('[data-lage=left], [data-lage=links] .waehlen').first().click({ position: { x: 8, y: 8 } }); await p.waitForTimeout(400)
    await p.screenshot({ path: 'testdaten/r2.png' })
  })(),
].map((x) => x.catch((e) => console.log('FEHLGESCHLAGEN', e.message.slice(0, 300)))))
await b.close()
