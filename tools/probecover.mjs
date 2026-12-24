// Zweites Cover aus dem Probeband: langer Titel, buntes Titelfoto
import { oeffne } from './durchlauf.mjs'
const { c, p } = await oeffne('testdaten/profil-probe')
const knopf = (name, o = {}) => p.getByRole('button', { name, ...o })
await knopf(/^Band 3/).click(); await knopf('Cover', { exact: true }).click()
await p.getByLabel('Titel').fill('Aserbaidschan'); await p.getByLabel('Route auf der Rückseite').fill('Von Baku\nbis in den Kaukasus')
await knopf('Titelfoto wählen').click(); await p.locator('.dialog .mini').nth(5).click(); await p.waitForTimeout(900)
await knopf('Prüfen & Export').click(); await knopf('Seiten exportieren').click(); await p.getByText(/^Fertig:/).waitFor({ timeout: 60000 })
const [d] = await Promise.all([p.waitForEvent('download'), knopf('ZIP laden').click()]); await d.saveAs('testdaten/probe2.zip')
await c.close()
