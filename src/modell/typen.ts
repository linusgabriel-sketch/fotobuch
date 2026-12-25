import type { FormatId } from '../konfig/formate'

export type Entscheidung = 'offen' | 'ja' | 'vielleicht' | 'nein'

/** Drehen und Zuschneiden. Das Original bleibt immer unverändert. */
export interface Bearbeitung {
  drehung: 0 | 90 | 180 | 270
  /** Feines Geraderichten in Grad */
  winkel: number
  /** Rahmen als Anteile (0..1) des gedrehten Bildes */
  schnitt: { x: number; y: number; b: number; h: number }
}

export interface Foto {
  id: string
  bandId: string
  urlaubId: string
  name: string
  typ: string
  groesse: number
  /** Pixel nach EXIF-Drehung und nach der Bearbeitung */
  breite: number
  hoehe: number
  /** Pixel des Originals, nur bei bearbeiteten Fotos */
  roh?: { breite: number; hoehe: number } | null
  bearbeitung?: Bearbeitung | null
  /** Von Hand gewählter Platz in der Reihenfolge, gleiche Skala wie die Aufnahmezeit in Sekunden */
  rang?: number | null
  /** Ortszeit der Aufnahme "2026-07-12T14:03:11" oder null */
  aufnahme: string | null
  /** Bruchteil der Sekunde aus EXIF, für Serienbilder */
  subsek: string
  zeitQuelle: 'exif' | 'hand' | null
  lat: number | null
  lon: number | null
  hash: string
  entscheidung: Entscheidung
  beschriftung: string
}

/** Bildmitte (0..1) und Zoom (>= 1) innerhalb des Bildplatzes */
export interface Ausschnitt { x: number; y: number; zoom: number }

export interface Platz { fotoId: string | null; ausschnitt: Ausschnitt }

export type SeitenArt = 'titel' | 'schluss' | 'kapitel' | 'inhalt'

export interface Seite {
  id: string
  art: SeitenArt
  /** Vorlage aus dem Buchdesign, "auftakt-links", "auftakt-rechts" oder "leer" */
  vorlageId: string
  urlaubId: string | null
  plaetze: Platz[]
  /** Von Hand geändert: bleibt beim erneuten Auto-Layout erhalten */
  hand: boolean
}

export interface Abschnitt { id: string; titel: string; abFotoId: string }

export interface Urlaub {
  id: string
  name: string
  von: string | null
  bis: string | null
  abschnitte: Abschnitt[]
  /** Großes Foto links im Auftakt; null = Vorschlag der App */
  titelFotoId: string | null
}

export interface Cover {
  foto: Platz
  /** Zeilen der Route auf der Rückseite; leer = aus den Orten */
  route: string
  /** Von Hand gesetzte Rückenbreite, gilt nur für diese Seitenzahl */
  ruecken: { mm: number; seiten: number } | null
}

export interface Band {
  id: string
  nummer: number
  titel: string
  /** null = aus den Fotos ableiten */
  jahr: number | null
  jahrAuto: number
  formatId: FormatId
  designVersion: number
  urlaube: Urlaub[]
  /** null = Vorschlag der App */
  seitenWunsch: number | null
  buch: Seite[] | null
  cover: Cover
  /** Farbe für Rückseite und Buchrücken */
  farbe: string
  /** true = selbst gewählt, sonst folgt sie dem Titelfoto */
  farbeVonHand: boolean
  /** Ortsbanner auf jeder Doppelseite */
  ortUeberall: boolean
  auswahl: { urlaubId: string | null; fotoId: string | null; filter: 'alle' | Entscheidung }
  beschriftenFotoId: string | null
  angelegt: string
  /** Zeitpunkt der letzten inhaltlichen Änderung */
  geaendert: string
  gesichert: string | null
}

export const MITTE: Ausschnitt = { x: 0.5, y: 0.5, zoom: 1 }
export const neueId = () => crypto.randomUUID()
export const jahrVon = (b: Pick<Band, 'jahr' | 'jahrAuto'>) => b.jahr ?? b.jahrAuto

/** Titel ohne angehängtes Jahr, weil das Jahr in einer eigenen Zeile steht */
export const titelOhneJahr = (b: Pick<Band, 'titel' | 'jahr' | 'jahrAuto'>) => {
  const t = b.titel.trim(), jahr = String(jahrVon(b))
  return t.endsWith(jahr) && t.length > jahr.length ? t.slice(0, -jahr.length).trim() : t
}
