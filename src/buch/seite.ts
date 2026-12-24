import { DRUCK, rueckenbreite, type Format } from '../konfig/formate'
import { jahrVon, MITTE, titelOhneJahr, type Ausschnitt, type Band, type Foto, type Platz, type Seite } from '../modell/typen'
import { effektiveDpi } from '../logik/dpi'
import { zeitraumImBuch } from '../logik/zeit'
import { bisInDenBeschnitt, teileFlaeche, type Rechteck } from './block'
import type { BuchDesign, Schriftart, Textstil, Vorlage } from './design/typen'
import { setzeGross, setzeListe, setzeName, setzeZeilen, ueberstand, UNTERLAENGE, type Messer, type Satz } from './text'

/**
 * Layout-Berechnung in Millimetern. Ursprung ist die linke obere Ecke des Endmaßes,
 * der Beschnitt liegt im Negativen. Vorschau und Export zeichnen genau dieses Ergebnis.
 */
export type Element =
  | { art: 'foto'; r: Rechteck; platz: number; fotoId: string | null; ausschnitt: Ausschnitt; dpi: number | null }
  | { art: 'flaeche'; r: Rechteck; farbe: string }
  /** Dunkelt den oberen Rand eines Fotos nur so weit ab, wie es die Schrift in "text" braucht */
  | { art: 'verlauf'; r: Rechteck; text: Rechteck; kontrast: number; auslauf: number }
  /** hoch = von unten nach oben lesbar, x ist dann die Grundlinie */
  | { art: 'text'; x: number; y: number; text: string; mm: number; schrift: Schriftart; gewicht: number; farbe: string; ausrichtung: 'links' | 'mitte' | 'rechts'; hoch?: boolean }

export type Hinweis =
  | { art: 'text-zu-lang'; feld: 'titel' | 'urlaub' | 'beschriftung' | 'gross' | 'ort' | 'route'; fotoId?: string }
  | { art: 'ohne-platz'; feld: 'beschriftung' | 'ort'; fotoId?: string }
  | { art: 'ohne-text'; fotoId?: string }
  | { art: 'leerer-platz'; platz: number }

export interface Seitenbild {
  breite: number
  hoehe: number
  grund: string
  platzhalter: string
  familien: Record<Schriftart, string>
  elemente: Element[]
  /** Flächen aller Texte, für die Prüfung des Sicherheitsbereichs */
  textflaechen: Rechteck[]
  hinweise: Hinweis[]
}

export interface Buchkontext {
  band: Band
  format: Format
  design: BuchDesign
  fotos: Map<string, Foto>
  /** Ortsname im Banner je Seite */
  banner: Map<string, string>
  /** Seiten, auf denen ein Ortsname keinen Platz findet */
  ortOhnePlatz: Set<string>
  messer: Messer
}

export type Lage = 'links' | 'rechts'
/** Seite 1 liegt rechts */
export const lageVon = (nummer: number): Lage => (nummer % 2 ? 'rechts' : 'links')
export const vorlageVon = (d: BuchDesign, id: string): Vorlage | undefined => d.vorlagen.find((v) => v.id === id)

/** Bildplätze einer Fotovorlage ab Endmaß, ohne Text. Auch das Auto-Layout rechnet damit. */
export function fotoPlaetze(v: Vorlage, format: Format, d: BuchDesign, flaeche?: Rechteck): Rechteck[] {
  const { breite, hoehe } = format.innen
  const baum = breite > hoehe * 1.1 ? v.quer : v.hoch
  return teileFlaeche(baum, flaeche ?? { x: 0, y: 0, b: breite, h: hoehe }, d.fuge).map((r) => bisInDenBeschnitt(r, breite, hoehe, DRUCK.zugabeMm))
}

function leeresBild(k: Buchkontext, breite: number, hoehe: number): Seitenbild {
  const { schriften: s, farben } = k.design
  return {
    breite, hoehe, grund: farben.grund, platzhalter: farben.platzhalter,
    familien: { titel: s.titel.familie, text: s.text.familie }, elemente: [], textflaechen: [], hinweise: [],
  }
}

