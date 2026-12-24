import { designVon } from '../buch/design'
import type { Band } from '../modell/typen'

/** Bände aus der Zeit vor dem endgültigen Design: Fotos, Auswahl und Texte bleiben, die Seiten werden neu angeordnet. */
export function ergaenze(b: Band): Band {
  if (b.farbe) return b
  return {
    ...b, buch: null, farbe: designVon(b.designVersion).farben.band, farbeVonHand: false, ortUeberall: false,
    cover: { foto: b.cover.foto, route: '', ruecken: null },
  }
}
