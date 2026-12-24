import type { FormatId } from '../konfig/formate'

export type Entscheidung = 'offen' | 'ja' | 'vielleicht' | 'nein'

export interface Foto {
  id: string
  bandId: string
  urlaubId: string
  name: string
  typ: string
  groesse: number
  /** Pixel des Originals, nach EXIF-Drehung */
  breite: number
  hoehe: number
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
  /** Vorlage aus dem Buchdesign; "leer" für leere Seiten */
  vorlageId: string
  urlaubId: string | null
  plaetze: Platz[]
  text: string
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
  /** Foto der Eröffnungsseite; null = erstes Foto */
  titelFotoId: string | null
}

export interface Cover {
  foto: Platz
  rueckseite: string
}

export interface Band {
  id: string
  nummer: number
  titel: string
  untertitel: string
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
  schlusstext: string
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
