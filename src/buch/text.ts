import type { Gewicht, Textstil } from './design/typen'

export const PT = 25.4 / 72

/** Misst Textbreite bei Schriftgröße 1. Eingesteckt, damit Vorschau, Export und Tests dieselbe Rechnung nutzen. */
export interface Messer { breite(text: string, gewicht: Gewicht): number }

export interface Zeile { text: string; y: number }
export interface Textblock { zeilen: Zeile[]; hoehe: number; anzahl: number }

/** Bricht Text um. Zu lange Wörter werden getrennt, es fällt nie ein Zeichen weg. */
export function umbrechen(text: string, breite: number, stil: Textstil, messer: Messer, absatz = 0): Textblock {
  const g = stil.pt * PT
  const lh = g * stil.zeile
  const passt = (s: string) => messer.breite(s, stil.gewicht) * g <= breite + 1e-6
  const zeilen: Zeile[] = []
  let y = 0
  const lege = (t: string) => {
    zeilen.push({ text: t, y: y + lh / 2 + g * 0.34 })
    y += lh
  }
  const sauber = text.replace(/\r/g, '').replace(/\s+$/, '')
  if (!sauber.trim()) return { zeilen: [], hoehe: 0, anzahl: 0 }
  sauber.split('\n').forEach((teil, i) => {
    if (i) y += absatz
    let zeile = ''
    for (let wort of teil.split(/[ \t]+/)) {
      const versuch = zeile ? zeile + ' ' + wort : wort
      if (passt(versuch)) { zeile = versuch; continue }
      if (zeile) lege(zeile)
      while (!passt(wort)) {
        const z = Array.from(wort)
        let n = z.length - 1
        while (n > 1 && !passt(z.slice(0, n).join(''))) n--
        if (n < 1) break
        lege(z.slice(0, n).join(''))
        wort = z.slice(n).join('')
        if (z.length <= 1) break
      }
      zeile = wort
    }
    lege(zeile)
  })
  return { zeilen, hoehe: y, anzahl: zeilen.length }
}
