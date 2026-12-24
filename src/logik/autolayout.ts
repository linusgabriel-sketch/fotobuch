import { DRUCK, type Format } from '../konfig/formate'
import { beschnitt, type Rechteck } from '../buch/block'
import type { BuchDesign, Vorlage } from '../buch/design/typen'
import { fotoPlaetze } from '../buch/seite'
import { MITTE, neueId, type Band, type Foto, type Platz, type Seite, type Urlaub } from '../modell/typen'
import { effektiveDpi, dpiStufe } from './dpi'
import { sortiert, ueberschriftenJeFoto } from './fotos'
import { begrenze, vorschlagSeiten } from './seitenzahl'

export const LEER = 'leer'
export const platz = (fotoId: string | null): Platz => ({ fotoId, ausschnitt: { ...MITTE } })
export const neueSeite = (art: Seite['art'], vorlageId: string, urlaubId: string | null, fotos: (string | null)[] = []): Seite => ({
  id: neueId(), art, vorlageId, urlaubId, plaetze: fotos.map(platz), hand: false,
})

const WIEDERHOLUNG = 1.2
const MAX_JE_SEITE = 4

interface Auto { v: Vorlage; plaetze: Rechteck[] }

/** Großer Text kommt nur von Hand; "Text unten" nimmt die App für beschriftete Fotos. */
const autoVorlagen = (d: BuchDesign, format: Format): Auto[] => d.vorlagen.filter((v) => v.text !== 'oben').map((v) => ({
  v, plaetze: fotoPlaetze(v, format, d, v.text ? { x: 0, y: 0, b: format.innen.breite, h: format.innen.hoehe - d.streifen[0] } : undefined),
}))

/** Wie schlecht passt das Foto in den Platz? Kleine Anschnitte sind egal, große tun weh. */
function platzKosten(f: Foto, r: Rechteck): number {
  const weg = beschnitt(f.breite / f.hoehe, r.b / r.h)
  const stufe = dpiStufe(effektiveDpi(f.breite, f.hoehe, r, MITTE))
  return 7 * weg * weg + (stufe === 'rot' ? 4 : stufe === 'gelb' ? 1.2 : 0)
}

/** Kosten einer Seite und welches Foto auf den großen Platz kommt. Die übrigen bleiben in ihrer Reihenfolge. */
function kosten({ v, plaetze }: Auto, fotos: Foto[]): { k: number; reihe: Foto[] } {
  const text = fotos.filter((f) => f.beschriftung.trim()).length
  const fest = v.text ? (text ? 0 : 50) : 20 * text
  let best = { k: Infinity, reihe: fotos }
  for (let i = 0; i < (v.fotos > 2 ? fotos.length : 1); i++) {
    const reihe = [fotos[i], ...fotos.filter((_, j) => j !== i)]
    const k = fest + (i ? 0.1 : 0) + reihe.reduce((s, f, j) => s + platzKosten(f, plaetze[j]), 0)
    if (k < best.k) best = { k, reihe }
  }
  return best
}

/**
 * Verteilt die Fotos chronologisch auf genau so viele Seiten wie gewünscht. Optimiert
 * Beschnitt, gleichmäßige Dichte und Abwechslung. An "bruch" beginnt immer eine neue Seite.
 */
function verteile(fotos: Foto[], bruch: Set<number>, seiten: number, d: BuchDesign, format: Format): { vorlage: string; von: number; fotos: Foto[] }[] {
  const n = fotos.length
  if (!n) return []
  const vs = autoVorlagen(d, format)
  const ideal = n / seiten
  const K: number[][] = fotos.map((_, i) => vs.map((a) => {
    const { v } = a
    if (i + v.fotos > n) return Infinity
    for (let j = i + 1; j < i + v.fotos; j++) if (bruch.has(j)) return Infinity
    return kosten(a, fotos.slice(i, i + v.fotos)).k + 0.12 * (v.fotos - ideal) ** 2
  }))
  const T = vs.length
  const idx = (s: number, i: number, t: number) => (s * (n + 1) + i) * T + t
  const wert = new Float64Array((seiten + 1) * (n + 1) * T).fill(Infinity)
  const vor = new Int8Array(wert.length).fill(-1)
  for (let s = 1; s <= seiten; s++) {
    for (let i = 0; i < n; i++) {
      const start = s === 1
      if (start && i > 0) break
      for (let t = 0; t < T; t++) {
        const k = K[i][t]
        if (k === Infinity) continue
        let best = Infinity, bv = -1
        if (start) best = 0
        else for (let p = 0; p < T; p++) {
          const w = wert[idx(s - 1, i, p)] + (p === t ? WIEDERHOLUNG : 0)
          if (w < best) { best = w; bv = p }
        }
        if (best === Infinity) continue
        const ziel = idx(s, i + vs[t].v.fotos, t)
        if (best + k < wert[ziel]) { wert[ziel] = best + k; vor[ziel] = bv }
      }
    }
  }
  let t = 0
  for (let x = 1; x < T; x++) if (wert[idx(seiten, n, x)] < wert[idx(seiten, n, t)]) t = x
  if (wert[idx(seiten, n, t)] === Infinity) throw new Error('Kein Layout möglich')
  const aus: { vorlage: string; von: number; fotos: Foto[] }[] = []
  for (let s = seiten, i = n; s > 0; s--) {
    const p = vor[idx(s, i, t)]
    i -= vs[t].v.fotos
    aus.unshift({ vorlage: vs[t].v.id, von: i, fotos: kosten(vs[t], fotos.slice(i, i + vs[t].v.fotos)).reihe })
    t = p
  }
  return aus
}

