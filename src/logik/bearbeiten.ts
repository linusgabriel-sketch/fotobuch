import type { BuchDesign } from '../buch/design/typen'
import { vorlageVon } from '../buch/seite'
import type { Format } from '../konfig/formate'
import type { Ausschnitt, Platz, Seite } from '../modell/typen'
import { fuelleAuf, LEER, neueSeite, platz } from './autolayout'

/** Reine Funktionen: altes Buch hinein, neues Buch heraus. Es geht nie ein Foto verloren. */
export interface Ergebnis { seiten: Seite[]; meldung?: string; fehler?: string }
export interface Umfeld { design: BuchDesign; format: Format }

const MAX = 4
const fuerAnzahl = ['', 'einzel', 'zwei', 'drei', 'vier']
const kopie = (s: Seite[]) => s.map((x) => ({ ...x, plaetze: [...x.plaetze] }))
const belegt = (s: Seite) => s.plaetze.filter((p) => p.fotoId)
/** Seiten, auf die Fotos rücken dürfen */
const nimmtFotos = (d: BuchDesign, s: Seite) => s.art === 'inhalt' && !vorlageVon(d, s.vorlageId)?.text
const mitFotos = (n: number) => (n === 1 ? '1 Foto' : `${n} Fotos`)

/** Setzt Fotos auf eine Seite und passt die Vorlage an die Anzahl an */
function belege(d: BuchDesign, s: Seite, plaetze: Platz[]) {
  if (plaetze.length !== vorlageVon(d, s.vorlageId)?.fotos) s.vorlageId = plaetze.length ? fuerAnzahl[plaetze.length] : LEER
  s.plaetze = plaetze
}

const ohneAusschnitt = (p: Platz) => platz(p.fotoId)

/** Räumt Leerseiten weg und hält jedes Kapitel gerade, damit es links beginnt */
function ordne(seiten: Seite[], format: Format): Seite[] {
  const aus: Seite[] = []
  const inhalt = seiten.filter((s) => !(s.art === 'inhalt' && s.vorlageId === LEER))
  inhalt.forEach((s, i) => {
    aus.push(s)
    const naechste = inhalt[i + 1]
    if (s.urlaubId && naechste && naechste.urlaubId !== s.urlaubId && aus.length % 2 === 0) aus.push(neueSeite('inhalt', LEER, s.urlaubId))
  })
  return fuelleAuf(aus, format)
}

/** Schiebt Fotos an den Anfang der nächsten Seite, bei Überlauf immer weiter nach hinten */
function rueckeWeiter(d: BuchDesign, seiten: Seite[], ab: number, plaetze: Platz[], urlaubId: string | null): number {
  let rest = plaetze.map(ohneAusschnitt)
  let erste = -1
  let i = ab + 1
  for (; rest.length && i < seiten.length && seiten[i].urlaubId === urlaubId; i++) {
    if (!nimmtFotos(d, seiten[i])) continue
    const alle = [...rest, ...belegt(seiten[i])]
    belege(d, seiten[i], alle.slice(0, MAX))
    rest = alle.slice(MAX)
    if (erste < 0) erste = i
  }
  while (rest.length) {
    const neu = neueSeite('inhalt', LEER, urlaubId)
    belege(d, neu, rest.slice(0, MAX))
    seiten.splice(i, 0, neu)
    rest = rest.slice(MAX)
    if (erste < 0) erste = i
    i++
  }
  return erste
}

const abschluss = (u: Umfeld, seiten: Seite[], meldung?: string): Ergebnis => ({ seiten: ordne(seiten, u.format), meldung })

