import { DRUCK, type Format } from '../konfig/formate'
import type { Ausgabedatei } from '../druck/anbieter'

export const PX_PRO_MM = DRUCK.dpi / 25.4

/**
 * Pixelmaß einer Datei. Doppelseiten sind exakt zwei gleich breite Hälften, der Falz liegt
 * in der Bildmitte. Das Cover wird nur zum Rendern in zwei Hälften geteilt.
 */
export function exportMasse(format: Format, datei: Pick<Ausgabedatei, 'inhalt'>) {
  const { inhalt } = datei
  if (inhalt.art === 'cover') {
    const b = 2 * (format.cover.beschnittSeite + format.buch.breite) + inhalt.rueckenMm
    const h = format.buch.hoehe + 2 * format.cover.beschnittOben
    // Über der Grenze von dm sinkt die Auflösung gerade so weit wie nötig
    const pxProMm = Math.min(PX_PRO_MM, Math.sqrt((DRUCK.maxMegapixel * 0.995e6) / (b * h)))
    const teilBreite = Math.round((b * pxProMm) / 2)
    return { teile: 2, teilBreite, breite: teilBreite * 2, hoehe: Math.round(h * pxProMm), pxProMm, dpi: Math.round(pxProMm * 25.4) }
  }
  const z = 2 * DRUCK.zugabeMm
  const teile = inhalt.seiten.length
  const teilBreite = Math.round((format.innen.breite + z) * PX_PRO_MM)
  const hoehe = Math.round((format.innen.hoehe + z) * PX_PRO_MM)
  return { teile, teilBreite, breite: teilBreite * teile, hoehe, pxProMm: PX_PRO_MM, dpi: DRUCK.dpi as number }
}
