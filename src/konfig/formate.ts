/**
 * EINZIGE Stelle für Buchformate, Druckmaße und Preise.
 * Alle Maße in Millimetern, Preise in Cent.
 */
export type FormatId = 'a4hoch' | 'a4quer' | 'quadrat20'

export interface Preis {
  basisCent: number
  basisSeiten: number
  schrittCent: number
  schrittSeiten: number
  stand: string
}

export interface Format {
  id: FormatId
  name: string
  einband: string
  /** Buchmaß laut dm (Außenmaß, wird für das Cover benutzt) */
  buch: { breite: number; hoehe: number }
  /** Endmaß einer Innenseite nach dem Beschnitt */
  innen: { breite: number; hoehe: number }
  /** Cover als ein Bild: Rückseite, Buchrücken, Vorderseite */
  cover: {
    beschnittSeite: number
    beschnittOben: number
    /** Rückenbreite = basis + jeSeite x (Seitenzahl - abSeiten) */
    ruecken: { basis: number; jeSeite: number; abSeiten: number }
    geprueft: boolean
  }
  /** true, wenn das Innenmaß am dm-Editor geprüft ist */
  geprueft: boolean
  seiten: { min: number; max: number; schritt: number }
  /** null = "Preis bei dm prüfen" */
  preis: Preis | null
}

/** Am dm-Editor mit 24, 50 und 100 Seiten gemessen (A4 Hoch, Digitaldruck), auf etwa 0,5 mm genau */
const RUECKEN = { basis: 7.1, jeSeite: 0.068, abSeiten: 24 }

export const DRUCK = {
  dpi: 300,
  /** Zugabe rundum, wird abgeschnitten */
  zugabeMm: 3,
  jpegQualitaet: 93,
  /** dm verarbeitet Bilder bis 25 Megapixel */
  maxMegapixel: 25,
  /** So viel darf an jeder Kante zusätzlich fehlen */
  toleranzMm: 5,
  /** Texte ab Endmaß. Das Buchdesign setzt Text mittig in die Streifen, bei drei Zeilen sind das 8,8 mm. */
  sicherheitMm: 8.5,
  /** ... und innen am Falz */
  sicherheitFalzMm: 15,
  /** Erste und letzte Seite: Abstand des Inhalts zu jeder Kante */
  einzelseiteAbstandMm: 30,
  papier: 'Digitaldruck (klassische Bindung)',
  /** Nur zur Erinnerung, erscheint nicht in der Oberfläche */
  weiterePapiere: ['Fotopapier'],
} as const

export const STANDARD_FORMAT: FormatId = 'a4hoch'

export const FORMATE: Record<FormatId, Format> = {
  a4hoch: {
    id: 'a4hoch',
    name: 'A4 Hoch',
    einband: 'Hardcover',
    buch: { breite: 215, hoehe: 275 },
    // Aus einem Screenshot des dm-Editors berechnet, auf etwa 1 mm genau.
    innen: { breite: 212, hoehe: 275 },
    cover: { beschnittSeite: 18, beschnittOben: 15, ruecken: RUECKEN, geprueft: true },
    geprueft: true,
    seiten: { min: 24, max: 152, schritt: 2 },
    preis: { basisCent: 995, basisSeiten: 24, schrittCent: 85, schrittSeiten: 2, stand: '1.12.2026' },
  },
  a4quer: {
    id: 'a4quer',
    name: 'A4 Quer',
    einband: 'Hardcover',
    buch: { breite: 285, hoehe: 192 },
    innen: { breite: 285, hoehe: 192 }, // vorläufig, noch messen
    cover: { beschnittSeite: 18, beschnittOben: 15, ruecken: RUECKEN, geprueft: false }, // vorläufig wie A4 Hoch
    geprueft: false,
    seiten: { min: 24, max: 152, schritt: 2 },
    preis: null,
  },
  quadrat20: {
    id: 'quadrat20',
    name: 'Quadratisch 20x20',
    einband: 'Hardcover',
    buch: { breite: 193, hoehe: 193 },
    innen: { breite: 193, hoehe: 193 }, // vorläufig, noch messen
    cover: { beschnittSeite: 18, beschnittOben: 15, ruecken: RUECKEN, geprueft: false }, // vorläufig wie A4 Hoch
    geprueft: false,
    seiten: { min: 24, max: 152, schritt: 2 },
    preis: null,
  },
}

/** Rückenbreite in mm, auf 0,1 mm gerundet */
export function rueckenbreite(seiten: number, f: Format): number {
  const { basis, jeSeite, abSeiten } = f.cover.ruecken
  return Math.round((basis + jeSeite * Math.max(0, seiten - abSeiten)) * 10) / 10
}
