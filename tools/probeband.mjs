// Probeband im endgültigen Design: zwei Urlaube, drei Orte, alle Vorlagen, bis zum Export.
// Erwartet python3 -I tools/probebilder.py testdaten/probe und "npm run preview".
import { rmSync } from 'node:fs'
import { bilder, db, oeffne } from './durchlauf.mjs'
rmSync('testdaten/profil-probe', { recursive: true, force: true })
const { c, p } = await oeffne('testdaten/profil-probe')
const knopf = (name, o = {}) => p.getByRole('button', { name, ...o })
const bild = (n) => p.screenshot({ path: `testdaten/p-${n}.png` })
await p.waitForTimeout(6000); await bild('widmung')
await p.setViewportSize({ width: 1180, height: 820 }); await p.waitForTimeout(300); await bild('widmung-quer'); await p.setViewportSize({ width: 820, height: 1180 })
await knopf('Zu unserem Regal').click(); await knopf('Trotzdem hier weiter').click()
await knopf('Band 1 anlegen').click()
await p.getByLabel('Band', { exact: true }).fill('3')
await p.getByLabel('Titel').fill('Portugal')
await p.getByLabel('Name').first().fill('Portugal')
await knopf('Weiteren Urlaub hinzufügen').click()
await p.getByLabel('Name').nth(1).fill('Aserbaidschan')
await bild('anlegen')
await knopf('Band anlegen', { exact: true }).click()
const alle = bilder('probe').sort()
const lade = async (n, d) => {
  await p.locator('input[type=file]').nth(n).setInputFiles(d)
  await p.locator('progress').waitFor({ state: 'attached' }); await p.locator('progress').waitFor({ state: 'detached', timeout: 60000 })
  if (await knopf('Verstanden').count()) await knopf('Verstanden').click()
}
await lade(0, alle.filter((f) => f.includes('/a')))
await lade(1, alle.filter((f) => f.includes('/b')))
// Auswahl und Texte abkürzen
const texte = { 'a05.jpg': 'Letzter Abend in Lagos', 'a12.jpg': 'Letzter Abend in Lagos. Wir sind geblieben, bis es ganz dunkel war.', 'b33.jpg': 'Der Fahrer kannte jede Kurve und erzählte uns die ganze Zeit von seinen Töchtern, die auch einmal ans Meer möchten. Danach gab es Tee mit Kirschen.' }
await p.evaluate((texte) => new Promise((ja) => { const r = indexedDB.open('fotobuch'); r.onsuccess = () => { const t = r.result.transaction('fotos', 'readwrite'), s = t.objectStore('fotos'); s.getAll().onsuccess = (e) => e.target.result.forEach((f) => s.put({ ...f, entscheidung: 'ja', beschriftung: texte[f.name] ?? '' })); t.oncomplete = () => { r.result.close(); ja() } } }), texte)
await p.reload()
await knopf('Gliedern').click()
for (const [k, n, ort] of [[0, 0, 'Sintra'], [0, 13, 'Lagos'], [1, 9, 'Şəki']]) {
  await p.locator('section.karte').nth(k).locator('.mini').nth(n).click()
  await p.getByLabel('Ab diesem Foto beginnt der Ort').fill(ort); await knopf('Ort speichern').click()
}
await bild('gliedern')
await knopf('Buch', { exact: true }).click()
await p.locator('.seite canvas').first().waitFor(); await p.waitForTimeout(700)
const buch = async () => (await db(p, 'baende'))[0].buch
// Großer Text auf der ersten Zweierseite im zweiten Urlaub, danach eine Viererseite
const setze = async (i, vorlage) => { await p.locator('.film button').nth(Math.floor((i + 1) / 2)).click(); await p.waitForTimeout(300); await p.locator(`[data-seite="${i + 1}"] .waehlen`).click({ position: { x: 8, y: 8 } }); await knopf(vorlage, { exact: true }).click() }
let b = await buch()
let i = b.findIndex((s, j) => j > 6 && s.vorlageId === 'zwei')
await setze(i, 'Großer Text'); await p.locator('textarea').fill('Mit der 28 einmal quer durch die ganze Stadt'); await p.waitForTimeout(300); await bild('text'); await knopf('Fertig').click()
b = await buch()
if (!b.some((s) => s.vorlageId === 'vier')) { i = b.findIndex((s, j) => j > i && s.vorlageId === 'drei'); await setze(i, 'Vier Fotos') }
b = await buch()
console.log(b.length, 'Seiten:', b.map((s) => s.vorlageId).join(' '))
// Banner beim Ausschnitt sichtbar?
const n = await p.evaluate(() => 0)
await p.locator('.film button').nth(2).click(); await p.waitForTimeout(400); await bild('buch')
await p.locator('.fotoplatz').first().click(); await knopf('Ausschnitt').click(); await p.waitForTimeout(400); await bild('ausschnitt'); await knopf('Abbrechen').click()
await knopf('Cover', { exact: true }).click(); await p.waitForTimeout(900); await bild('cover')
await p.locator('.farbe').first().waitFor()
console.log('Farben', await p.locator('.farbe').evaluateAll((x) => x.map((e) => e.getAttribute('aria-label'))))
const exportiere = async (ziel) => {
  await knopf('Prüfen & Export').click(); await p.waitForTimeout(300)
  console.log('Prüfliste:', (await p.locator('.befund b').allTextContents()).join(' | '))
  await bild('export')
  await knopf('Seiten exportieren').click()
  if (await knopf('Trotzdem exportieren').count()) await knopf('Trotzdem exportieren').click()
  await p.getByText(/^Fertig:/).waitFor({ timeout: 90000 })
  const [d] = await Promise.all([p.waitForEvent('download'), knopf('ZIP laden').click()]); await d.saveAs(`testdaten/${ziel}.zip`)
}
await exportiere('probe1')
// Seitenzahl ändert sich nach dem Export
await knopf('Mehr Seiten').click(); await p.waitForTimeout(300)
console.log('Hinweis:', await p.getByText('Cover neu exportieren').count() === 1)
await knopf('Buch', { exact: true }).click(); await knopf('Rückgängig').click()
await knopf('‹ Regal').click(); await p.waitForTimeout(400); await bild('regal')
await c.close()