function legeFoto(bild: Seitenbild, k: Buchkontext, r: Rechteck, p: Platz | undefined, platz: number) {
  const foto = p?.fotoId ? k.fotos.get(p.fotoId) : undefined
  const ausschnitt = p?.ausschnitt ?? MITTE
  bild.elemente.push({
    art: 'foto', r, platz, fotoId: foto?.id ?? null, ausschnitt,
    dpi: foto ? effektiveDpi(foto.breite, foto.hoehe, r, ausschnitt) : null,
  })
  if (!foto) bild.hinweise.push({ art: 'leerer-platz', platz })
}

/** Setzt Zeilen; "oben" ist die Oberkante der Versalien der ersten Zeile. */
function legeText(bild: Seitenbild, k: Buchkontext, satz: Satz, stil: Textstil, x: number, oben: number, mitte = false) {
  const versal = k.design.schriften[stil.schrift].versalhoehe * satz.mm
  satz.zeilen.forEach((text, i) => bild.elemente.push({
    art: 'text', x, y: oben + versal + i * satz.mm * stil.zeile, text, mm: satz.mm, schrift: stil.schrift, gewicht: stil.gewicht,
    farbe: k.design.farben.schrift, ausrichtung: mitte ? 'mitte' : 'links',
  }))
  if (satz.zeilen.length) bild.textflaechen.push({ x: mitte ? x - satz.breite / 2 : x, y: oben, b: satz.breite, h: satz.hoehe })
}

/** "Band 3" */
export const bandText = (band: Band) => `Band ${band.nummer}`
/** "Portugal 2026" */
export const titelText = (band: Band) => `${titelOhneJahr(band) || 'Ohne Titel'} ${jahrVon(band)}`

/** Route für die Rückseite: "Von Lissabon / bis Lagos", bei mehreren Urlauben deren Namen */
export function routeVorschlag(band: Band): string {
  if (band.urlaube.length > 1) return band.urlaube.map((u) => u.name.trim()).filter(Boolean).join('\n')
  const orte = (band.urlaube[0]?.abschnitte ?? []).map((a) => a.titel.trim()).filter(Boolean)
  return orte.length > 1 && orte[0] !== orte.at(-1) ? `Von ${orte[0]}\nbis ${orte.at(-1)}` : (orte[0] ?? '')
}

export const rueckenVon = (band: Band, format: Format): number => {
  const n = band.buch?.length ?? format.seiten.min
  return band.cover.ruecken?.seiten === n ? band.cover.ruecken.mm : rueckenbreite(n, format)
}

/** Rückseite, Buchrücken und Vorderseite als ein Bild */
export function gestalteCover(k: Buchkontext): Seitenbild {
  const { design: d, band, format, messer: m } = k
  const { breite: B, hoehe: H } = format.buch
  const { beschnittSeite: zs, beschnittOben: zo } = format.cover
  const R = rueckenVon(band, format)
  const bild = leeresBild(k, 2 * B + R, H)
  const { vorne, hinten, ruecken, verlauf } = d.cover
  bild.elemente.push({ art: 'flaeche', r: { x: -zs, y: -zo, b: zs + B + R, h: H + 2 * zo }, farbe: band.farbe })

  // Vorderseite
  const x0 = B + R
  const foto = { x: x0, y: -zo, b: B + zs, h: H + 2 * zo }
  legeFoto(bild, k, foto, band.cover.foto, 0)
  const breite = B - 2 * vorne.links
  const sv = d.stile.titelVorne
  const titel = setzeName(titelOhneJahr(band) || 'Ohne Titel', breite, sv, d, m)
  // Das Jahr hat immer dieselbe Größe wie der Titel
  const alles: Satz = { ...titel, zeilen: [...titel.zeilen, String(jahrVon(band))] }
  alles.breite = Math.max(titel.breite, m.breite(alles.zeilen.at(-1)!, sv.schrift, sv.gewicht) * titel.mm)
  alles.hoehe = titel.hoehe + titel.mm * sv.zeile
  bild.elemente.push({ art: 'verlauf', r: foto, text: { x: x0 + vorne.links, y: vorne.oben, b: alles.breite, h: alles.hoehe }, ...verlauf })
  legeText(bild, k, alles, sv, x0 + vorne.links, vorne.oben)
  if (!titel.passt) bild.hinweise.push({ art: 'text-zu-lang', feld: 'titel' })

  // Rückseite: Block endet über der Sperrzone von dm
  const route = setzeListe(band.cover.route.trim() || routeVorschlag(band), breite, d.stile.route, d, m)
  const bandSatz = setzeName(bandText(band), breite, d.stile.bandHinten, d, m)
  const ende = H - hinten.unten - (route.zeilen.length ? route.mm : 0) * UNTERLAENGE
  const obenRoute = ende - route.hoehe
  const obenBand = (route.zeilen.length ? obenRoute - hinten.abstand : ende) - bandSatz.hoehe
  legeText(bild, k, bandSatz, d.stile.bandHinten, hinten.links, obenBand)
  legeText(bild, k, route, d.stile.route, hinten.links, obenRoute)
  if (!route.passt || obenBand < vorne.oben) bild.hinweise.push({ art: 'text-zu-lang', feld: 'route' })

  // Buchrücken, von unten nach oben lesbar
  const mm = Math.min(ruecken.max, ruecken.anteil * R)
  const grundlinie = B + R / 2 + (d.schriften.titel.versalhoehe * mm) / 2
  const sb = d.stile.rueckenBand, st = d.stile.rueckenTitel
  const bandBreite = m.breite(bandText(band), sb.schrift, sb.gewicht) * mm
  const frei = H - 2 * ruecken.rand - bandBreite - 2 * mm
  const titelBreite = m.breite(titelText(band), st.schrift, st.gewicht) * mm
  const mmTitel = Math.min(mm, (mm * frei) / titelBreite)
  bild.elemente.push(
    { art: 'text', x: grundlinie, y: H - ruecken.rand, text: bandText(band), mm, schrift: sb.schrift, gewicht: sb.gewicht, farbe: d.farben.schrift, ausrichtung: 'links', hoch: true },
    { art: 'text', x: grundlinie, y: ruecken.rand, text: titelText(band), mm: mmTitel, schrift: st.schrift, gewicht: st.gewicht, farbe: d.farben.schrift, ausrichtung: 'rechts', hoch: true },
  )
  return bild
}

