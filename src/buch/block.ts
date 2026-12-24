import type { Knoten } from './design/typen'

export interface Rechteck { x: number; y: number; b: number; h: number }

/** Teilt eine Fläche lückenlos in Bildplätze, dazwischen liegt die Fuge. */
export function teileFlaeche(k: Knoten, r: Rechteck, fuge: number): Rechteck[] {
  if (k === 'foto') return [r]
  const zeile = 'zeile' in k
  const kinder = zeile ? k.zeile : k.spalte
  const summe = k.anteile.reduce((s, x) => s + x, 0)
  const frei = (zeile ? r.b : r.h) - fuge * (kinder.length - 1)
  let ort = zeile ? r.x : r.y
  return kinder.flatMap((kind, i) => {
    const l = (frei * k.anteile[i]) / summe
    const teil = zeile ? { x: ort, y: r.y, b: l, h: r.h } : { x: r.x, y: ort, b: r.b, h: l }
    ort += l + fuge
    return teileFlaeche(kind, teil, fuge)
  })
}

/** Zieht jede Kante, die auf dem Seitenrand liegt, in den Beschnitt */
export function bisInDenBeschnitt(r: Rechteck, breite: number, hoehe: number, z: number): Rechteck {
  const e = 1e-6
  const x = r.x < e ? r.x - z : r.x, y = r.y < e ? r.y - z : r.y
  return {
    x, y,
    b: (r.x + r.b > breite - e ? r.x + r.b + z : r.x + r.b) - x,
    h: (r.y + r.h > hoehe - e ? r.y + r.h + z : r.y + r.h) - y,
  }
}

/** Anteil des Fotos, der beim Füllen des Platzes wegfällt (0 = nichts) */
export function beschnitt(fotoFormat: number, platzFormat: number): number {
  const r = fotoFormat / platzFormat
  return 1 - Math.min(r, 1 / r)
}