interface Kapitel {
  urlaub: Urlaub
  /** Auftakt über eine Doppelseite, nur bei mehreren Urlauben */
  oeffnung: Seite[]
  /** Von Hand geänderte Seiten mit ihrer Position im Strom der freien Fotos */
  feste: { seite: Seite; vor: number }[]
  frei: Foto[]
  bruch: Set<number>
  min: number
  max: number
  seiten: number
}

/** Schlägt unter den ersten Fotos ein Paar für den Auftakt vor: links hochkant, rechts eher quer */
function auftaktFotos(frei: Foto[], links: string | null, rechts: string | null, format: Format, d: BuchDesign): [string | null, string | null] {
  const z = 2 * DRUCK.zugabeMm
  const ganz = { x: 0, y: 0, b: format.innen.breite + z, h: format.innen.hoehe + z }
  const teil = { ...ganz, h: Math.max(format.innen.hoehe / 2, d.auftakt.fotoHoehe - 275 + format.innen.hoehe) + DRUCK.zugabeMm }
  const waehle = (fest: string | null, ohne: string | null, r: Rechteck) => fest ?? frei.filter((f) => f.id !== ohne).slice(0, 10)
    .map((f, i) => ({ id: f.id, k: platzKosten(f, r) + 0.03 * i + (f.beschriftung.trim() ? 20 : 0) })).sort((a, b) => a.k - b.k)[0]?.id ?? null
  // Bei nur einem Foto ist die Seite mit dem Namen wichtiger
  if (frei.length === 1 && !links && !rechts) return [null, frei[0].id]
  const l = waehle(links, rechts, ganz)
  return [l, waehle(rechts, l, teil)]
}

function bereiteKapitel(u: Urlaub, fotos: Foto[], alle: Foto[], alt: Seite[] | null, mitAuftakt: boolean, format: Format, d: BuchDesign): Kapitel {
  const ids = new Set(fotos.map((f) => f.id))
  const altSeiten = (alt ?? []).filter((s) => s.urlaubId === u.id)
  const vergeben = new Set<string>()
  const uebernimm = (s: Seite): Seite => ({
    ...s,
    plaetze: s.plaetze.map((p) => {
      if (!p.fotoId || !ids.has(p.fotoId) || vergeben.has(p.fotoId)) return platz(null)
      vergeben.add(p.fotoId)
      return p
    }),
  })
  const handSeiten = altSeiten.filter((s) => s.art === 'inhalt' && s.hand).map((s) => ({ alt: s, neu: uebernimm(s) }))
  // Auftakt: das gewählte Foto, sonst von Hand gesetzte, sonst der Vorschlag
  const frei0 = fotos.filter((f) => !vergeben.has(f.id))
  let oeffnung: Seite[] = []
  if (mitAuftakt) {
    const da = (id: string | null | undefined) => (id && frei0.some((f) => f.id === id) ? id : null)
    const altVon = (v: string) => altSeiten.find((s) => s.art === 'kapitel' && s.vorlageId === v)
    const l = altVon('auftakt-links'), r = altVon('auftakt-rechts')
    const links = da(l?.hand ? l.plaetze[0]?.fotoId : null) ?? da(u.titelFotoId)
    let rechts = da(r?.hand ? r.plaetze[0]?.fotoId : null)
    if (rechts === links) rechts = null
    const wahl = auftaktFotos(frei0, links, rechts, format, d)
    oeffnung = ([['auftakt-links', l, wahl[0]], ['auftakt-rechts', r, wahl[1]]] as const).map(([v, a, id]) =>
      (a ? { ...a, plaetze: [a.plaetze[0]?.fotoId === id ? a.plaetze[0] : platz(id)] } : neueSeite('kapitel', v, u.id, [id])))
  }
  const imAuftakt = new Set(oeffnung.flatMap((s) => s.plaetze.map((p) => p.fotoId)))
  const frei = frei0.filter((f) => !imAuftakt.has(f.id))
  const rang = new Map(fotos.map((f, i) => [f.id, i]))
  // Position der festen Seiten: nach ihrem frühesten Foto, Textseiten nach dem letzten Foto davor
  let letzter = -1
  const schluessel = new Map<string, number>()
  for (const s of altSeiten) {
    const eigene = s.plaetze.flatMap((p) => (p.fotoId && rang.has(p.fotoId) ? [rang.get(p.fotoId)!] : []))
    schluessel.set(s.id, eigene.length ? Math.min(...eigene) : letzter + 0.5)
    if (eigene.length) letzter = Math.max(letzter, ...eigene)
  }
  const feste = handSeiten.map(({ alt: a, neu }) => {
    const k = schluessel.get(a.id)!
    return { seite: neu, vor: frei.filter((f) => rang.get(f.id)! < k).length, k }
  }).sort((a, b) => a.k - b.k)
  const titel = ueberschriftenJeFoto(u, alle, new Set([...ids].filter((id) => !imAuftakt.has(id))))
  const ueber = new Set<number>()
  frei.forEach((f, i) => { if (titel.has(f.id)) ueber.add(i) })
  const bruch = new Set([...ueber, ...feste.map((f) => f.vor)].filter((i) => i > 0 && i < frei.length))
  const grenzen = [0, ...[...bruch].sort((a, b) => a - b), frei.length]
  let minFrei = 0
  for (let i = 1; i < grenzen.length; i++) minFrei += Math.ceil((grenzen[i] - grenzen[i - 1]) / MAX_JE_SEITE)
  const gerade = (n: number) => n + (n % 2)
  const min = gerade(oeffnung.length + feste.length + minFrei)
  const voll = oeffnung.length + feste.length + frei.length
  return { urlaub: u, oeffnung, feste, frei, bruch, min, max: Math.max(min, voll - (voll % 2)), seiten: min }
}

