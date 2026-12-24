/** Faustregeln und Startwerte der App. */
export const REGELN = {
  fotosProSeite: { min: 1.2, ideal: 2, max: 3.2 },
  /** Bis zu diesem Anteil außerhalb des Rahmens zeigt die Ampel gelb statt rot */
  ampelGelbAnteil: 0.15,
  dpi: { gelb: 200, rot: 150 },
  /** Fotos innerhalb dieses Abstands gehören zu einer Gruppe */
  gruppeSekunden: 60,
  /** Ab dieser Entfernung schlägt die App einen Ortswechsel vor */
  ortswechselKm: 15,
  vorschauPx: 1600,
  miniaturPx: 400,
  /** Fotos je Paket im Teilen-Menü */
  teilenPaket: 10,
  /** Größe einer Sicherungsdatei */
  sicherungTeilMb: 500,
  /** Warnen, wenn weniger als dieser Anteil Speicher frei ist */
  speicherWarnungFrei: 0.1,
  maxZoom: 4,
} as const
