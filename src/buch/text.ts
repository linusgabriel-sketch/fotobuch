import type { BuchDesign, Schriftart, Textstil } from './design/typen'

/** Misst Textbreite bei Schriftgröße 1. Eingesteckt, damit Vorschau, Export und Tests dieselbe Rechnung nutzen. */
export interface Messer { breite(text: string, schrift: Schriftart, gewicht: number): number }

export interface Satz {
  zeilen: string[]
  mm: number
  /** Breite der längsten Zeile */
  breite: number
  /** Von der Oberkante der Versalien der ersten bis zur Grundlinie der letzten Zeile */
  hoehe: number
  /** Passt der Text nach den Regeln? Gesetzt wird er in jedem Fall vollständig. */
  passt: boolean
}

const woerter = (t: string) => t.trim().split(/\s+/).filter(Boolean)
const breiteVon = (t: string, s: Textstil, m: Messer) => m.breite(t, s.schrift, s.gewicht)

export const satzHoehe = (n: number, mm: number, s: Textstil, d: BuchDesign) =>
  n ? d.schriften[s.schrift].versalhoehe * mm + (n - 1) * mm * s.zeile : 0

function fertig(zeilen: string[], mm: number, s: Textstil, d: BuchDesign, m: Messer, passt: boolean): Satz {
  return { zeilen, mm, passt, breite: Math.max(0, ...zeilen.map((z) => breiteVon(z, s, m) * mm)), hoehe: satzHoehe(zeilen.length, mm, s, d) }
}

/**
 * Verteilt Wörter ausgewogen auf genau n Zeilen: Die längste Zeile wird so kurz wie möglich.
 * In der letzten Zeile steht nie ein einzelnes Wort, solange es anders geht.
 */
export function ausgewogen(text: string, n: number, s: Textstil, m: Messer): string[] | null {
  const w = woerter(text)
  if (w.length < n) return null
  const versuche = (minLetzte: number) => {
    const best = new Map<string, { max: number; quadrat: number; zeilen: string[] } | null>()
    const loese = (ab: number, rest: number): { max: number; quadrat: number; zeilen: string[] } | null => {
      const k = `${ab}/${rest}`
      if (best.has(k)) return best.get(k)!
      let sieger: { max: number; quadrat: number; zeilen: string[] } | null = null
      if (rest === 1) {
        if (w.length - ab >= minLetzte) { const z = w.slice(ab).join(' '), b = breiteVon(z, s, m); sieger = { max: b, quadrat: b * b, zeilen: [z] } }
      } else for (let bis = ab + 1; bis <= w.length - rest + 1; bis++) {
        const danach = loese(bis, rest - 1)
        if (!danach) continue
        const z = w.slice(ab, bis).join(' '), b = breiteVon(z, s, m)
        const max = Math.max(b, danach.max), quadrat = b * b + danach.quadrat
        if (!sieger || max < sieger.max - 1e-9 || (Math.abs(max - sieger.max) < 1e-9 && quadrat < sieger.quadrat)) sieger = { max, quadrat, zeilen: [z, ...danach.zeilen] }
      }
      best.set(k, sieger)
      return sieger
    }
    return loese(0, n)?.zeilen ?? null
  }
  return (n > 1 ? versuche(2) : null) ?? versuche(1)
}

/** Fließtext in fester Größe auf so wenigen Zeilen wie nötig, ausgewogen umbrochen */
export function setzeZeilen(text: string, breite: number, maxZeilen: number, s: Textstil, d: BuchDesign, m: Messer): Satz {
  const w = woerter(text)
  if (!w.length) return fertig([], s.mm, s, d, m, true)
  for (let n = 1; n <= w.length; n++) {
    const z = ausgewogen(text, n, s, m)!
    // Lässt sich ein einzelnes Schlusswort nur mit einer Zeile mehr vermeiden, dann so
    const einsam = n > 1 && w.length > 2 && woerter(z.at(-1)!).length === 1
    if (z.every((x) => breiteVon(x, s, m) * s.mm <= breite + 1e-6) && !(einsam && n < maxZeilen)) return fertig(z, s.mm, s, d, m, n <= maxZeilen)
  }
  return fertig(w, s.mm, s, d, m, false)
}

/** Name in einer Zeile: verkleinern bis zur Grenze, danach zwei Zeilen. */
export function setzeName(text: string, breite: number, s: Textstil, d: BuchDesign, m: Messer): Satz {
  const t = woerter(text).join(' ')
  if (!t) return fertig([], s.mm, s, d, m, true)
  const passend = (zeilen: string[]) => Math.min(s.mm, breite / Math.max(...zeilen.map((z) => breiteVon(z, s, m))))
  const klein = s.mm * d.kleinster
  const eine = passend([t])
  if (eine >= klein - 1e-9) return fertig([t], eine, s, d, m, true)
  const z = ausgewogen(t, 2, s, m)
  if (!z) return fertig([t], eine, s, d, m, false)
  const mm = passend(z)
  return fertig(z, mm, s, d, m, mm >= klein - 1e-9)
}

/** Großer Text: so groß, dass die längste Zeile die Breite füllt, höchstens die Größe des Stils */
export function setzeGross(text: string, breite: number, s: Textstil, d: BuchDesign, m: Messer): Satz {
  const w = woerter(text)
  if (!w.length) return fertig([], s.mm, s, d, m, true)
  let beste: Satz | null = null
  for (let n = 1; n <= Math.min(d.gross.maxZeilen, w.length); n++) {
    const z = ausgewogen(text, n, s, m)!
    if (n > 1 && w.length > 2 && woerter(z.at(-1)!).length === 1) continue
    const mm = breite / Math.max(...z.map((x) => breiteVon(x, s, m)))
    // Mehr Zeilen nur, solange die Breite noch gefüllt wird
    if (beste && mm > s.mm) break
    beste = fertig(z, Math.min(mm, s.mm), s, d, m, text.trim().length <= d.gross.maxZeichen)
  }
  return beste ?? fertig([w.join(' ')], breite / breiteVon(w.join(' '), s, m), s, d, m, true)
}

/** Zeilen untereinander wie eingegeben; lange Zeilen werden schmaler gesetzt */
export function setzeListe(text: string, breite: number, s: Textstil, d: BuchDesign, m: Messer): Satz {
  const zeilen = text.split('\n').map((z) => z.trim()).filter(Boolean)
  if (!zeilen.length) return fertig([], s.mm, s, d, m, true)
  const mm = Math.min(s.mm, breite / Math.max(...zeilen.map((z) => breiteVon(z, s, m))))
  return fertig(zeilen, mm, s, d, m, mm >= s.mm * d.kleinster - 1e-9)
}

/** Große Umlaute ragen über die Versalhöhe hinaus (Anteil der Schriftgröße) */
export const ueberstand = (zeile: string) => ([...zeile].some((c) => c !== c.toLowerCase() && c.normalize('NFD').length > 1) ? 0.2 : 0)
/** Unterlängen (Anteil der Schriftgröße) */
export const UNTERLAENGE = 0.22
