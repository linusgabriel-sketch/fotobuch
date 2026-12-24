/**
 * Beschreibung eines Buchdesigns. Alles hier sind reine Daten, damit ein Design
 * eingefroren werden kann und alte Bände für immer gleich aussehen.
 */
export type Gewicht = 'normal' | 'fett'

export interface Textstil {
  /** Schriftgröße in pt */
  pt: number
  /** Zeilenhöhe als Vielfaches der Schriftgröße */
  zeile: number
  gewicht: Gewicht
  farbe: string
}

/** Bildformat: fest quer, fest hoch, quadratisch oder das des Fotos selbst */
export type BildArt = 'quer' | 'hoch' | 'quadrat' | 'eigen'
export type Knoten = { foto: BildArt } | { zeile: Knoten[] } | { spalte: Knoten[] }

export interface Vorlage {
  id: string
  name: string
  fotos: number
  /** randlos = bis in die Zugabe, satz = innerhalb der Seitenränder */
  flaeche: 'randlos' | 'satz'
  varianten: Knoten[]
  /** seite = nur Text, feld = Textfeld neben oder unter dem Foto */
  text?: 'seite' | 'feld'
}

export type FeldName = 'titel' | 'untertitel' | 'band' | 'jahr' | 'zeitraum' | 'text'

export interface Stapelteil {
  foto?: BildArt
  feld?: FeldName
  stil?: string
  /** Abstand zum Teil davor in mm */
  abstand?: number
}

/** Titel, Kapitelanfang, Schluss, Cover: untereinander gesetzte Teile */
export interface Stapelvorlage {
  grund: string
  /** Rand in mm rundum; "satz" = normale Seitenränder */
  rand: number | 'satz'
  waagrecht: 'links' | 'mitte'
  senkrecht: 'oben' | 'mitte' | 'unten'
  teile: Stapelteil[]
}

export interface BuchDesign {
  version: number
  name: string
  schrift: { familie: string; satz: string; gewicht: Record<Gewicht, number> }
  farben: { papier: string; platzhalter: string }
  /** Seitenränder ab Endmaß in mm */
  raender: { aussen: number; falz: number; oben: number; unten: number }
  abstaende: { bilder: number; beschriftung: number; ueberschrift: number; textfeld: number; absatz: number }
  bildformate: { quer: number; hoch: number; quadrat: number }
  /** Grenzen für das Bildformat "eigen" im Textfeld-Layout */
  textfeldAnteil: number
  beschriftungMaxZeilen: number
  stile: Record<string, Textstil>
  vorlagen: Vorlage[]
  kapitel: Stapelvorlage
  titelseite: Stapelvorlage
  schlussseite: Stapelvorlage
  coverVorne: Stapelvorlage
  coverHinten: Stapelvorlage
  /** Muster für den Rückentext, für alle Bände gleich */
  rueckentext: string
  bandText: string
}
