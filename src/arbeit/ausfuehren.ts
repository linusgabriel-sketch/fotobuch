import { exportiereBand, exportiereTestseiten } from '../export/export'
import { sichere, stelleWiederHer } from '../export/sicherung'
import { bearbeiteFoto } from '../import/bearbeiten'
import { importiere } from '../import/import'
import type { Auftrag, Steuerung } from './typen'

/** Läuft unverändert im Worker und, falls der Browser das nicht kann, im Hauptprogramm. */
export function fuehreAuftragAus(a: Auftrag, s: Steuerung): Promise<unknown> {
  switch (a.art) {
    case 'import': return importiere(a.bandId, a.urlaubId, a.dateien, s)
    case 'bearbeiten': return bearbeiteFoto(a.fotoId, a.bearbeitung)
    case 'export': return exportiereBand(a.bandId, s)
    case 'testseiten': return exportiereTestseiten(a.formatId, s)
    case 'sicherung': return sichere(a.bandId, s)
    case 'wiederherstellen': return stelleWiederHer(a.dateien, s)
  }
}
