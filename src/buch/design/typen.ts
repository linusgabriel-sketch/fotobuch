/**
 * Beschreibung eines Buchdesigns. Alles hier sind reine Daten, damit ein Design
 * eingefroren werden kann und alte Bände für immer gleich aussehen. Maße in mm.
 */
export type Schriftart = 'titel' | 'text'

export interface Textstil {
  schrift: Schriftart
  /** Schriftgröße in mm */
  mm: number
  gewicht: number
  /** Zeilenabstand als Vielfaches der Größe */
  zeile: number
}

/** Teilt eine Fläche. Die Anteile sind mm auf A4 Hoch, andere Formate teilen im selben Verhältnis. */
export type Knoten = 'foto' | { zeile: Knoten[]; anteile: number[] } | { spalte: Knoten[]; anteile: number[] }

export interface Vorlage {
  id: string
  name: string
  fotos: number
  /** Aufteilung für hohe und quadratische Seiten und für breite Seiten */
  hoch: Knoten
  quer: Knoten
  /** unten = Beschriftung im Streifen, oben = großer Text über dem Foto */
  text?: 'unten' | 'oben'
}

export interface BuchDesign {
  version: number
  name: string
  schriftsatz: string
  schriften: Record<Schriftart, { familie: string; versalhoehe: number }>
  farben: { grund: string; schrift: string; platzhalter: string; band: string }
  /** Schwarze Fuge zwischen Fotos */
  fuge: number
  /** Texte: Abstand zum Rand und zum Falz */
  textrand: number
  /** Lange Namen: höchstens so weit verkleinern, danach zwei Zeilen */
  kleinster: number
  stile: Record<'titelVorne' | 'urlaub' | 'bandHinten' | 'gross' | 'route' | 'saetze' | 'zeitraum' | 'kurz' | 'ort' | 'rueckenBand' | 'rueckenTitel' | 'seite1Titel' | 'seite1Jahr', Textstil>
  /** Höhe des Streifens unter dem Foto bei 1, 2 und 3 Zeilen */
  streifen: number[]
  gross: { luft: number; maxZeichen: number; maxZeilen: number }
  banner: { seite: number; oben: number; unten: number }
  auftakt: { fotoHoehe: number; oben: number; abstand: number }
  seite1: { rand: number; abstand: number }
  cover: {
    vorne: { links: number; oben: number }
    hinten: { links: number; unten: number; abstand: number; sperrzone: number }
    ruecken: { anteil: number; max: number; rand: number }
    /** Verlauf hinter dem Titel: Mindestkontrast und Länge des Auslaufs */
    verlauf: { kontrast: number; auslauf: number }
  }
  vorlagen: Vorlage[]
}
