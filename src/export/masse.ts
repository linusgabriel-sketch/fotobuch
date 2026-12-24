import { DRUCK, type Format } from '../konfig/formate'
import type { Ausgabedatei } from '../druck/anbieter'

export const PX_PRO_MM = DRUCK.dpi / 25.4

/** Pixelmaß einer Datei. Doppelseiten sind immer exakt zwei gleich breite Hälften, der Falz liegt in der Bildmitte. */
export function exportMasse(format: Format, datei: Pick<Ausgabedatei, 'inhalt'>) {
  const mass = datei.inhalt.art === 'cover' ? format.buch : format.innen
  const teile = datei.inhalt.art === 'cover' ? 1 : datei.inhalt.seiten.length
  const z = 2 * DRUCK.zugabeMm
  const teilBreite = Math.round((mass.breite + z) * PX_PRO_MM)
  const hoehe = Math.round((mass.hoehe + z) * PX_PRO_MM)
  return { teile, teilBreite, breite: teilBreite * teile, hoehe }
}