function titelseite(k: Buchkontext, bild: Seitenbild) {
  const { design: d, band, messer: m } = k
  const { breite, hoehe } = bild
  const platz = breite - 2 * d.seite1.rand
  const titel = setzeName(titelOhneJahr(band) || 'Ohne Titel', platz, d.stile.seite1Titel, d, m)
  const jahr = setzeName(String(jahrVon(band)), platz, d.stile.seite1Jahr, d, m)
  const h = titel.hoehe + d.seite1.abstand + jahr.hoehe
  // Der Block steht mittig, die Zeilen darin sind linksbündig zueinander
  const x = (breite - Math.max(titel.breite, jahr.breite)) / 2
  const y = (hoehe - h) / 2
  legeText(bild, k, titel, d.stile.seite1Titel, x, y)
  legeText(bild, k, jahr, d.stile.seite1Jahr, x, y + titel.hoehe + d.seite1.abstand)
  if (!titel.passt) bild.hinweise.push({ art: 'text-zu-lang', feld: 'titel' })
}

function auftaktRechts(k: Buchkontext, seite: Seite, bild: Seitenbild) {
  const { design: d, band, format, messer: m } = k
  const { breite, hoehe } = bild
  // Auf anderen Formaten bleibt der Streifen gleich hoch, solange das Foto mehr als die halbe Seite hat
  const streifen = Math.min(hoehe / 2, 275 - d.auftakt.fotoHoehe)
  const fotoH = hoehe - streifen
  legeFoto(bild, k, bisInDenBeschnitt({ x: 0, y: 0, b: breite, h: fotoH }, breite, hoehe, DRUCK.zugabeMm), seite.plaetze[0], 0)
  const u = band.urlaube.find((x) => x.id === seite.urlaubId)
  const daten = [...k.fotos.values()].filter((f) => f.urlaubId === seite.urlaubId && f.aufnahme && f.entscheidung === 'ja').map((f) => f.aufnahme!)
  const platz = format.innen.breite - 2 * d.textrand
  const name = setzeName(u?.name || 'Ohne Namen', platz, d.stile.urlaub, d, m)
  const zeit = setzeName(zeitraumImBuch(u?.von ?? null, u?.bis ?? null, daten), platz, d.stile.zeitraum, d, m)
  const y = fotoH + d.auftakt.oben
  legeText(bild, k, name, d.stile.urlaub, d.textrand, y)
  legeText(bild, k, zeit, d.stile.zeitraum, d.textrand, y + name.hoehe + d.auftakt.abstand)
  if (!name.passt) bild.hinweise.push({ art: 'text-zu-lang', feld: 'urlaub' })
}

