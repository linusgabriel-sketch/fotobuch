import type { BildArt, BuchDesign, Knoten } from './design/typen'

export interface Rechteck { x: number; y: number; b: number; h: number }

/** h = a * b + c für jede Breite b */
interface Gerade { a: number; c: number }

const blaetter = (k: Knoten): BildArt[] =>
  'foto' in k ? [k.foto] : ('zeile' in k ? k.zeile : k.spalte).flatMap(blaetter)

/**
 * Setzt einen Vorlagenbaum in eine Fläche: Zeilen haben gleiche Höhe, Spalten gleiche
 * Breite, der Block wird so groß wie möglich und mittig gesetzt. Deshalb passt dieselbe
 * Vorlage auf jedes Buchformat.
 */
export function setzeBlock(
  baum: Knoten, flaeche: Rechteck, abstand: number, unterzeile: number,
  bildformate: BuchDesign['bildformate'], eigen: number[],
): Rechteck[] {
  let i = 0
  const formate = blaetter(baum).map((art, n) => (art === 'eigen' ? eigen[n] ?? bildformate.quer : bildformate[art]))
  const geraden = new Map<Knoten, Gerade>()
  const rechne = (k: Knoten): Gerade => {
    let g: Gerade
    if ('foto' in k) g = { a: 1 / formate[i++], c: unterzeile }
    else if ('spalte' in k) {
      const t = k.spalte.map(rechne)
      g = { a: t.reduce((s, x) => s + x.a, 0), c: t.reduce((s, x) => s + x.c, 0) + abstand * (t.length - 1) }
    } else {
      const t = k.zeile.map(rechne)
      const s = t.reduce((n, x) => n + 1 / x.a, 0)
      g = { a: 1 / s, c: (t.reduce((n, x) => n + x.c / x.a, 0) - abstand * (t.length - 1)) / s }
    }
    geraden.set(k, g)
    return g
  }
  const g = rechne(baum)
  const b = Math.min(flaeche.b, (flaeche.h - g.c) / g.a)
  const h = g.a * b + g.c
  const aus: Rechteck[] = []
  const lege = (k: Knoten, x: number, y: number, breite: number) => {
    const { a, c } = geraden.get(k)!
    const hoehe = a * breite + c
    if ('foto' in k) aus.push({ x, y, b: breite, h: hoehe - unterzeile })
    else if ('spalte' in k) {
      for (const t of k.spalte) {
        lege(t, x, y, breite)
        const gt = geraden.get(t)!
        y += gt.a * breite + gt.c + abstand
      }
    } else {
      for (const t of k.zeile) {
        const gt = geraden.get(t)!
        const bt = (hoehe - gt.c) / gt.a
        lege(t, x, y, bt)
        x += bt + abstand
      }
    }
  }
  lege(baum, flaeche.x + (flaeche.b - b) / 2, flaeche.y + (flaeche.h - h) / 2, b)
  return aus
}

/** Anteil des Fotos, der beim Füllen des Platzes wegfällt (0 = nichts) */
export function beschnitt(fotoFormat: number, platzFormat: number): number {
  const r = fotoFormat / platzFormat
  return 1 - Math.min(r, 1 / r)
}

/** Sucht die Variante mit wenig Beschnitt und wenig leerer Fläche. */
export function besteVariante(
  varianten: Knoten[], formate: number[], flaeche: Rechteck, abstand: number, bildformate: BuchDesign['bildformate'],
): { baum: Knoten; kosten: number } {
  let beste = { baum: varianten[0], kosten: Infinity }
  for (const baum of varianten) {
    const plaetze = setzeBlock(baum, flaeche, abstand, 0, bildformate, formate)
    const weg = plaetze.map((p, i) => beschnitt(formate[i] ?? p.b / p.h, p.b / p.h))
    const gefuellt = plaetze.reduce((s, p) => s + p.b * p.h, 0) / (flaeche.b * flaeche.h)
    const kosten = 3 * weg.reduce((s, x) => s + x, 0) / weg.length + 2 * Math.max(...weg) + (1 - gefuellt)
    if (kosten < beste.kosten - 1e-9) beste = { baum, kosten }
  }
  return beste
}
