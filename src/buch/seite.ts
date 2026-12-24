import { DRUCK, type Format } from '../konfig/formate'
import { jahrVon, MITTE, type Ausschnitt, type Band, type Foto, type Platz, type Seite } from '../modell/typen'
import { effektiveDpi } from '../logik/dpi'
import { zeitraumText } from '../logik/zeit'
import { besteVariante, setzeBlock, type Rechteck } from './block'
import type { BuchDesign, FeldName, Gewicht, Stapelvorlage, Textstil, Vorlage } from './design/typen'
import { PT, umbrechen, type Messer } from './text'

/**
 * Layout-Berechnung in Millimetern. Ursprung ist die linke obere Ecke des Endmaßes,
 * die Zugabe liegt im Negativen. Vorschau und Export zeichnen genau dieses Ergebnis.
 */
export type Element =
  | { art: 'foto'; r: Rechteck; platz: number; fotoId: string | null; ausschnitt: Ausschnitt; dpi: number | null }
  | { art: 'text'; x: number; y: number; text: string; groesse: number; gewicht: Gewicht; farbe: string; mitte: boolean }

export type Hinweis =
  | { art: 'text-zu-lang'; feld: 'text' | 'titel' | 'beschriftung' | 'ueberschrift'; fotoId?: string }
  | { art: 'ohne-platz'; feld: 'text' | 'beschriftung' | 'ueberschrift'; fotoId?: string }
  | { art: 'leerer-platz'; platz: number }

export interface Seitenbild {
  breite: number
  hoehe: number
  grund: string
  platzhalter: string
  familie: string
  gewichte: Record<Gewicht, number>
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
  /** Zwischenüberschrift je Seite */
  ueberschriften: Map<string, string>
  messer: Messer
}

export type Lage = 'links' | 'rechts'
/** Seite 1 liegt rechts */
export const lageVon = (nummer: number): Lage => (nummer % 2 ? 'rechts' : 'links')

export function satzspiegel(format: Format, d: BuchDesign, lage: Lage): Rechteck {
  const { aussen, falz, oben, unten } = d.raender
  return {
    x: lage === 'links' ? aussen : falz,
    y: oben,
    b: format.innen.breite - aussen - falz,
    h: format.innen.hoehe - oben - unten,
  }
}

export const vorlageVon = (d: BuchDesign, id: string): Vorlage | undefined => d.vorlagen.find((v) => v.id === id)

const formatVon = (f: Foto | undefined, ersatz: number) => (f ? f.breite / f.hoehe : ersatz)

function leeresBild(k: Buchkontext, breite: number, hoehe: number, grund: string): Seitenbild {
  const { design: d } = k
  return {
    breite, hoehe, grund, platzhalter: d.farben.platzhalter, familie: d.schrift.familie, gewichte: d.schrift.gewicht,
    elemente: [], textflaechen: [], hinweise: [],
  }
}

function fotoElement(k: Buchkontext, r: Rechteck, p: Platz | undefined, platz: number): Element {
  const foto = p?.fotoId ? k.fotos.get(p.fotoId) : undefined
  const ausschnitt = p?.ausschnitt ?? MITTE
  return {
    art: 'foto', r, platz, fotoId: foto?.id ?? null, ausschnitt,
    dpi: foto ? effektiveDpi(foto.breite, foto.hoehe, r, ausschnitt) : null,
  }
}

function setzeText(bild: Seitenbild, k: Buchkontext, text: string, stil: Textstil, x: number, y: number, b: number, mitte = false, absatz = 0) {
  const block = umbrechen(text, b, stil, k.messer, absatz)
  const groesse = stil.pt * PT
  let breiteste = 0
  for (const z of block.zeilen) {
    breiteste = Math.max(breiteste, k.messer.breite(z.text, stil.gewicht) * groesse)
    bild.elemente.push({
      art: 'text', x: mitte ? x + b / 2 : x, y: y + z.y, text: z.text, groesse, gewicht: stil.gewicht, farbe: stil.farbe, mitte,
    })
  }
  if (block.anzahl) bild.textflaechen.push({ x: mitte ? x + (b - breiteste) / 2 : x, y, b: breiteste, h: block.hoehe })
  return block
}

export const einsetzen = (muster: string, band: Band) => {
  const jahr = String(jahrVon(band))
  const titel = band.titel.trim()
  return muster
    .replace('{nummer}', String(band.nummer))
    .replace('{titel}', titel)
    // Steht das Jahr schon im Titel, nicht doppelt nennen
    .replace('{jahr}', titel.includes(jahr) ? '' : jahr)
    .trim()
}

export const rueckentext = (band: Band, d: BuchDesign) => einsetzen(d.rueckentext, band)

