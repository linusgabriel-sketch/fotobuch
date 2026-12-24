import { useState } from 'react'
import { ortsvorschlaege } from '../logik/fotos'
import { zeitraumText, zeitText } from '../logik/zeit'
import { neueId, type Foto, type Urlaub } from '../modell/typen'
import { useBand } from './BandKontext'
import { Bild, Dialog, Feld, frage, Knopf, melde, Text } from './bausteine'
import { Miniatur } from './Fotos'
import { neuerUrlaub, Zeitraum } from './Regal'

export function Gliedern() {
  const { band, aendere } = useBand()
  const setze = (id: string, p: Partial<Urlaub>) => aendere((b) => ({ urlaube: b.urlaube.map((u) => (u.id === id ? { ...u, ...p } : u)) }))
  const tausche = (i: number, n: number) => aendere((b) => {
    const urlaube = [...b.urlaube]
    ;[urlaube[i], urlaube[i + n]] = [urlaube[i + n], urlaube[i]]
    return { urlaube }
  })
  return (
    <div className="stapel">
      <p className="leise">{band.urlaube.length > 1 ? 'Jeder Urlaub beginnt mit einem großen Auftakt auf einer neuen Doppelseite.' : 'Den Namen des Urlaubs nennt schon das Cover. Erst ab zwei Urlauben bekommt jeder einen großen Auftakt im Buch.'} Tippe ein Foto an, um dort einen neuen Ort zu beginnen. Der Name steht dann im Banner auf der ersten Seite des Ortes. Die Änderung gilt im Buch nach „Neu anordnen“.</p>
      <label className="haken"><input type="checkbox" checked={band.ortUeberall} onChange={(e) => aendere({ ortUeberall: e.target.checked })} />Ort auf jeder Doppelseite zeigen</label>
      {band.urlaube.map((u, i) => (
        <Kapitel key={u.id} u={u} setze={(p) => setze(u.id, p)}
          hoch={i > 0 ? () => tausche(i, -1) : undefined} runter={i < band.urlaube.length - 1 ? () => tausche(i, 1) : undefined} />
      ))}
      <Knopf onClick={() => aendere((b) => ({ urlaube: [...b.urlaube, neuerUrlaub(`Urlaub ${b.urlaube.length + 1}`)] }))}>Weiteren Urlaub hinzufügen</Knopf>
    </div>
  )
}