export interface Layoutergebnis { seiten: Seite[]; meldung: string | null }

/**
 * Baut das Buch: Titelseite, Urlaube (bei mehreren je mit Auftakt ab einer linken Seite), Schlussseite.
 * Jedes gewählte Foto kommt genau einmal vor. Reicht die gewünschte Seitenzahl nicht,
 * wird das Buch länger, statt Fotos wegzulassen.
 */
export function autoLayout(band: Band, fotos: Foto[], design: BuchDesign, format: Format): Layoutergebnis {
  const gewaehlt = sortiert(fotos.filter((f) => f.entscheidung === 'ja' && f.bandId === band.id))
  const wunsch = begrenze(band.seitenWunsch ?? vorschlagSeiten(gewaehlt.length, format), format)
  const alt = band.buch
  const belegte = band.urlaube
    .map((u) => ({ u, eigene: gewaehlt.filter((f) => f.urlaubId === u.id) }))
    .filter(({ u, eigene }) => eigene.length || alt?.some((s) => s.urlaubId === u.id && s.art === 'inhalt' && s.hand))
  const mitAuftakt = belegte.length > 1
  const kapitel = belegte.map(({ u, eigene }) => bereiteKapitel(u, eigene, fotos.filter((f) => f.urlaubId === u.id), alt, mitAuftakt, format, design))
  const ziel = wunsch - 2
  let summe = kapitel.reduce((s, k) => s + k.seiten, 0)
  while (summe < ziel) {
    const k = kapitel.filter((x) => x.seiten < x.max).sort((a, b) => (b.frei.length + 1) / b.seiten - (a.frei.length + 1) / a.seiten)[0]
    if (!k) break
    k.seiten += 2
    summe += 2
  }
  const seiten: Seite[] = [alt?.find((s) => s.art === 'titel') ?? neueSeite('titel', 'titel', null)]
  for (const k of kapitel) {
    const block: Seite[] = [...k.oeffnung]
    const m = Math.min(k.frei.length, k.seiten - k.oeffnung.length - k.feste.length)
    const teile = verteile(k.frei, k.bruch, m, design, format)
    let f = 0
    for (const t of teile) {
      while (f < k.feste.length && k.feste[f].vor <= t.von) block.push(k.feste[f++].seite)
      block.push(neueSeite('inhalt', t.vorlage, k.urlaub.id, t.fotos.map((x) => x.id)))
    }
    while (f < k.feste.length) block.push(k.feste[f++].seite)
    while (block.length < k.seiten) block.push(neueSeite('inhalt', LEER, k.urlaub.id))
    seiten.push(...block)
  }
  seiten.push(alt?.find((s) => s.art === 'schluss') ?? neueSeite('schluss', 'schluss', null))
  const fertig = fuelleAuf(seiten, format)
  let meldung: string | null = null
  if (fertig.length > wunsch) meldung = `Für alle Fotos braucht das Buch mindestens ${fertig.length} Seiten statt ${wunsch}.`
  else if (fertig.length < wunsch) meldung = `Mit ${gewaehlt.length} Fotos lassen sich höchstens ${fertig.length} Seiten füllen.`
  return { seiten: fertig, meldung }
}

/** Ergänzt leere Seiten bis zum Minimum des Formats */
export function fuelleAuf(seiten: Seite[], format: Format): Seite[] {
  const aus = [...seiten]
  const urlaubId = aus.at(-2)?.urlaubId ?? null
  while (aus.length < format.seiten.min || (aus.length - format.seiten.min) % format.seiten.schritt) {
    aus.splice(aus.length - 1, 0, neueSeite('inhalt', LEER, urlaubId))
  }
  return aus
}