function legeBanner(k: Buchkontext, bild: Seitenbild, ort: string) {
  const { design: d, messer: m } = k
  const s = d.stile.ort
  const satz = setzeName(ort, bild.breite - 2 * d.textrand - 2 * d.banner.seite, s, d, m)
  const oben = d.banner.oben + ueberstand(satz.zeilen[0]) * satz.mm
  const b = satz.breite + 2 * d.banner.seite
  bild.elemente.push({ art: 'flaeche', r: { x: (bild.breite - b) / 2, y: -DRUCK.zugabeMm, b, h: DRUCK.zugabeMm + oben + satz.hoehe + d.banner.unten }, farbe: d.farben.grund })
  legeText(bild, k, satz, s, bild.breite / 2, oben, true)
  if (!satz.passt) bild.hinweise.push({ art: 'text-zu-lang', feld: 'ort' })
}

export function gestalteSeite(k: Buchkontext, seite: Seite, _nummer: number): Seitenbild {
  const { design: d, format, messer: m } = k
  const { breite, hoehe } = format.innen
  const bild = leeresBild(k, breite, hoehe)
  const z = DRUCK.zugabeMm
  if (seite.art === 'titel') { titelseite(k, bild); return bild }
  if (seite.art === 'schluss') return bild
  if (seite.art === 'kapitel') {
    if (seite.vorlageId === 'auftakt-rechts') auftaktRechts(k, seite, bild)
    else legeFoto(bild, k, { x: -z, y: -z, b: breite + 2 * z, h: hoehe + 2 * z }, seite.plaetze[0], 0)
    return bild
  }
  const vorlage = vorlageVon(d, seite.vorlageId)
  if (!vorlage) return bild

  const erstes = seite.plaetze[0]?.fotoId ?? undefined
  const text = (erstes && k.fotos.get(erstes)?.beschriftung.trim()) || ''
  const platz = breite - 2 * d.textrand
  let flaeche: Rechteck = { x: 0, y: 0, b: breite, h: hoehe }
  if (vorlage.text && !text) bild.hinweise.push({ art: 'ohne-text', fotoId: erstes })
  else if (vorlage.text === 'unten') {
    // Eine Zeile in kurzer Beschriftung, sonst zwei bis drei Zeilen als Sätze
    const kurz = setzeZeilen(text, platz, 1, d.stile.kurz, d, m)
    const stil = kurz.passt ? d.stile.kurz : d.stile.saetze
    const satz = kurz.passt ? kurz : setzeZeilen(text, platz, d.streifen.length, stil, d, m)
    const streifen = d.streifen[satz.zeilen.length - 1] ?? satz.hoehe + 2 * d.textrand
    flaeche = { ...flaeche, h: hoehe - streifen }
    legeText(bild, k, satz, stil, d.textrand, hoehe - streifen + (streifen - satz.hoehe) / 2)
    if (!satz.passt) bild.hinweise.push({ art: 'text-zu-lang', feld: 'beschriftung', fotoId: erstes })
  } else if (vorlage.text === 'oben') {
    const satz = setzeGross(text, platz, d.stile.gross, d, m)
    // Volle Zeilenhöhe, damit auch über Ober- und unter Unterlängen gleich viel Schwarz liegt
    const block = satz.zeilen.length * satz.mm * d.stile.gross.zeile + 2 * d.gross.luft
    flaeche = { ...flaeche, y: block, h: hoehe - block }
    legeText(bild, k, satz, d.stile.gross, d.textrand, d.gross.luft + 0.1 * satz.mm)
    if (!satz.passt) bild.hinweise.push({ art: 'text-zu-lang', feld: 'gross', fotoId: erstes })
  }
  fotoPlaetze(vorlage, format, d, flaeche).forEach((r, i) => legeFoto(bild, k, r, seite.plaetze[i], i))
  if (!vorlage.text) for (const p of seite.plaetze) {
    if (p.fotoId && k.fotos.get(p.fotoId)?.beschriftung.trim()) bild.hinweise.push({ art: 'ohne-platz', feld: 'beschriftung', fotoId: p.fotoId })
  }
  const ort = k.banner.get(seite.id)
  if (ort) legeBanner(k, bild, ort)
  if (k.ortOhnePlatz.has(seite.id)) bild.hinweise.push({ art: 'ohne-platz', feld: 'ort' })
  return bild
}