function stapelseite(
  k: Buchkontext, v: Stapelvorlage, breite: number, hoehe: number, flaeche: Rechteck,
  felder: Partial<Record<FeldName, string>>, platz: Platz | undefined,
): Seitenbild {
  const d = k.design
  const bild = leeresBild(k, breite, hoehe, v.grund)
  const teile = v.teile.filter((t) => t.foto || (t.feld && felder[t.feld]?.trim()))
  const texthoehen = teile.map((t) =>
    t.feld ? umbrechen(felder[t.feld]!, flaeche.b, d.stile[t.stil!], k.messer, d.abstaende.absatz).hoehe : 0)
  const abstaende = teile.map((t, i) => (i ? t.abstand ?? 0 : 0))
  const texte = texthoehen.reduce((s, x) => s + x, 0) + abstaende.reduce((s, x) => s + x, 0)
  const hatFoto = teile.some((t) => t.foto)
  const frei = flaeche.h - texte
  // Ein Foto braucht mindestens ein Viertel der Fläche, sonst ist der Text zu lang
  if (frei < (hatFoto ? flaeche.h * 0.25 : 0)) bild.hinweise.push({ art: 'text-zu-lang', feld: felder.text ? 'text' : 'titel' })
  let fb = 0
  let fh = 0
  const fotoTeil = teile.find((t) => t.foto)
  if (fotoTeil) {
    const foto = platz?.fotoId ? k.fotos.get(platz.fotoId) : undefined
    const f = fotoTeil.foto === 'eigen' ? formatVon(foto, d.bildformate.quer) : d.bildformate[fotoTeil.foto!]
    fb = Math.min(flaeche.b, Math.max(frei, flaeche.h * 0.25) * f)
    fh = fb / f
  }
  const gesamt = texte + fh
  let y = flaeche.y + (v.senkrecht === 'mitte' ? Math.max(0, (flaeche.h - gesamt) / 2) : v.senkrecht === 'unten' ? Math.max(0, flaeche.h - gesamt) : 0)
  teile.forEach((t, i) => {
    y += abstaende[i]
    if (t.foto) {
      const x = flaeche.x + (v.waagrecht === 'mitte' ? (flaeche.b - fb) / 2 : 0)
      bild.elemente.push(fotoElement(k, { x, y, b: fb, h: fh }, platz, 0))
      if (!platz?.fotoId || !k.fotos.has(platz.fotoId)) bild.hinweise.push({ art: 'leerer-platz', platz: 0 })
      y += fh
    } else {
      y += setzeText(bild, k, felder[t.feld!]!, d.stile[t.stil!], flaeche.x, y, flaeche.b, v.waagrecht === 'mitte', d.abstaende.absatz).hoehe
    }
  })
  return bild
}

function bandFelder(band: Band, d: BuchDesign): Partial<Record<FeldName, string>> {
  const jahr = String(jahrVon(band))
  return {
    titel: band.titel || 'Ohne Titel',
    untertitel: band.untertitel,
    band: einsetzen(d.bandText, band),
    jahr: band.titel.includes(jahr) || band.untertitel.includes(jahr) ? '' : jahr,
  }
}

const rundum = (b: number, h: number, rand: number): Rechteck => ({ x: rand, y: rand, b: b - 2 * rand, h: h - 2 * rand })

export function gestalteCover(k: Buchkontext, seite: 'vorne' | 'hinten'): Seitenbild {
  const { breite, hoehe } = k.format.buch
  const v = seite === 'vorne' ? k.design.coverVorne : k.design.coverHinten
  const felder = bandFelder(k.band, k.design)
  if (seite === 'hinten') felder.text = k.band.cover.rueckseite
  return stapelseite(k, v, breite, hoehe, rundum(breite, hoehe, v.rand as number), felder, k.band.cover.foto)
}

