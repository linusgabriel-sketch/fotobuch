import { useState } from 'react'
import type { Exportbericht } from '../arbeit/typen'
import { DRUCK, FORMATE, STANDARD_FORMAT, type FormatId } from '../konfig/formate'
import { Ausgabe } from './Ausgabe'
import { arbeite, Dialog, Feld, Knopf } from './bausteine'

export function Testseiten({ zu }: { zu: () => void }) {
  const [format, setFormat] = useState<FormatId>(STANDARD_FORMAT)
  const [marke, setMarke] = useState(0)
  const f = FORMATE[format]
  return (
    <Dialog titel="Testseiten exportieren" zu={zu}>
      <p>Ein ganzes Testbuch mit {f.seiten.min} Seiten: Seitenzahlen, Millimeterskala an allen vier Rändern und eine rote Linie an der Schnittkante. So siehst du im dm-Editor, ob alles sitzt.</p>
      <Feld name="Format">
        <select value={format} onChange={(e) => setFormat(e.target.value as FormatId)}>
          {Object.values(FORMATE).map((x) => <option key={x.id} value={x.id}>{x.name}{x.geprueft ? '' : ' (noch nicht am dm-Editor geprüft)'}</option>)}
        </select>
      </Feld>
      <p className="leise klein">Innenseite {f.innen.breite} x {f.innen.hoehe} mm, Zugabe {DRUCK.zugabeMm} mm, {DRUCK.dpi} dpi. Ein früherer Export wird dabei aus dem Zwischenspeicher entfernt.</p>
      <Knopf art="haupt" onClick={async () => { if (await arbeite<Exportbericht>('Testseiten werden erstellt', { art: 'testseiten', formatId: format })) setMarke((m) => m + 1) }}>Testseiten erstellen</Knopf>
      <Ausgabe auftrag={'test:' + format} name={`Testseiten ${f.name}`} marke={marke} />
      <Knopf onClick={zu}>Schließen</Knopf>
    </Dialog>
  )
}
