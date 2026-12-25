import type { Abschnitt, Foto, Urlaub } from '../modell/typen'
import { sortiert, stelle } from './fotos'

export interface Ablage { fotoId: string; seite: 'vor' | 'nach' }

/** Bei welchem gewählten Foto beginnt welcher Ort? */
export function ortJeFoto(u: Urlaub, folge: Foto[]): Map<string, Abschnitt> {
  const aus = new Map<string, Abschnitt>()
  const stellen = u.abschnitte.map((a) => ({ a, i: folge.findIndex((f) => f.id === a.abFotoId) })).filter((x) => x.i >= 0).sort((a, b) => a.i - b.i)
  for (const { a, i } of stellen) {
    const ziel = folge.slice(i).find((f) => f.entscheidung === 'ja')
    if (ziel) aus.set(ziel.id, a)
  }
  return aus
}

/**
 * Neue Plätze, damit die Fotos in genau dieser Reihenfolge stehen. Ändert so wenige wie möglich:
 * normalerweise nur das verschobene, bei gleicher Zeit oder fehlendem Datum auch die Nachbarn.
 */
export function raenge(folge: Foto[], id: string): Map<string, number> {
  const p = folge.findIndex((f) => f.id === id)
  let l = p - 1
  while (l >= 0 && stelle(folge[l]) === Infinity) l--
  let r = p + 1
  const lo0 = l >= 0 ? stelle(folge[l]) : -Infinity
  while (r < folge.length && stelle(folge[r]) <= lo0) r++
  for (;;) {
    const n = r - l - 1
    const hi = r < folge.length ? stelle(folge[r]) : Infinity
    const lo = l >= 0 ? lo0 : hi === Infinity ? 0 : hi - n - 1
    const schritt = hi === Infinity ? 1 : (hi - lo) / (n + 1)
    if (schritt < 1e-5 && r < folge.length) { r++; continue }
    return new Map(folge.slice(l + 1, r).map((f, i) => [f.id, lo + schritt * (i + 1)]))
  }
}

export interface Verschoben { raenge: Map<string, number>; abschnitte: Abschnitt[]; entfernterOrt: string | null }

/** Legt ein Foto innerhalb seines Urlaubs woanders ab. Orte bleiben an ihrer Stelle. null = nichts zu tun. */
export function verschiebe(u: Urlaub, fotosImUrlaub: Foto[], id: string, ziel: Ablage): Verschoben | null {
  const alt = sortiert(fotosImUrlaub)
  const i = alt.findIndex((f) => f.id === id)
  if (i < 0 || id === ziel.fotoId || !alt.some((f) => f.id === ziel.fotoId)) return null
  const naechstes = alt.slice(i + 1).find((f) => f.entscheidung === 'ja')
  const vorheriges = alt.slice(0, i).reverse().find((f) => f.entscheidung === 'ja')
  const orte = ortJeFoto(u, alt)
  if (ziel.seite === 'vor' && ziel.fotoId === naechstes?.id && !orte.has(naechstes.id)) return null
  if (ziel.seite === 'nach' && ziel.fotoId === vorheriges?.id && !orte.has(id)) return null

  const rest = alt.filter((f) => f.id !== id)
  const p = rest.findIndex((f) => f.id === ziel.fotoId) + (ziel.seite === 'nach' ? 1 : 0)
  const neu = [...rest.slice(0, p), alt[i], ...rest.slice(p)]

  let abschnitte = u.abschnitte, entfernterOrt: string | null = null
  const eigener = abschnitte.find((a) => a.abFotoId === id)
  if (eigener) {
    // Der Ort beginnt jetzt beim nächsten Foto. War es das einzige, gibt es ihn nicht mehr.
    if (naechstes && !orte.has(naechstes.id)) abschnitte = abschnitte.map((a) => (a === eigener ? { ...a, abFotoId: naechstes.id } : a))
    else { abschnitte = abschnitte.filter((a) => a !== eigener); entfernterOrt = eigener.titel }
  }
  // Vor das erste Foto eines Ortes gelegt: gehört dann zu diesem Ort
  if (ziel.seite === 'vor') abschnitte = abschnitte.map((a) => (a.abFotoId === ziel.fotoId ? { ...a, abFotoId: id } : a))
  const gleich = neu.every((f, j) => f.id === alt[j].id)
  return { raenge: gleich ? new Map() : raenge(neu, id), abschnitte, entfernterOrt }
}

/** Fotos bekamen ein anderes Datum: Wandert ein erstes Foto weg, beginnt der Ort beim nächsten. */
export function orteNachDatum(u: Urlaub, vorher: Foto[], nachher: Foto[], bewegt: Set<string>): Abschnitt[] {
  const alt = sortiert(vorher), neu = sortiert(nachher)
  return u.abschnitte.map((a) => {
    if (!bewegt.has(a.abFotoId)) return a
    const ja = (f: Foto) => f.entscheidung === 'ja'
    const nach = alt.slice(alt.findIndex((f) => f.id === a.abFotoId) + 1).find((f) => ja(f) && !bewegt.has(f.id))
    if (!nach || u.abschnitte.some((x) => x.abFotoId === nach.id)) return a
    const stehtNochDavor = neu.slice(neu.findIndex((f) => f.id === a.abFotoId) + 1).find((f) => ja(f) && !bewegt.has(f.id))?.id === nach.id
    return stehtNochDavor ? a : { ...a, abFotoId: nach.id }
  })
}
