import { useState } from 'react'
import { ortsvorschlaege } from '../logik/fotos'
import { ortJeFoto } from '../logik/reihenfolge'
import { zeitraumText, zeitText } from '../logik/zeit'
import { neueId, type Abschnitt, type Foto, type Urlaub } from '../modell/typen'
import { useBand } from './BandKontext'
import { Bild, Dialog, Feld, frage, Knopf, melde, Text } from './bausteine'
import { Miniatur } from './Fotos'
import { neuerUrlaub, Zeitraum } from './Regal'
import { Bearbeiten } from './Bearbeiten'
import { DatumDialog } from './Datum'
import { useZiehen } from './ziehen'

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
      <p className="leise">{band.urlaube.length > 1 ? 'Jeder Urlaub beginnt mit einem großen Auftakt auf einer neuen Doppelseite.' : 'Den Namen des Urlaubs nennt schon das Cover. Erst ab zwei Urlauben bekommt jeder einen großen Auftakt im Buch.'} Halte ein Foto kurz gedrückt und zieh es an eine andere Stelle, wenn die Reihenfolge nicht stimmt. Tippe es an, um dort einen neuen Ort zu beginnen. Der Name steht dann im Banner auf der ersten Seite des Ortes. Änderungen gelten im Buch nach „Neu anordnen“.</p>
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
  const { band, fotos, gewaehlt, aendere, entferneFotos, verschiebeFoto, ordneNachDatum } = useBand()
  const { kasten, klasse, schwebend } = useZiehen(verschiebeFoto)
  const alle = fotos.filter((f) => f.urlaubId === u.id)
  const eigene = gewaehlt.filter((f) => f.urlaubId === u.id)
  const [offenId, setOffen] = useState<string | null>(null)
  const offen = eigene.find((f) => f.id === offenId)
  const orte = ortJeFoto(u, alle)
  const vonHand = alle.filter((f) => f.rang != null).length
  const vorschlaege = ortsvorschlaege(eigene).filter((v) => !orte.has(v.fotoId))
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
              return <button type="button" key={v.fotoId} className="knopf" onClick={() => setOffen(f.id)}><span style={{ position: 'relative', width: 40, height: 40, overflow: 'hidden' }}><Bild id={f.id} style={{ width: 40, height: 40, objectFit: 'cover' }} /></span>{Math.round(v.km)} km weiter · Ort benennen</button>
            })}
          </div>
        </div>
      )}
      {!eigene.length && <p className="leise">Hier ist noch kein Foto mit Ja ausgewählt.</p>}
      {vonHand > 0 && (
        <div className="reihe weit"><span className="leise klein">{vonHand === 1 ? '1 Foto liegt' : `${vonHand} Fotos liegen`} von Hand an ihrem Platz.</span>
          <Knopf onClick={async () => { if (await frage({ titel: 'Wieder nach Datum ordnen?', text: 'Die Fotos, die du in diesem Urlaub verschoben hast, wandern zurück an die Stelle ihrer Aufnahmezeit.', ja: 'Nach Datum ordnen', nein: 'So lassen' })) ordneNachDatum(u.id) }}>Nach Datum ordnen</Knopf></div>
      )}
      <div className="minis ziehbar" ref={kasten}>
        {eigene.map((f) => {
          const a = orte.get(f.id)
          return [
            a && <div className="trenner" key={a.id} data-vor={f.id}><b style={{ flex: 1 }}>{a.titel}</b><Knopf onClick={() => setOffen(f.id)}>Ändern</Knopf></div>,
            <Miniatur key={f.id} foto={f} marke={false} klasse={klasse(f.id)} an={f.id === eroeffnung} onClick={() => setOffen(f.id)} />,
          ]
        })}
      </div>
      {schwebend}
      {eroeffnung && <p className="klein leise">Umrandet: das große Foto im Auftakt.</p>}
      {offen && <OrtDialog key={offen.id} foto={offen} a={orte.get(offen.id)} u={u} setze={setze} mitAuftakt={band.urlaube.length > 1} eroeffnung={offen.id === eroeffnung} zu={() => setOffen(null)} />}
    </section>
  )
}

function OrtDialog({ foto, a, u, setze, mitAuftakt, eroeffnung, zu }: { mitAuftakt: boolean; foto: Foto; a: Abschnitt | undefined; u: Urlaub; setze: (p: Partial<Urlaub>) => void; eroeffnung: boolean; zu: () => void }) {
  const [titel, setTitel] = useState(a?.titel ?? '')
  const [dialog, setDialog] = useState<'datum' | 'bearbeiten' | null>(null)
  const ohne = u.abschnitte.filter((x) => x.id !== a?.id && x.abFotoId !== foto.id)
  if (dialog === 'datum') return <DatumDialog foto={foto} zu={zu} />
  if (dialog === 'bearbeiten') return <Bearbeiten foto={foto} zu={zu} />
  return (
    <Dialog titel={foto.aufnahme ? zeitText(foto.aufnahme) : 'Ohne Datum'} zu={zu}>
      <div className="zoombild" style={{ height: '30vh', background: 'var(--flaeche-ruhig)' }}><Bild id={foto.id} art="vorschauen" /></div>
      <Feld name="Ab diesem Foto beginnt der Ort"><input value={titel} onChange={(e) => setTitel(e.target.value)} placeholder="Zum Beispiel Lissabon" autoComplete="off" /></Feld>
      <div className="reihe">
        <Knopf art="haupt" disabled={!titel.trim()} onClick={() => { setze({ abschnitte: [...ohne, { id: a?.id ?? neueId(), titel: titel.trim(), abFotoId: a?.abFotoId ?? foto.id }] }); zu() }}>Ort speichern</Knopf>
        {a && <Knopf art="gefahr" onClick={() => { setze({ abschnitte: ohne }); zu() }}>Ort entfernen</Knopf>}
      </div>
      <div className="reihe">
        <Knopf onClick={() => setDialog('datum')}>Datum ändern</Knopf>
        <Knopf onClick={() => setDialog('bearbeiten')}>Zuschneiden und drehen</Knopf>
      </div>
      <div className="reihe weit">
        {mitAuftakt && <Knopf disabled={eroeffnung} onClick={() => { setze({ titelFotoId: foto.id }); melde('Auftaktfoto gesetzt'); zu() }}>{eroeffnung ? 'Ist das Auftaktfoto' : 'Als Auftaktfoto nehmen'}</Knopf>}
        <Knopf onClick={zu}>Schließen</Knopf>
      </div>
    </Dialog>
  )
}
