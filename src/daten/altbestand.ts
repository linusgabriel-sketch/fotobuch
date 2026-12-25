import { designVon } from '../buch/design'
import { FORMATE, STANDARD_FORMAT } from '../konfig/formate'
import type { Band } from '../modell/typen'

/**
 * Bringt ältere Bände auf den heutigen Stand. Fotos, Auswahl und Bildtexte bleiben immer erhalten.
 * Bei altem Design oder einem nicht mehr angebotenen Format werden nur die Seiten neu angeordnet.
 */
export function ergaenze(b: Band): Band {
  if (!FORMATE[b.formatId]) b = { ...b, formatId: STANDARD_FORMAT, buch: null, seitenWunsch: null, ...(b.farbe ? { cover: { ...b.cover, ruecken: null } } : {}) }
  if (b.farbe) return b
  return {
    ...b, buch: null, farbe: designVon(b.designVersion).farben.band, farbeVonHand: false, ortUeberall: false,
    cover: { foto: b.cover.foto, route: '', ruecken: null },
  }
}
