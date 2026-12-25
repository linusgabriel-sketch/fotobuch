import { useState } from 'react'
import { sekunden, zeitText } from '../logik/zeit'
import type { Foto } from '../modell/typen'
import { useBand } from './BandKontext'
import { Bild, Dialog, Feld, Knopf, melde } from './bausteine'

/** Aufnahmezeit eines Fotos ändern. Nur undatierte Fotos lassen sich auf Wunsch gemeinsam datieren. */
export function DatumFeld({ foto, fertig, abbrechen }: { foto: Foto; fertig: () => void; abbrechen?: () => void }) {
  const { band, fotos, setzeZeiten } = useBand()
  const u = band.urlaube.find((x) => x.id === foto.urlaubId)
  const start = foto.aufnahme?.slice(0, 16) ?? (u?.von ? `${u.von}T12:00` : '')
  const [zeit, setZeit] = useState(start)
  const [alle, setAlle] = useState(false)
  const andere = foto.aufnahme ? [] : fotos.filter((f) => f.urlaubId === foto.urlaubId && !f.aufnahme)
  const gueltig = /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(zeit) && Number.isFinite(sekunden(zeit + ':00'))
  const speichere = () => {
    setzeZeiten(new Map((alle ? andere : [foto]).map((f) => [f.id, zeit + ':00'])))
    melde(alle ? `Datum für ${andere.length} Fotos gespeichert` : 'Datum gespeichert')
    fertig()
  }
  return (
    <>
      <Feld name="Aufnahmezeit"><input type="datetime-local" value={zeit} onChange={(e) => setZeit(e.target.value.slice(0, 16))} /></Feld>
      {andere.length > 1 && (
        <label className="haken"><input type="checkbox" checked={alle} onChange={(e) => setAlle(e.target.checked)} />Für alle {andere.length} Fotos ohne Datum in „{u?.name}“ übernehmen</label>
      )}
      <div className="reihe"><Knopf art="haupt" disabled={!gueltig || (!!foto.aufnahme && zeit === start)} onClick={speichere}>Datum speichern</Knopf>{abbrechen && <Knopf onClick={abbrechen}>Abbrechen</Knopf>}</div>
    </>
  )
}

export function DatumDialog({ foto, zu }: { foto: Foto; zu: () => void }) {
  return (
    <Dialog titel="Datum ändern" zu={zu}>
      <div className="zoombild" style={{ height: '34vh', background: 'var(--flaeche-ruhig)' }}><Bild id={foto.id} art="vorschauen" /></div>
      <p className="leise klein">{foto.aufnahme ? `Bisher: ${zeitText(foto.aufnahme)}${foto.zeitQuelle === 'hand' ? ' (von Hand gesetzt)' : ''}` : 'Aufnahmezeit unbekannt'}. Das Foto rückt danach an die passende Stelle.</p>
      <DatumFeld foto={foto} fertig={zu} abbrechen={zu} />
    </Dialog>
  )
}
