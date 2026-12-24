import { DRUCK, type Format } from '../konfig/formate'
import { besteVariante, beschnitt } from '../buch/block'
import type { BuchDesign } from '../buch/design/typen'
import { satzspiegel } from '../buch/seite'
import { MITTE, neueId, type Band, type Foto, type Platz, type Seite, type Urlaub } from '../modell/typen'
import { effektiveDpi, dpiStufe } from './dpi'
import { sortiert, ueberschriftenJeFoto } from './fotos'
import { begrenze, vorschlagSeiten } from './seitenzahl'

export const LEER = 'leer'
export const platz = (fotoId: string | null): Platz => ({ fotoId, ausschnitt: { ...MITTE } })
export const neueSeite = (art: Seite['art'], vorlageId: string, urlaubId: string | null, fotos: (string | null)[] = []): Seite => ({
  id: neueId(), art, vorlageId, urlaubId, plaetze: fotos.map(platz), text: '', hand: false,
})

const WIEDERHOLUNG = 3
const MAX_JE_SEITE = 4

interface Auto { id: string; fotos: number; randlos: boolean }

/** Vorlagen, die das Auto-Layout benutzen darf: alle ohne Text */
const autoVorlagen = (d: BuchDesign): Auto[] =>
  d.vorlagen.filter((v) => !v.text && v.fotos > 0).map((v) => ({ id: v.id, fotos: v.fotos, randlos: v.flaeche === 'randlos' }))

function kosten(d: BuchDesign, format: Format, v: Auto, fotos: Foto[], mitUeberschrift: boolean): number {
  const formate = fotos.map((f) => f.breite / f.hoehe)
  if (v.randlos) {
    if (mitUeberschrift || fotos[0].beschriftung.trim()) return 50
    const b = format.innen.breite + 2 * DRUCK.zugabeMm, h = format.innen.hoehe + 2 * DRUCK.zugabeMm
    const weg = beschnitt(formate[0], b / h)
    const stufe = dpiStufe(effektiveDpi(fotos[0].breite, fotos[0].hoehe, { b, h }, MITTE))
    return 5 * weg + (weg > 0.15 ? 5 : 0) + (stufe === 'gut' ? 0 : 5)
  }
  const flaeche = satzspiegel(format, d, 'links')
  const vorlage = d.vorlagen.find((x) => x.id === v.id)!
  return besteVariante(vorlage.varianten, formate, flaeche, d.abstaende.bilder, d.bildformate).kosten
}

/**
 * Verteilt die Fotos chronologisch auf genau so viele Seiten wie gewünscht. Optimiert
 * Beschnitt, gleichmäßige Dichte und Abwechslung. An "bruch" beginnt immer eine neue Seite.
 */
function verteile(fotos: Foto[], bruch: Set<number>, ueber: Set<number>, seiten: number, d: BuchDesign, format: Format): { vorlage: string; von: number; bis: number }[] {
  const n = fotos.length
  if (!n) return []
  const vs = autoVorlagen(d)
  const ideal = n / seiten
  const K: number[][] = fotos.map((_, i) => vs.map((v) => {
    if (i + v.fotos > n) return Infinity
    for (let j = i + 1; j < i + v.fotos; j++) if (bruch.has(j)) return Infinity
    return kosten(d, format, v, fotos.slice(i, i + v.fotos), ueber.has(i)) + 0.12 * (v.fotos - ideal) ** 2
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
        const ziel = idx(s, i + vs[t].fotos, t)
        if (best + k < wert[ziel]) { wert[ziel] = best + k; vor[ziel] = bv }
      }
    }
  }
  let t = 0
  for (let x = 1; x < T; x++) if (wert[idx(seiten, n, x)] < wert[idx(seiten, n, t)]) t = x
  if (wert[idx(seiten, n, t)] === Infinity) throw new Error('Kein Layout möglich')
  const aus: { vorlage: string; von: number; bis: number }[] = []
  for (let s = seiten, i = n; s > 0; s--) {
    const p = vor[idx(s, i, t)]
    aus.unshift({ vorlage: vs[t].id, von: i - vs[t].fotos, bis: i })
    i -= vs[t].fotos
    t = p
  }
  return aus
}

