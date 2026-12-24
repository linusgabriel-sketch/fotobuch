import type { Format } from '../konfig/formate'

export const PREIS_UNBEKANNT = 'Preis bei dm prüfen'

export function preisCent(seiten: number, f: Format): number | null {
  const p = f.preis
  if (!p) return null
  return p.basisCent + Math.max(0, Math.ceil((seiten - p.basisSeiten) / p.schrittSeiten)) * p.schrittCent
}

export function preisText(seiten: number, f: Format): string {
  const c = preisCent(seiten, f)
  return c === null ? PREIS_UNBEKANNT : `${Math.floor(c / 100)},${String(c % 100).padStart(2, '0')} €`
}
