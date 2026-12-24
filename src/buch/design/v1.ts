import type { BuchDesign } from './typen'

/**
 * Buchdesign Version 1. EINGEFROREN, sobald der erste Band gedruckt ist:
 * Für Änderungen eine neue Datei v2.ts anlegen und in index.ts eintragen.
 * Der Test "design" schlägt an, wenn sich diese Datei ändert.
 */
const TINTE = '#22252a'
const LEISE = '#6b7078'
const PAPIER = '#ffffff'
const GRUND = '#eceae5'

export const v1: BuchDesign = {
  version: 1,
  name: 'Neutral',
  schrift: { familie: 'Fotobuch Serif', satz: 'v1', gewicht: { normal: 400, fett: 600 } },
  farben: { papier: PAPIER, platzhalter: '#e6e7ea' },
  raender: { aussen: 15, falz: 20, oben: 16, unten: 18 },
  abstaende: { bilder: 5, beschriftung: 2, ueberschrift: 7, textfeld: 9, absatz: 2.5 },
  bildformate: { quer: 4 / 3, hoch: 3 / 4, quadrat: 1 },
  textfeldAnteil: 0.36,
  beschriftungMaxZeilen: 3,
  stile: {
    titelGross: { pt: 34, zeile: 1.15, gewicht: 'fett', farbe: TINTE },
    kapitel: { pt: 28, zeile: 1.15, gewicht: 'fett', farbe: TINTE },
    ueberschrift: { pt: 15, zeile: 1.25, gewicht: 'fett', farbe: TINTE },
    untertitel: { pt: 14, zeile: 1.35, gewicht: 'normal', farbe: TINTE },
    klein: { pt: 11, zeile: 1.4, gewicht: 'normal', farbe: LEISE },
    text: { pt: 11.5, zeile: 1.5, gewicht: 'normal', farbe: TINTE },
    beschriftung: { pt: 9, zeile: 1.35, gewicht: 'normal', farbe: LEISE },
  },
  vorlagen: [
    { id: 'randlos', name: 'Randlos', fotos: 1, flaeche: 'randlos', varianten: [{ foto: 'eigen' }] },
    { id: 'einzel', name: 'Mit Rand', fotos: 1, flaeche: 'satz', varianten: [{ foto: 'eigen' }] },
    {
      id: 'zwei', name: 'Zwei Fotos', fotos: 2, flaeche: 'satz',
      varianten: [
        { spalte: [{ foto: 'quer' }, { foto: 'quer' }] },
        { zeile: [{ foto: 'quer' }, { foto: 'quer' }] },
        { zeile: [{ foto: 'hoch' }, { foto: 'hoch' }] },
        { spalte: [{ foto: 'quer' }, { foto: 'hoch' }] },
        { spalte: [{ foto: 'hoch' }, { foto: 'quer' }] },
        { zeile: [{ foto: 'quer' }, { foto: 'hoch' }] },
        { zeile: [{ foto: 'hoch' }, { foto: 'quer' }] },
      ],
    },
    {
      id: 'drei', name: 'Drei Fotos', fotos: 3, flaeche: 'satz',
      varianten: [
        { spalte: [{ foto: 'quer' }, { zeile: [{ foto: 'hoch' }, { foto: 'hoch' }] }] },
        { spalte: [{ zeile: [{ foto: 'hoch' }, { foto: 'hoch' }] }, { foto: 'quer' }] },
        { spalte: [{ foto: 'quer' }, { zeile: [{ foto: 'quer' }, { foto: 'quer' }] }] },
        { zeile: [{ foto: 'hoch' }, { spalte: [{ foto: 'hoch' }, { foto: 'hoch' }] }] },
        { zeile: [{ spalte: [{ foto: 'quer' }, { foto: 'quer' }] }, { foto: 'hoch' }] },
        { zeile: [{ foto: 'hoch' }, { spalte: [{ foto: 'quer' }, { foto: 'quer' }] }] },
        { spalte: [{ zeile: [{ foto: 'quer' }, { foto: 'hoch' }] }, { foto: 'quer' }] },
        { spalte: [{ foto: 'quer' }, { zeile: [{ foto: 'hoch' }, { foto: 'quer' }] }] },
        { spalte: [{ zeile: [{ foto: 'hoch' }, { foto: 'quer' }] }, { foto: 'hoch' }] },
      ],
    },
    {
      id: 'vier', name: 'Vier Fotos', fotos: 4, flaeche: 'satz',
      varianten: [
        { spalte: [{ zeile: [{ foto: 'hoch' }, { foto: 'hoch' }] }, { zeile: [{ foto: 'hoch' }, { foto: 'hoch' }] }] },
        { spalte: [{ zeile: [{ foto: 'quer' }, { foto: 'quer' }] }, { zeile: [{ foto: 'quer' }, { foto: 'quer' }] }] },
        { spalte: [{ zeile: [{ foto: 'quer' }, { foto: 'quer' }] }, { zeile: [{ foto: 'hoch' }, { foto: 'hoch' }] }] },
        { spalte: [{ zeile: [{ foto: 'hoch' }, { foto: 'hoch' }] }, { zeile: [{ foto: 'quer' }, { foto: 'quer' }] }] },
        { spalte: [{ zeile: [{ foto: 'quer' }, { foto: 'hoch' }] }, { zeile: [{ foto: 'hoch' }, { foto: 'quer' }] }] },
        { spalte: [{ zeile: [{ foto: 'hoch' }, { foto: 'quer' }] }, { zeile: [{ foto: 'quer' }, { foto: 'hoch' }] }] },
        { spalte: [{ zeile: [{ foto: 'quer' }, { foto: 'hoch' }] }, { zeile: [{ foto: 'quer' }, { foto: 'hoch' }] }] },
        { spalte: [{ zeile: [{ foto: 'hoch' }, { foto: 'quer' }] }, { zeile: [{ foto: 'hoch' }, { foto: 'quer' }] }] },
        { spalte: [{ foto: 'quer' }, { zeile: [{ foto: 'quer' }, { foto: 'quer' }, { foto: 'quer' }] }] },
        { spalte: [{ foto: 'quer' }, { zeile: [{ foto: 'hoch' }, { foto: 'hoch' }, { foto: 'hoch' }] }] },
      ],
    },
    { id: 'foto-text', name: 'Foto und Text', fotos: 1, flaeche: 'satz', text: 'feld', varianten: [{ foto: 'eigen' }] },
    { id: 'text', name: 'Nur Text', fotos: 0, flaeche: 'satz', text: 'seite', varianten: [] },
  ],
  kapitel: {
    grund: PAPIER, rand: 'satz', waagrecht: 'links', senkrecht: 'mitte',
    teile: [
      { foto: 'eigen' },
      { feld: 'titel', stil: 'kapitel', abstand: 12 },
      { feld: 'zeitraum', stil: 'untertitel', abstand: 3 },
    ],
  },
  titelseite: {
    grund: PAPIER, rand: 32, waagrecht: 'mitte', senkrecht: 'mitte',
    teile: [
      { feld: 'band', stil: 'klein' },
      { feld: 'titel', stil: 'titelGross', abstand: 8 },
      { feld: 'untertitel', stil: 'untertitel', abstand: 5 },
      { feld: 'jahr', stil: 'untertitel', abstand: 5 },
    ],
  },
  schlussseite: {
    grund: PAPIER, rand: 32, waagrecht: 'mitte', senkrecht: 'mitte',
    teile: [
      { feld: 'text', stil: 'text' },
      { feld: 'band', stil: 'klein', abstand: 8 },
    ],
  },
  coverVorne: {
    grund: GRUND, rand: 32, waagrecht: 'mitte', senkrecht: 'mitte',
    teile: [
      { foto: 'quadrat' },
      { feld: 'titel', stil: 'titelGross', abstand: 13 },
      { feld: 'untertitel', stil: 'untertitel', abstand: 3 },
      { feld: 'band', stil: 'klein', abstand: 6 },
    ],
  },
  coverHinten: {
    grund: GRUND, rand: 32, waagrecht: 'mitte', senkrecht: 'mitte',
    teile: [
      { feld: 'text', stil: 'text' },
      { feld: 'band', stil: 'klein', abstand: 10 },
    ],
  },
  rueckentext: 'Band {nummer} · {titel} {jahr}',
  bandText: 'Band {nummer}',
}
