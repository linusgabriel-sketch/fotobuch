import type { Format } from '../konfig/formate'

/** Ein Bild der Ausgabe: eine einzelne Seite oder eine Doppelseite. */
export interface Ausgabedatei {
  name: string
  /** Seitennummern von links nach rechts oder das Cover */
  inhalt: { art: 'seiten'; seiten: number[] } | { art: 'cover'; rueckenMm: number }
  ordner: string
}

export interface Bestellpunkt { titel: string; text: string }

/** Schnittstelle, über die später weitere Druckanbieter dazukommen können. */
export interface Druckanbieter {
  id: string
  name: string
  planeInnenseiten(seitenzahl: number): Ausgabedatei[]
  /** Rückseite, Buchrücken und Vorderseite in einem Bild */
  planeCover(rueckenMm: number): Ausgabedatei[]
  bestellhilfe(a: { format: Format; seitenzahl: number; rueckenMm: number; dateien: number }): { angaben: [string, string][]; schritte: Bestellpunkt[] }
}
