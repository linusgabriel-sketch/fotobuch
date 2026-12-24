import { DRUCK } from '../konfig/formate'
import type { Ausgabedatei, Druckanbieter } from './anbieter'

export const dm: Druckanbieter = {
  id: 'dm',
  name: 'dm-Fotobuch',

  /** Seite 1 allein, dann Doppelseiten, zuletzt die letzte Seite allein */
  planeInnenseiten(seitenzahl) {
    const gruppen: number[][] = [[1]]
    for (let s = 2; s < seitenzahl; s += 2) gruppen.push(s + 1 < seitenzahl ? [s, s + 1] : [s])
    if (seitenzahl > 1) gruppen.push([seitenzahl])
    return gruppen.map((seiten, i): Ausgabedatei => ({
      name: `${String(i + 1).padStart(2, '0')}_Seite-${seiten.join('-')}.jpg`,
      inhalt: { art: 'seiten', seiten },
      ordner: 'Innenseiten',
    }))
  },

  planeCover(rueckenMm) {
    return [{ name: 'Cover.jpg', inhalt: { art: 'cover', rueckenMm }, ordner: 'Cover' }]
  },

  bestellhilfe({ format, seitenzahl, rueckenMm, dateien }) {
    return {
      angaben: [
        ['Format', `${format.name}, ${format.einband}`],
        ['Papier', DRUCK.papier],
        ['Seitenzahl', String(seitenzahl)],
        ['Buchrücken', `${rueckenMm.toFixed(1).replace('.', ',')} mm`],
      ],
      schritte: [
        { titel: 'Produkt wählen', text: `dm-Fotobuch ${format.name}, ${format.einband}, ${DRUCK.papier}.` },
        { titel: 'Zuerst die Seitenzahl einstellen', text: `Stelle bei dm unter „Buch“ ${seitenzahl} Seiten ein. Davon hängt die Breite des Buchrückens ab, deshalb muss das vor dem Cover passieren.` },
        { titel: 'Bilder hochladen', text: `Lade Cover.jpg und alle ${dateien} Innenbilder hoch und sortiere sie nach Name oder Aufnahmezeit.` },
        { titel: 'Bildoptimierung ausschalten', text: 'Falls dm eine automatische Bildoptimierung anbietet: ausschalten.' },
        { titel: 'Cover einsetzen', text: 'Ziehe Cover.jpg über das ganze Cover. Es enthält Rückseite, Buchrücken und Vorderseite in einem Bild. Der Buchrücken muss genau auf dem Rücken liegen.' },
        { titel: 'Platzhalter „Dein Buchtitel“ löschen', text: 'dm legt einen eigenen Titel auf Cover und Rücken. Lösche ihn, sonst wird er mitgedruckt.' },
        { titel: 'Ein Bild pro Doppelseite', text: 'Lege auf jede Doppelseite genau ein Bild, randlos über beide Seiten. Die erste und die letzte Seite sind Einzelbilder.' },
        { titel: 'Bis an alle vier Kanten', text: 'Wähle die Variante, die das Bild bis an alle vier Kanten zieht, nicht die mit weißem Rand.' },
        { titel: 'Nicht mehr verschieben', text: 'Verschiebe oder zoome das Bild danach nicht. Der graue Streifen am Rand ist der Beschnitt und wird abgeschnitten.' },
        { titel: 'Reihenfolge prüfen', text: 'Blättere alles einmal durch. Die Dateinamen nennen die Seitenzahlen.' },
        { titel: 'Erste und letzte Seite prüfen', text: 'Einzelbilder setzt dm nicht immer genau mittig. Das Schwarz muss bis an alle Kanten reichen.' },
      ],
    }
  },
}
