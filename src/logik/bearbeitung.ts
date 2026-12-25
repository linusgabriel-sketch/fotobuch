import type { Bearbeitung, Foto } from '../modell/typen'

export const UNBEARBEITET: Bearbeitung = { drehung: 0, winkel: 0, schnitt: { x: 0, y: 0, b: 1, h: 1 } }
export const MAX_WINKEL = 15

export const istUnbearbeitet = (b: Bearbeitung) =>
  b.drehung === 0 && Math.abs(b.winkel) < 0.05 && b.schnitt.b > 0.998 && b.schnitt.h > 0.998

/** Pixel des Originals, vor Drehen und Zuschneiden */
export const rohmasse = (f: Pick<Foto, 'breite' | 'hoehe' | 'roh'>) => f.roh ?? { breite: f.breite, hoehe: f.hoehe }

/** Größe des Bildes nach der Vierteldrehung */
export const gedreht = (breite: number, hoehe: number, drehung: number) =>
  drehung % 180 ? { breite: hoehe, hoehe: breite } : { breite, hoehe }

/** So stark muss das schräg gestellte Bild wachsen, damit keine leeren Ecken bleiben */
export function fuellfaktor(breite: number, hoehe: number, winkel: number): number {
  if (!winkel) return 1
  const w = Math.abs(winkel) * Math.PI / 180
  return (Math.cos(w) + Math.sin(w) * Math.max(breite / hoehe, hoehe / breite)) * 1.002
}

/** Echte Pixel, die nach der Bearbeitung übrig bleiben */
export function ergebnismasse(roh: { breite: number; hoehe: number }, b: Bearbeitung) {
  const g = gedreht(roh.breite, roh.hoehe, b.drehung), s = fuellfaktor(g.breite, g.hoehe, b.winkel)
  return { breite: Math.max(1, Math.round(g.breite * b.schnitt.b / s)), hoehe: Math.max(1, Math.round(g.hoehe * b.schnitt.h / s)) }
}

/** Eine Vierteldrehung nach rechts, der Zuschnitt dreht sich mit */
export function dreheRechts(b: Bearbeitung): Bearbeitung {
  const { x, y, b: br, h } = b.schnitt
  return { ...b, drehung: ((b.drehung + 90) % 360) as Bearbeitung['drehung'], schnitt: { x: 1 - y - h, y: x, b: h, h: br } }
}
export const dreheLinks = (b: Bearbeitung) => dreheRechts(dreheRechts(dreheRechts(b)))

export type Griff = 'mitte' | 'nw' | 'n' | 'no' | 'o' | 'so' | 's' | 'sw' | 'w'

/** Verschiebt den Rahmen oder zieht an einem Griff. dx und dy sind Anteile des Bildes. */
export function zieheSchnitt(s: Bearbeitung['schnitt'], g: Griff, dx: number, dy: number, min = 0.1): Bearbeitung['schnitt'] {
  const k = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
  if (g === 'mitte') return { ...s, x: k(s.x + dx, 0, 1 - s.b), y: k(s.y + dy, 0, 1 - s.h) }
  let l = s.x, o = s.y, r = s.x + s.b, u = s.y + s.h
  if (g === 'nw' || g === 'w' || g === 'sw') l = k(l + dx, 0, r - min)
  if (g === 'no' || g === 'o' || g === 'so') r = k(r + dx, l + min, 1)
  if (g === 'nw' || g === 'n' || g === 'no') o = k(o + dy, 0, u - min)
  if (g === 'sw' || g === 's' || g === 'so') u = k(u + dy, o + min, 1)
  return { x: l, y: o, b: r - l, h: u - o }
}
