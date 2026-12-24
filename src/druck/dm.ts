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

  planeCover() {
    return [
      { name: 'Cover_Vorderseite.jpg', inhalt: { art: 'cover', seite: 'vorne' }, ordner: 'Cover' },
      { name: 'Cover_Rueckseite.jpg', inhalt: { art: 'cover', seite: 'hinten' }, ordner: 'Cover' },
    ]
  },

  bestellhilfe({ format, seitenzahl, rueckentext, dateien }) {
    return {
      angaben: [
        ['Format', `${format.name}, ${format.einband}`],
        ['Papier', DRUCK.papier],
        ['Seitenzahl', String(seitenzahl)],
        ['Rückentext', rueckentext],
      ],
      schritte: [
        { titel: 'Produkt wählen', text: `dm-Fotobuch ${format.name}, ${format.einband}, ${DRUCK.papier}. Stelle ${seitenzahl} Seiten ein.` },
        { titel: 'Bilder hochladen', text: `Lade alle ${dateien} Innenbilder und die beiden Coverbilder hoch und sortiere sie nach Name oder Aufnahmezeit.` },
        { titel: 'Bildoptimierung ausschalten', text: 'Falls dm eine automatische Bildoptimierung anbietet: ausschalten.' },
        { titel: 'Ein Bild pro Doppelseite', text: 'Lege auf jede Doppelseite genau ein Bild, randlos über beide Seiten. Die erste und die letzte Seite sind Einzelbilder.' },
        { titel: 'Bis an alle vier Kanten', text: 'Wähle die Variante, die das Bild bis an alle vier Kanten zieht, nicht die mit weißem Rand.' },
        { titel: 'Nicht mehr verschieben', text: 'Verschiebe oder zoome das Bild danach nicht. Der graue Streifen am Rand ist der Beschnitt und wird abgeschnitten.' },
        { titel: 'Cover und Rücken', text: `Setze Vorder- und Rückseite als Bild ein und trage als Rückentext ein: ${rueckentext}` },
        { titel: 'Reihenfolge prüfen', text: 'Blättere alles einmal durch. Die Dateinamen nennen die Seitenzahlen.' },
        { titel: 'Erste und letzte Seite prüfen', text: 'Einzelbilder setzt dm nicht immer genau mittig. Der Hintergrund muss bis an alle Kanten reichen.' },
      ],
    }
  },
}