export function gestalteSeite(k: Buchkontext, seite: Seite, nummer: number): Seitenbild {
  const { design: d, format, band } = k
  const { breite, hoehe } = format.innen
  const lage = lageVon(nummer)
  const satz = satzspiegel(format, d, lage)

  if (seite.art === 'titel') {
    return stapelseite(k, d.titelseite, breite, hoehe, rundum(breite, hoehe, d.titelseite.rand as number), bandFelder(band, d), undefined)
  }
  if (seite.art === 'schluss') {
    return stapelseite(k, d.schlussseite, breite, hoehe, rundum(breite, hoehe, d.schlussseite.rand as number),
      { ...bandFelder(band, d), text: band.schlusstext }, undefined)
  }
  if (seite.art === 'kapitel') {
    const u = band.urlaube.find((x) => x.id === seite.urlaubId)
    const daten = [...k.fotos.values()].filter((f) => f.urlaubId === seite.urlaubId && f.aufnahme && f.entscheidung === 'ja').map((f) => f.aufnahme!)
    return stapelseite(k, d.kapitel, breite, hoehe, satz,
      { titel: u?.name || 'Ohne Namen', zeitraum: zeitraumText(u?.von ?? null, u?.bis ?? null, daten) }, seite.plaetze[0])
  }

  const bild = leeresBild(k, breite, hoehe, d.farben.papier)
  const vorlage = vorlageVon(d, seite.vorlageId)
  const ueberschrift = k.ueberschriften.get(seite.id)
  const beschriftungen = seite.plaetze.map((p) => (p.fotoId && k.fotos.get(p.fotoId)?.beschriftung.trim()) || '')
  if (!vorlage) return bild

  if (vorlage.flaeche === 'randlos') {
    const z = DRUCK.zugabeMm
    bild.elemente.push(fotoElement(k, { x: -z, y: -z, b: breite + 2 * z, h: hoehe + 2 * z }, seite.plaetze[0], 0))
    if (beschriftungen[0]) bild.hinweise.push({ art: 'ohne-platz', feld: 'beschriftung', fotoId: seite.plaetze[0].fotoId! })
    if (ueberschrift) bild.hinweise.push({ art: 'ohne-platz', feld: 'ueberschrift' })
  } else {
    let flaeche = satz
    if (ueberschrift) {
      const h = setzeText(bild, k, ueberschrift, d.stile.ueberschrift, satz.x, satz.y, satz.b).hoehe
      const weg = h + d.abstaende.ueberschrift
      if (weg > satz.h / 3) bild.hinweise.push({ art: 'text-zu-lang', feld: 'ueberschrift' })
      flaeche = { ...satz, y: satz.y + weg, h: satz.h - weg }
    }
    let textfeld: Rechteck | null = vorlage.text === 'seite' ? flaeche : null
    if (vorlage.text === 'feld') {
      const ab = d.abstaende.textfeld
      if (flaeche.b > flaeche.h * 1.2) {
        const bt = flaeche.b * d.textfeldAnteil
        textfeld = { ...flaeche, x: flaeche.x + flaeche.b - bt, b: bt }
        flaeche = { ...flaeche, b: flaeche.b - bt - ab }
      } else {
        const ht = flaeche.h * d.textfeldAnteil
        textfeld = { ...flaeche, y: flaeche.y + flaeche.h - ht, h: ht }
        flaeche = { ...flaeche, h: flaeche.h - ht - ab }
      }
    }
    if (vorlage.varianten.length) {
      const formate = Array.from({ length: vorlage.fotos }, (_, i) => {
        const id = seite.plaetze[i]?.fotoId
        return formatVon(id ? k.fotos.get(id) : undefined, d.bildformate.quer)
      })
      const { baum } = besteVariante(vorlage.varianten, formate, flaeche, d.abstaende.bilder, d.bildformate)
      const stil = d.stile.beschriftung
      const lh = stil.pt * PT * stil.zeile
      // Platz für die längste Beschriftung der Seite: schrittweise, weil schmalere Bilder mehr Zeilen brauchen
      let zeilen = beschriftungen.some(Boolean) ? 1 : 0
      let plaetze: Rechteck[] = []
      for (;;) {
        const unter = zeilen ? zeilen * lh + d.abstaende.beschriftung : 0
        plaetze = setzeBlock(baum, flaeche, d.abstaende.bilder, unter, d.bildformate, formate)
        const noetig = Math.max(0, ...plaetze.map((r, i) => (beschriftungen[i] ? umbrechen(beschriftungen[i], r.b, stil, k.messer).anzahl : 0)))
        if (noetig <= zeilen || zeilen >= d.beschriftungMaxZeilen) break
        zeilen++
      }
      plaetze.forEach((r, i) => {
        bild.elemente.push(fotoElement(k, r, seite.plaetze[i], i))
        if (!beschriftungen[i]) return
        const block = setzeText(bild, k, beschriftungen[i], stil, r.x, r.y + r.h + d.abstaende.beschriftung, r.b)
        if (block.anzahl > zeilen) bild.hinweise.push({ art: 'text-zu-lang', feld: 'beschriftung', fotoId: seite.plaetze[i].fotoId! })
      })
    }
    if (textfeld && seite.text.trim()) {
      const block = setzeText(bild, k, seite.text, d.stile.text, textfeld.x, textfeld.y, textfeld.b, false, d.abstaende.absatz)
      if (block.hoehe > textfeld.h + 0.01) bild.hinweise.push({ art: 'text-zu-lang', feld: 'text' })
    }
  }
  for (let i = 0; i < vorlage.fotos; i++) {
    const id = seite.plaetze[i]?.fotoId
    if (!id || !k.fotos.has(id)) bild.hinweise.push({ art: 'leerer-platz', platz: i })
  }
  if (!vorlage.text && seite.text.trim()) bild.hinweise.push({ art: 'ohne-platz', feld: 'text' })
  return bild
}
