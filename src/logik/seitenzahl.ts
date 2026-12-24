import type { Format } from '../konfig/formate'
import { REGELN } from '../konfig/regeln'

export function seitenzahlGueltig(n: number, f: Format): boolean {
  const { min, max, schritt } = f.seiten
  return Number.isInteger(n) && n >= min && n <= max && (n - min) % schritt === 0
}

/** Nächste erlaubte Seitenzahl */
export function begrenze(n: number, f: Format): number {
  const { min, max, schritt } = f.seiten
  return Math.min(max, Math.max(min, min + Math.round((n - min) / schritt) * schritt))
}

export const vorschlagSeiten = (fotos: number, f: Format) => begrenze(fotos / REGELN.fotosProSeite.ideal, f)

export interface Rahmen { min: number; ideal: number; max: number }
export const rahmen = (seiten: number): Rahmen => ({
  min: Math.ceil(seiten * REGELN.fotosProSeite.min - 1e-9),
  ideal: Math.round(seiten * REGELN.fotosProSeite.ideal),
  max: Math.floor(seiten * REGELN.fotosProSeite.max + 1e-9),
})

export interface Ampel { farbe: 'gruen' | 'gelb' | 'rot'; rat: string }

/** Ampel und konkreter Rat, zum Beispiel "12 Fotos mehr oder 4 Seiten weniger" */
export function ampel(fotos: number, seiten: number, f: Format): Ampel {
  const r = rahmen(seiten)
  const { min, max, schritt } = f.seiten
  const n = (x: number, ein: string, mehr: string) => `${x} ${x === 1 ? ein : mehr}`
  if (fotos >= r.min && fotos <= r.max) return { farbe: 'gruen', rat: 'Passt gut zusammen' }
  if (fotos < r.min) {
    let s = seiten
    while (s - schritt >= min && fotos < rahmen(s).min) s -= schritt
    const teile = [`${n(r.min - fotos, 'Foto', 'Fotos')} mehr`]
    if (s < seiten && fotos >= rahmen(s).min) teile.push(`${n(seiten - s, 'Seite', 'Seiten')} weniger`)
    return { farbe: fotos >= r.min * (1 - REGELN.ampelGelbAnteil) ? 'gelb' : 'rot', rat: teile.join(' oder ') }
  }
  let s = seiten
  while (s + schritt <= max && fotos > rahmen(s).max) s += schritt
  const teile = [`${n(fotos - r.max, 'Foto', 'Fotos')} weniger`]
  if (s > seiten && fotos <= rahmen(s).max) teile.push(`${n(s - seiten, 'Seite', 'Seiten')} mehr`)
  return { farbe: fotos <= r.max * (1 + REGELN.ampelGelbAnteil) ? 'gelb' : 'rot', rat: teile.join(' oder ') }
}
