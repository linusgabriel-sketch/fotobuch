import type { BuchDesign, Schriftart } from '../design/typen'
import type { Messer } from '../text'

const LATIN = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD'
const LATIN_EXT = 'U+0100-0130,U+0132-0151,U+0154-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF'
const GRIECHISCH = 'U+0370-0377,U+037A-037F,U+0384-038A,U+038C,U+038E-03A1,U+03A3-03FF'
const KYRILLISCH = 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116'

const url = import.meta.glob<string>('./v1/*.woff2', { eager: true, query: '?url', import: 'default' })
const BEREICHE = { latin: LATIN, 'latin-ext': LATIN_EXT, greek: GRIECHISCH, cyrillic: KYRILLISCH } as const
const v1 = (datei: string, familie: string, gewichte: number[], bereiche: (keyof typeof BEREICHE)[]) =>
  gewichte.flatMap((g) => bereiche.map((b) => ({ familie, gewicht: g, bereich: BEREICHE[b], url: url[`./v1/${datei}-${b}-${g}-normal.woff2`] })))

/** Schriftsätze je Design. Dateien liegen in der App und kommen nie aus dem Netz. */
const SAETZE: Record<string, { familie: string; gewicht: number; bereich: string; url: string }[]> = {
  v1: [
    ...v1('unbounded', 'Buch Unbounded', [400, 500, 700, 800], ['latin', 'latin-ext', 'cyrillic']),
    ...v1('inter-tight', 'Buch Inter Tight', [400, 500], ['latin', 'latin-ext', 'greek', 'cyrillic']),
  ],
}

type MitSchriften = { fonts: FontFaceSet }
const geladen = new Map<string, Promise<void>>()

/** Lädt alle Schriften eines Satzes und prüft, dass sie wirklich benutzt werden. */
export function ladeSchriften(satz: string): Promise<void> {
  let p = geladen.get(satz)
  if (!p) {
    p = lade(satz)
    geladen.set(satz, p)
    p.catch(() => geladen.delete(satz))
  }
  return p
}

async function lade(satz: string) {
  const s = SAETZE[satz]
  if (!s) throw new Error(`Schriftsatz ${satz} fehlt`)
  const ziel = typeof document !== 'undefined' ? document.fonts : (self as unknown as MitSchriften).fonts
  if (!ziel || typeof FontFace === 'undefined') throw new Error('Schriften können hier nicht geladen werden')
  await Promise.all(s.map(async (d) => {
    const antwort = await fetch(d.url)
    if (!antwort.ok) throw new Error('Schriftdatei nicht gefunden')
    const f = new FontFace(d.familie, await antwort.arrayBuffer(), { weight: String(d.gewicht), unicodeRange: d.bereich })
    ziel.add(await f.load())
  }))
  // Gegenprobe: Breite muss sich von der Ersatzschrift unterscheiden
  const ctx = messContext()
  const probe = 'Hamburgefonstiv ÄÖÜß 0123'
  for (const familie of new Set(s.map((d) => d.familie))) for (const ersatz of ['monospace', 'sans-serif']) {
    ctx.font = `400 100px "${familie}", ${ersatz}`
    const a = ctx.measureText(probe).width
    ctx.font = `400 100px ${ersatz}`
    if (Math.abs(a - ctx.measureText(probe).width) < 0.5) throw new Error('Die Buchschrift wurde nicht angewendet')
  }
}

function messContext() {
  const c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(8, 8) : document.createElement('canvas')
  return c.getContext('2d') as CanvasRenderingContext2D
}

export function canvasMesser(schriften: BuchDesign['schriften']): Messer {
  const ctx = messContext()
  const merker = new Map<string, number>()
  return {
    breite(text, schrift: Schriftart, gewicht) {
      const s = schrift + gewicht + text
      let b = merker.get(s)
      if (b === undefined) {
        ctx.font = `${gewicht} 100px "${schriften[schrift].familie}", sans-serif`
        b = ctx.measureText(text).width / 100
        if (merker.size > 20000) merker.clear()
        merker.set(s, b)
      }
      return b
    },
  }
}
