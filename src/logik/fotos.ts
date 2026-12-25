import { REGELN } from '../konfig/regeln'
import type { Band, Foto, Urlaub } from '../modell/typen'
import { sekunden } from './zeit'

/** Stelle in der Reihenfolge: von Hand gelegt oder nach Aufnahmezeit. Ohne beides ganz am Ende. */
export const stelle = (f: Foto) => f.rang ?? (f.aufnahme ? sekunden(f.aufnahme) + Number('0.' + (f.subsek || '0')) : Infinity)

/** Aufnahmezeit mit Sekundenbruchteil, dann Name. Fotos ohne Zeit stehen am Ende. */
export function vergleiche(a: Foto, b: Foto): number {
  const x = stelle(a), y = stelle(b)
  if (x !== y) return x < y ? -1 : 1
  return a.name.localeCompare(b.name, 'de', { numeric: true }) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
}

export const sortiert = (fotos: Iterable<Foto>) => [...fotos].sort(vergleiche)

/** Alle Fotos in Buchreihenfolge: Urlaub für Urlaub, darin chronologisch */
export const inBuchfolge = (band: Band, fotos: Iterable<Foto>) => {
  const alle = sortiert(fotos)
  return band.urlaube.flatMap((u) => alle.filter((f) => f.urlaubId === u.id))
}

/** Kurz nacheinander entstandene Fotos. Erwartet sortierte Fotos eines Urlaubs. */
export function gruppen(fotos: Foto[], abstand: number = REGELN.gruppeSekunden): Foto[][] {
  const aus: Foto[][] = []
  for (const f of fotos) {
    const vor = aus.at(-1)?.at(-1)
    if (vor?.aufnahme && f.aufnahme && vor.urlaubId === f.urlaubId && Math.abs(sekunden(f.aufnahme) - sekunden(vor.aufnahme)) <= abstand) aus.at(-1)!.push(f)
    else aus.push([f])
  }
  return aus
}

export function entfernungKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const r = Math.PI / 180
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lon - a.lon) * r) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(h))
}

/** Stellen, an denen der Ort deutlich wechselt */
export function ortsvorschlaege(fotos: Foto[], schwelle: number = REGELN.ortswechselKm): { fotoId: string; km: number }[] {
  const aus: { fotoId: string; km: number }[] = []
  let anker: { lat: number; lon: number } | null = null
  for (const f of fotos) {
    if (f.lat === null || f.lon === null) continue
    const hier = { lat: f.lat, lon: f.lon }
    if (!anker) { anker = hier; continue }
    const km = entfernungKm(anker, hier)
    if (km >= schwelle) { aus.push({ fotoId: f.id, km }); anker = hier }
  }
  return aus
}

/**
 * Zu welchem gewählten Foto gehört jede Zwischenüberschrift? Ist das Ankerfoto nicht
 * gewählt, rückt sie auf das nächste gewählte Foto.
 */
export function ueberschriftenJeFoto(u: Urlaub, alleImUrlaub: Foto[], gewaehlt: Set<string>): Map<string, string> {
  const aus = new Map<string, string>()
  const folge = sortiert(alleImUrlaub)
  const stellen = u.abschnitte
    .map((a) => ({ titel: a.titel.trim(), i: folge.findIndex((f) => f.id === a.abFotoId) }))
    .filter((a) => a.i >= 0 && a.titel)
    .sort((a, b) => a.i - b.i)
  for (const { titel, i } of stellen) {
    const ziel = folge.slice(i).find((f) => gewaehlt.has(f.id))
    // Liegt zwischen zwei Überschriften kein gewähltes Foto, gilt die spätere
    if (ziel) aus.set(ziel.id, titel)
  }
  return aus
}
