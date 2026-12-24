import type { BuchDesign, Knoten } from './typen'

/**
 * Buchdesign Version 1. EINGEFROREN, sobald der erste Band gedruckt ist:
 * Für Änderungen eine neue Datei v2.ts anlegen und in index.ts eintragen.
 * Der Test "Design 1 ist eingefroren" schlägt an, wenn sich etwas ändert.
 */
const drei: Knoten = { spalte: ['foto', { zeile: ['foto', 'foto'], anteile: [1, 1] }], anteile: [144.5, 127.5] }
const vier: Knoten = { zeile: ['foto', { spalte: ['foto', 'foto', 'foto'], anteile: [1, 1, 1] }], anteile: [119.8, 89.2] }

export const v1: BuchDesign = {
  version: 1,
  name: 'Schwarz',
  schriftsatz: 'v1',
  schriften: {
    titel: { familie: 'Buch Unbounded', versalhoehe: 0.75 },
    text: { familie: 'Buch Inter Tight', versalhoehe: 0.7275 },
  },
  farben: { grund: '#000000', schrift: '#ffffff', platzhalter: '#2a2c30', band: '#006b7a' },
  fuge: 3,
  textrand: 15,
  kleinster: 0.6,
  stile: {
    titelVorne: { schrift: 'titel', mm: 27, gewicht: 800, zeile: 1.02 },
    urlaub: { schrift: 'titel', mm: 26, gewicht: 800, zeile: 1 },
    bandHinten: { schrift: 'titel', mm: 21, gewicht: 800, zeile: 1 },
    gross: { schrift: 'titel', mm: 17, gewicht: 800, zeile: 1.12 },
    route: { schrift: 'titel', mm: 8, gewicht: 400, zeile: 1.35 },
    saetze: { schrift: 'text', mm: 7.7, gewicht: 500, zeile: 1.35 },
    zeitraum: { schrift: 'titel', mm: 7, gewicht: 400, zeile: 1.2 },
    kurz: { schrift: 'text', mm: 6.7, gewicht: 500, zeile: 1.35 },
    ort: { schrift: 'titel', mm: 11, gewicht: 700, zeile: 1.12 },
    rueckenBand: { schrift: 'titel', mm: 7, gewicht: 800, zeile: 1 },
    rueckenTitel: { schrift: 'titel', mm: 7, gewicht: 500, zeile: 1 },
    seite1Titel: { schrift: 'titel', mm: 16.5, gewicht: 800, zeile: 1.1 },
    seite1Jahr: { schrift: 'titel', mm: 16.5, gewicht: 800, zeile: 1.1 },
  },
  streifen: [23, 34, 44],
  gross: { luft: 15, maxZeichen: 60, maxZeilen: 4 },
  banner: { seite: 13, oben: 13.5, unten: 7 },
  auftakt: { fotoHoehe: 197, oben: 11.5, abstand: 9 },
  seite1: { rand: 30, abstand: 5.8 },
  cover: {
    vorne: { links: 16, oben: 16 },
    hinten: { links: 16, unten: 26, abstand: 9, sperrzone: 20 },
    ruecken: { anteil: 0.55, max: 7, rand: 15 },
    verlauf: { kontrast: 3, auslauf: 120 },
  },
  vorlagen: [
    { id: 'ganz', name: 'Ganze Seite', fotos: 1, hoch: 'foto', quer: 'foto' },
    {
      id: 'zwei', name: 'Zwei Fotos', fotos: 2,
      hoch: { spalte: ['foto', 'foto'], anteile: [1, 1] }, quer: { zeile: ['foto', 'foto'], anteile: [1, 1] },
    },
    {
      id: 'drei', name: 'Drei Fotos', fotos: 3,
      hoch: drei, quer: { zeile: ['foto', { spalte: ['foto', 'foto'], anteile: [1, 1] }], anteile: [170, 112] },
    },
    { id: 'vier', name: 'Vier Fotos', fotos: 4, hoch: vier, quer: vier },
    { id: 'unten', name: 'Text unten', fotos: 1, hoch: 'foto', quer: 'foto', text: 'unten' },
    { id: 'oben', name: 'Großer Text', fotos: 1, hoch: 'foto', quer: 'foto', text: 'oben' },
  ],
}