export function wechsleVorlage(u: Umfeld, alt: Seite[], seiteId: string, vorlageId: string): Ergebnis {
  const seiten = kopie(alt)
  const i = seiten.findIndex((s) => s.id === seiteId)
  const s = seiten[i]
  const v = vorlageVon(u.design, vorlageId)
  if (!s || s.art !== 'inhalt' || !v) return { seiten: alt, fehler: 'Diese Seite hat eine feste Vorlage.' }
  const eigene = belegt(s)
  s.vorlageId = vorlageId
  s.hand = true
  s.plaetze = eigene.slice(0, v.fotos)
  if (eigene.length > v.fotos) {
    const zuViel = eigene.slice(v.fotos)
    const ziel = rueckeWeiter(u.design, seiten, i, zuViel, s.urlaubId)
    const id = seiten[ziel].id
    const e = abschluss(u, seiten)
    return { ...e, meldung: `${mitFotos(zuViel.length)} ${zuViel.length === 1 ? 'rückt' : 'rücken'} auf Seite ${e.seiten.findIndex((x) => x.id === id) + 1}.` }
  }
  let geholt = 0
  for (let j = i + 1; s.plaetze.length < v.fotos && j < seiten.length && seiten[j].urlaubId === s.urlaubId; j++) {
    if (!nimmtFotos(u.design, seiten[j])) continue
    const da = belegt(seiten[j])
    const n = Math.min(da.length, v.fotos - s.plaetze.length)
    if (!n) continue
    s.plaetze.push(...da.slice(0, n).map(ohneAusschnitt))
    belege(u.design, seiten[j], da.slice(n))
    geholt += n
  }
  for (let j = i - 1; s.plaetze.length < v.fotos && j > 0 && seiten[j].urlaubId === s.urlaubId; j--) {
    if (!nimmtFotos(u.design, seiten[j])) continue
    const da = belegt(seiten[j])
    const n = Math.min(da.length, v.fotos - s.plaetze.length)
    if (!n) continue
    s.plaetze.unshift(...da.slice(da.length - n).map(ohneAusschnitt))
    belege(u.design, seiten[j], da.slice(0, da.length - n))
    geholt += n
  }
  while (s.plaetze.length < v.fotos) s.plaetze.push(platz(null))
  return abschluss(u, seiten, geholt ? `${mitFotos(geholt)} von der Nachbarseite geholt.` : undefined)
}

const finde = (seiten: Seite[], fotoId: string) => {
  const i = seiten.findIndex((s) => s.plaetze.some((p) => p.fotoId === fotoId))
  return { i, p: i < 0 ? -1 : seiten[i].plaetze.findIndex((x) => x.fotoId === fotoId) }
}

export function tausche(alt: Seite[], a: string, b: string): Ergebnis {
  const seiten = kopie(alt)
  const x = finde(seiten, a), y = finde(seiten, b)
  if (x.i < 0 || y.i < 0 || a === b) return { seiten: alt }
  if (seiten[x.i].urlaubId !== seiten[y.i].urlaubId) return { seiten: alt, fehler: 'Fotos aus verschiedenen Urlauben lassen sich nicht tauschen.' }
  seiten[x.i].plaetze[x.p] = platz(b)
  seiten[y.i].plaetze[y.p] = platz(a)
  seiten[x.i].hand = seiten[y.i].hand = true
  return { seiten, meldung: x.i === y.i ? 'Fotos getauscht.' : `Fotos auf Seite ${x.i + 1} und ${y.i + 1} getauscht.` }
}

export function schiebe(u: Umfeld, alt: Seite[], fotoId: string, richtung: -1 | 1): Ergebnis {
  const seiten = kopie(alt)
  const { i, p } = finde(seiten, fotoId)
  if (i < 0) return { seiten: alt }
  const von = seiten[i]
  if (von.art !== 'inhalt') return { seiten: alt, fehler: 'Das Eröffnungsfoto kannst du nur tauschen.' }
  let j = i + richtung
  while (seiten[j]?.urlaubId === von.urlaubId && seiten[j].art === 'inhalt' && !nimmtFotos(u.design, seiten[j])) j += richtung
  const nach = seiten[j]
  if (!nach || nach.urlaubId !== von.urlaubId || nach.art !== 'inhalt') {
    return { seiten: alt, fehler: richtung < 0 ? 'Davor gibt es in diesem Urlaub keine Fotoseite.' : 'Danach gibt es in diesem Urlaub keine Fotoseite.' }
  }
  const da = belegt(nach)
  if (da.length >= MAX) return { seiten: alt, fehler: `Seite ${j + 1} ist mit ${MAX} Fotos voll.` }
  belege(u.design, nach, richtung < 0 ? [...da, platz(fotoId)] : [platz(fotoId), ...da])
  if (vorlageVon(u.design, von.vorlageId)?.text) von.plaetze[p] = platz(null)
  else belege(u.design, von, belegt(von).filter((x) => x.fotoId !== fotoId))
  von.hand = nach.hand = true
  const e = abschluss(u, seiten)
  return { ...e, meldung: `Foto liegt jetzt auf Seite ${finde(e.seiten, fotoId).i + 1}.` }
}

