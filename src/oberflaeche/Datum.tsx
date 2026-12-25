import { useState } from 'react'
import { datumText, sekunden, verschiebeZeit, zeitText } from '../logik/zeit'
import type { Foto } from '../modell/typen'
import { useBand } from './BandKontext'
import { Bild, Dialog, Feld, Knopf, melde } from './bausteine'

/** Aufnahmezeit ändern, auf Wunsch gleich für zusammengehörige Fotos */
export function DatumFeld({ foto, fertig }: { foto: Foto; fertig: () => void }) {
  const { band, fotos, setzeZeiten } = useBand()
  const u = band.urlaube.find((x) => x.id === foto.urlaubId)
  const start = foto.aufnahme?.slice(0, 16) ?? (u?.von ? `${u.von}T12:00` : '')
  const [zeit, setZeit] = useState(start)
  const [alle, setAlle] = useState(false)
  // Ohne Datum: alle undatierten Fotos. Mit Datum: alle vom selben Tag, um denselben Abstand verschoben.
  const andere = fotos.filter((f) => f.urlaubId === foto.urlaubId && (foto.aufnahme ? f.aufnahme?.slice(0, 10) === foto.aufnahme.slice(0, 10) : !f.aufnahme))
  const gueltig = /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(zeit) && Number.isFinite(sekunden(zeit + ':00'))
  const speichere = () => {
    const neu = zeit + ':00'
    const abstand = foto.aufnahme ? sekunden(neu) - sekunden(foto.aufnahme.slice(0, 16) + ':00') : 0
    setzeZeiten(new Map((alle ? andere : [foto]).map((f) => [f.id, f.aufnahme ? verschiebeZeit(f.aufnahme, abstand) : neu])))
    melde(alle ? `Datum für ${andere.length} Fotos gespeichert` : 'Datum gespeichert')
    fertig()
  }
  return (
    <>
      <Feld name="Aufnahmezeit"><input type="datetime-local" value={zeit} onChange={(e) => setZeit(e.target.value.slice(0, 16))} /></Feld>
      {andere.length > 1 && (
        <label className="haken"><input type="checkbox" checked={alle} onChange={(e) => setAlle(e.target.checked)} />
          {foto.aufnahme ? `Alle ${andere.length} Fotos vom ${datumText(foto.aufnahme)} in „${u?.name}“ um denselben Abstand verschieben` : `Für alle ${andere.length} Fotos ohne Datum in „${u?.name}“ übernehmen`}</label>
      )}
      <div className="reihe"><Knopf art="haupt" disabled={!gueltig || (!!foto.aufnahme && zeit === start)} onClick={speichere}>Datum speichern</Knopf></div>
    </>
  )
}

export function DatumDialog({ foto, zu }: { foto: Foto; zu: () => void }) {
  return (
    <Dialog titel="Datum ändern" zu={zu}>
      <div className="zoombild" style={{ height: '34vh', background: 'var(--flaeche-ruhig)' }}><Bild id={foto.id} art="vorschauen" /></div>
      <p className="leise klein">{foto.aufnahme ? `Bisher: ${zeitText(foto.aufnahme)}${foto.zeitQuelle === 'hand' ? ' (von Hand gesetzt)' : ''}` : 'Aufnahmezeit unbekannt'}. Das Foto rückt danach an die passende Stelle.</p>
      <DatumFeld foto={foto} fertig={zu} />
      <Knopf onClick={zu}>Abbrechen</Knopf>
    </Dialog>
  )
}