interface Kapitel {
  urlaub: Urlaub
  oeffnung: Seite
  /** Von Hand geänderte Seiten mit ihrer Position im Strom der freien Fotos */
  feste: { seite: Seite; vor: number }[]
  frei: Foto[]
  bruch: Set<number>
  ueber: Set<number>
  min: number
  max: number
  seiten: number
}

function bereiteKapitel(u: Urlaub, fotos: Foto[], alle: Foto[], alt: Seite[] | null): Kapitel {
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
  // Eröffnungsfoto: das gewählte, sonst das bisherige von Hand gesetzte, sonst das erste freie
  const altKapitel = altSeiten.find((s) => s.art === 'kapitel')
  const altFoto = altKapitel?.plaetze[0]
  const frei0 = fotos.filter((f) => !vergeben.has(f.id))
  const wunsch = [u.titelFotoId, altKapitel?.hand ? altFoto?.fotoId : null].find((id) => id && frei0.some((f) => f.id === id))
  const oeffnungsfoto = wunsch ?? frei0[0]?.id ?? null
  const oeffnung: Seite = altKapitel
    ? { ...altKapitel, plaetze: [altFoto?.fotoId === oeffnungsfoto && altFoto ? altFoto : platz(oeffnungsfoto)] }
    : neueSeite('kapitel', 'kapitel', u.id, [oeffnungsfoto])
  const frei = frei0.filter((f) => f.id !== oeffnungsfoto)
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
  const titel = ueberschriftenJeFoto(u, alle, ids)
  const ueber = new Set<number>()
  frei.forEach((f, i) => { if (titel.has(f.id)) ueber.add(i) })
  const bruch = new Set([...ueber, ...feste.map((f) => f.vor)].filter((i) => i > 0 && i < frei.length))
  const grenzen = [0, ...[...bruch].sort((a, b) => a - b), frei.length]
  let minFrei = 0
  for (let i = 1; i < grenzen.length; i++) minFrei += Math.ceil((grenzen[i] - grenzen[i - 1]) / MAX_JE_SEITE)
  const gerade = (n: number) => n + (n % 2)
  const min = gerade(1 + feste.length + minFrei)
  const voll = 1 + feste.length + frei.length
  return { urlaub: u, oeffnung, feste, frei, bruch, ueber, min, max: Math.max(min, voll - (voll % 2)), seiten: min }
}

export interface Layoutergebnis { seiten: Seite[]; meldung: string | null }

/**
 * Baut das Buch: Titelseite, je Urlaub ein Kapitel ab einer linken Seite, Schlussseite.
 * Jedes gewählte Foto kommt genau einmal vor. Reicht die gewünschte Seitenzahl nicht,
 * wird das Buch länger, statt Fotos wegzulassen.
 */
export function autoLayout(band: Band, fotos: Foto[], design: BuchDesign, format: Format): Layoutergebnis {
  const gewaehlt = sortiert(fotos.filter((f) => f.entscheidung === 'ja' && f.bandId === band.id))
  const wunsch = begrenze(band.seitenWunsch ?? vorschlagSeiten(gewaehlt.length, format), format)
  const alt = band.buch
  const kapitel = band.urlaube
    .map((u) => ({ u, eigene: gewaehlt.filter((f) => f.urlaubId === u.id) }))
    .filter(({ u, eigene }) => eigene.length || alt?.some((s) => s.urlaubId === u.id && s.art === 'inhalt' && s.hand))
    .map(({ u, eigene }) => bereiteKapitel(u, eigene, fotos.filter((f) => f.urlaubId === u.id), alt))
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
    const block: Seite[] = [k.oeffnung]
    const m = Math.min(k.frei.length, k.seiten - 1 - k.feste.length)
    const teile = verteile(k.frei, k.bruch, k.ueber, m, design, format)
    let f = 0
    for (const t of teile) {
      while (f < k.feste.length && k.feste[f].vor <= t.von) block.push(k.feste[f++].seite)
      block.push(neueSeite('inhalt', t.vorlage, k.urlaub.id, k.frei.slice(t.von, t.bis).map((x) => x.id)))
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