export function setzeAusschnitt(alt: Seite[], fotoId: string, ausschnitt: Ausschnitt): Ergebnis {
  return {
    seiten: alt.map((s) => (s.plaetze.some((p) => p.fotoId === fotoId)
      ? { ...s, hand: true, plaetze: s.plaetze.map((p) => (p.fotoId === fotoId ? { ...p, ausschnitt } : p)) } : s)),
  }
}

export function setzeText(alt: Seite[], seiteId: string, text: string): Ergebnis {
  return { seiten: alt.map((s) => (s.id === seiteId ? { ...s, text, hand: true } : s)) }
}

export function fuegeTextseiteEin(u: Umfeld, alt: Seite[], nachId: string): Ergebnis & { neu?: string } {
  const i = alt.findIndex((s) => s.id === nachId)
  if (i < 0 || !alt[i].urlaubId) return { seiten: alt, fehler: 'Wähle zuerst eine Seite in einem Urlaub.' }
  const seiten = kopie(alt)
  const neu = { ...neueSeite('inhalt', 'text', alt[i].urlaubId), hand: true }
  seiten.splice(i + 1, 0, neu)
  return { ...abschluss(u, seiten, 'Textseite eingefügt.'), neu: neu.id }
}

export function loescheSeite(u: Umfeld, alt: Seite[], seiteId: string): Ergebnis {
  const seiten = kopie(alt)
  const i = seiten.findIndex((s) => s.id === seiteId)
  const s = seiten[i]
  if (!s || s.art !== 'inhalt') return { seiten: alt, fehler: 'Diese Seite gehört fest zum Buch.' }
  const fotos = belegt(s)
  let ziel = ''
  if (fotos.length) {
    let vor = i - 1
    while (vor > 0 && seiten[vor].urlaubId === s.urlaubId && seiten[vor].art === 'inhalt' && !nimmtFotos(u.design, seiten[vor])) vor--
    const hatNaechste = seiten.some((x, j) => j > i && x.urlaubId === s.urlaubId && nimmtFotos(u.design, x) && belegt(x).length)
    const v = seiten[vor]
    if (!hatNaechste && v?.urlaubId === s.urlaubId && nimmtFotos(u.design, v) && belegt(v).length + fotos.length <= MAX) {
      belege(u.design, v, [...belegt(v), ...fotos.map(ohneAusschnitt)])
      ziel = v.id
    } else if (!hatNaechste) {
      return { seiten: alt, fehler: 'Die Fotos dieser Seite haben auf den Nachbarseiten keinen Platz. Schiebe sie zuerst einzeln.' }
    } else ziel = seiten[rueckeWeiter(u.design, seiten, i, fotos, s.urlaubId)].id
  }
  seiten.splice(seiten.findIndex((x) => x.id === seiteId), 1)
  const e = abschluss(u, seiten)
  const wohin = e.seiten.findIndex((x) => x.id === ziel) + 1
  return { ...e, meldung: fotos.length ? `Seite gelöscht. ${mitFotos(fotos.length)} jetzt ab Seite ${wohin}.` : 'Seite gelöscht.' }
}

export const setzeHand = (alt: Seite[], seiteId: string, hand: boolean): Ergebnis => ({
  seiten: alt.map((s) => (s.id === seiteId ? { ...s, hand } : s)),
})