function Kapitel({ u, setze, hoch, runter }: { u: Urlaub; setze: (p: Partial<Urlaub>) => void; hoch?: () => void; runter?: () => void }) {
  const { band, fotos, gewaehlt, aendere, entferneFotos } = useBand()
  const alle = fotos.filter((f) => f.urlaubId === u.id)
  const eigene = gewaehlt.filter((f) => f.urlaubId === u.id)
  const [offen, setOffen] = useState<Foto | null>(null)
  const vorschlaege = ortsvorschlaege(eigene).filter((v) => !u.abschnitte.some((a) => a.abFotoId === v.fotoId))
  const loesche = async () => {
    const text = alle.length ? `Die ${alle.length} Fotos dieses Urlaubs verschwinden aus dem Band. In deiner Fotomediathek bleiben sie erhalten.` : 'In diesem Urlaub liegen keine Fotos.'
    if (!(await frage({ titel: `„${u.name}“ entfernen?`, text, ja: 'Entfernen', nein: 'Behalten', gefahr: true }))) return
    if (alle.length) await entferneFotos(alle.map((f) => f.id))
    aendere((b) => ({ urlaube: b.urlaube.filter((x) => x.id !== u.id) }))
  }
  const imBuch = band.buch?.find((s) => s.vorlageId === 'auftakt-links' && s.urlaubId === u.id)?.plaetze[0]?.fotoId
  const eroeffnung = band.urlaube.length < 2 ? undefined : u.titelFotoId && eigene.some((f) => f.id === u.titelFotoId) ? u.titelFotoId : imBuch
  return (
    <section className="karte">
      <div className="reihe weit">
        <div><h2>{u.name || 'Ohne Namen'}</h2><p className="leise">{zeitraumText(u.von, u.bis, eigene.flatMap((f) => (f.aufnahme ? [f.aufnahme] : [])))}</p></div>
        <div className="reihe">
          {hoch && <Knopf onClick={hoch}>Nach vorn</Knopf>}{runter && <Knopf onClick={runter}>Nach hinten</Knopf>}
          {band.urlaube.length > 1 && <Knopf art="gefahr" onClick={loesche}>Entfernen</Knopf>}
        </div>
      </div>
      <Feld name="Name des Urlaubs"><Text wert={u.name} aendere={(name) => setze({ name })} /></Feld>
      <Zeitraum u={u} setze={setze} />
      {vorschlaege.length > 0 && (
        <div className="hinweis stapel">
          <b>Hier wechselt der Ort</b>
          <div className="reihe">
            {vorschlaege.map((v) => {
              const f = eigene.find((x) => x.id === v.fotoId)!
              return <button type="button" key={v.fotoId} className="knopf" onClick={() => setOffen(f)}><span style={{ position: 'relative', width: 40, height: 40, overflow: 'hidden' }}><Bild id={f.id} style={{ width: 40, height: 40, objectFit: 'cover' }} /></span>{Math.round(v.km)} km weiter · Ort benennen</button>
            })}
          </div>
        </div>
      )}
      {!eigene.length && <p className="leise">Hier ist noch kein Foto mit Ja ausgewählt.</p>}
      <div className="minis">
        {eigene.map((f) => {
          const a = u.abschnitte.find((x) => x.abFotoId === f.id)
          return [
            a && <div className="trenner" key={a.id}><b style={{ flex: 1 }}>{a.titel}</b><Knopf onClick={() => setOffen(f)}>Ändern</Knopf></div>,
            <Miniatur key={f.id} foto={f} marke={false} an={f.id === eroeffnung} onClick={() => setOffen(f)} />,
          ]
        })}
      </div>
      {eroeffnung && <p className="klein leise">Umrandet: das große Foto im Auftakt.</p>}
      {offen && <OrtDialog foto={offen} u={u} setze={setze} mitAuftakt={band.urlaube.length > 1} eroeffnung={offen.id === eroeffnung} zu={() => setOffen(null)} />}
    </section>
  )
}

function OrtDialog({ foto, u, setze, mitAuftakt, eroeffnung, zu }: { mitAuftakt: boolean; foto: Foto; u: Urlaub; setze: (p: Partial<Urlaub>) => void; eroeffnung: boolean; zu: () => void }) {
  const a = u.abschnitte.find((x) => x.abFotoId === foto.id)
  const [titel, setTitel] = useState(a?.titel ?? '')
  const ohne = u.abschnitte.filter((x) => x.abFotoId !== foto.id)
  return (
    <Dialog titel={foto.aufnahme ? zeitText(foto.aufnahme) : 'Ohne Datum'} zu={zu}>
      <div className="zoombild" style={{ height: '30vh', background: 'var(--flaeche-ruhig)' }}><Bild id={foto.id} art="vorschauen" /></div>
      <Feld name="Ab diesem Foto beginnt der Ort"><input value={titel} onChange={(e) => setTitel(e.target.value)} placeholder="Zum Beispiel Lissabon" autoComplete="off" /></Feld>
      <div className="reihe">
        <Knopf art="haupt" disabled={!titel.trim()} onClick={() => { setze({ abschnitte: [...ohne, { id: a?.id ?? neueId(), titel: titel.trim(), abFotoId: foto.id }] }); zu() }}>Ort speichern</Knopf>
        {a && <Knopf art="gefahr" onClick={() => { setze({ abschnitte: ohne }); zu() }}>Ort entfernen</Knopf>}
      </div>
      <div className="reihe weit">
        {mitAuftakt && <Knopf disabled={eroeffnung} onClick={() => { setze({ titelFotoId: foto.id }); melde('Auftaktfoto gesetzt'); zu() }}>{eroeffnung ? 'Ist das Auftaktfoto' : 'Als Auftaktfoto nehmen'}</Knopf>}
        <Knopf onClick={zu}>Schließen</Knopf>
      </div>
    </Dialog>
  )
}
