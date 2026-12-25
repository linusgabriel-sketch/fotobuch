import { useState } from 'react'
import type { Importbericht } from '../arbeit/typen'
import { zeitText } from '../logik/zeit'
import type { Foto, Urlaub } from '../modell/typen'
import { useBand } from './BandKontext'
import { arbeite, Bild, Dialog, frage, Knopf, melde, sage } from './bausteine'
import { vomHomeBildschirm } from './App'
import { Bearbeiten } from './Bearbeiten'
import { DatumFeld } from './Datum'

const MARKE = { ja: 'Ja', nein: 'Nein', vielleicht: 'Vielleicht', offen: '' }

export function Miniatur({ foto, an, onClick, marke = true, klasse = '' }: { foto: Foto; an?: boolean; onClick?: () => void; marke?: boolean; klasse?: string }) {
  return (
    <button type="button" className={`mini ${an ? 'an' : ''} ${foto.aufnahme ? '' : 'ohne'} ${klasse}`} data-foto={foto.id} onClick={onClick} aria-label={`Foto ${foto.name}`}>
      <Bild id={foto.id} />
      {!foto.aufnahme ? <span className="marke warn">Ohne Datum</span>
        : marke && foto.entscheidung !== 'offen' && <span className={`marke ${foto.entscheidung}`}>{MARKE[foto.entscheidung]}</span>}
    </button>
  )
}

export function Fotos({ weiter }: { weiter: () => void }) {
  const { band, fotos } = useBand()
  const [offen, setOffen] = useState<string | null>(null)
  const ohne = fotos.filter((f) => !f.aufnahme)
  const foto = fotos.find((f) => f.id === offen)
  return (
    <div className="stapel">
      {!vomHomeBildschirm() && <p className="hinweis warn">Du bist gerade in Safari. Lade Fotos besser erst, wenn du die App vom Home-Bildschirm geöffnet hast: Dort liegen sie sicherer, und beide Speicher sind getrennt.</p>}
      {ohne.length > 0 && (
        <div className="hinweis warn stapel">
          <b>{ohne.length === 1 ? '1 Foto hat' : `${ohne.length} Fotos haben`} kein Aufnahmedatum.</b>
          <span>Tippe ein Foto an und setze das Datum. Bis dahin steht es am Ende seines Urlaubs.</span>
          <div className="minis">{ohne.map((f) => <Miniatur key={f.id} foto={f} onClick={() => setOffen(f.id)} />)}</div>
        </div>
      )}
      {band.urlaube.map((u) => <UrlaubFotos key={u.id} u={u} oeffne={setOffen} />)}
      {fotos.length > 0 && <div><Knopf art="haupt" onClick={weiter}>Weiter zum Auswählen</Knopf></div>}
      {foto && <FotoDialog key={foto.id} foto={foto} zu={() => setOffen(null)} />}
    </div>
  )
}

function UrlaubFotos({ u, oeffne }: { u: Urlaub; oeffne: (id: string) => void }) {
  const { band, fotos, ladeFotos } = useBand()
  const eigene = fotos.filter((f) => f.urlaubId === u.id)
  const importiere = async (dateien: File[]) => {
    const r = await arbeite<Importbericht>(`Fotos für „${u.name}“ werden geladen`, { art: 'import', bandId: band.id, urlaubId: u.id, dateien })
    await ladeFotos()
    if (!r) return
    const zeilen = [`${r.neu} ${r.neu === 1 ? 'Foto' : 'Fotos'} geladen.`]
    if (r.doppelt) zeilen.push(`${r.doppelt} ${r.doppelt === 1 ? 'war' : 'waren'} schon da und ${r.doppelt === 1 ? 'wurde' : 'wurden'} übersprungen.`)
    if (r.ohneDatum) zeilen.push(`${r.ohneDatum} ohne Aufnahmedatum. Bitte setze es von Hand.`)
    if (r.fehler.length) zeilen.push(`${r.fehler.length} nicht lesbar: ${r.fehler.slice(0, 8).map((f) => f.name).join(', ')}${r.fehler.length > 8 ? ' …' : ''}`)
    if (r.speicherVoll) zeilen.push('Danach war der Speicher voll. Die geladenen Fotos sind sicher gespeichert, der Rest fehlt.')
    if (zeilen.length === 1) melde(zeilen[0])
    else void sage(r.speicherVoll ? 'Speicher voll' : 'Fotos geladen', zeilen.join('\n'))
  }
  return (
    <section className="karte">
      <div className="reihe weit">
        <div><h2>{u.name}</h2><p className="leise">{eigene.length === 1 ? '1 Foto' : `${eigene.length} Fotos`}</p></div>
        <label className="knopf haupt">Fotos laden
          <input type="file" accept="image/*" multiple hidden onChange={(e) => {
            const d = [...(e.target.files ?? [])]
            e.target.value = ''
            if (d.length) void importiere(d)
          }} />
        </label>
      </div>
      <div className="minis">{eigene.map((f) => <Miniatur key={f.id} foto={f} onClick={() => oeffne(f.id)} />)}</div>
    </section>
  )
}

function FotoDialog({ foto, zu }: { foto: Foto; zu: () => void }) {
  const { entferneFotos } = useBand()
  const [bearbeiten, setBearbeiten] = useState(false)
  if (bearbeiten) return <Bearbeiten foto={foto} zu={() => setBearbeiten(false)} />
  return (
    <Dialog titel={foto.name} zu={zu}>
      <div className="zoombild" style={{ height: '38vh', background: 'var(--flaeche-ruhig)' }}><Bild id={foto.id} art="vorschauen" /></div>
      <p className="leise klein">{foto.breite} x {foto.hoehe} Pixel{foto.lat !== null ? ' · mit Ortsangabe' : ''} · {foto.aufnahme ? `${zeitText(foto.aufnahme)}${foto.zeitQuelle === 'hand' ? ' (von Hand gesetzt)' : ''}` : 'Aufnahmezeit unbekannt'}</p>
      <DatumFeld foto={foto} fertig={zu} />
      <div className="reihe">
        <Knopf onClick={() => setBearbeiten(true)}>Zuschneiden und drehen</Knopf>
        <Knopf onClick={zu}>Schließen</Knopf>
        <Knopf art="gefahr" onClick={async () => {
          if (await frage({ titel: 'Foto entfernen?', text: 'Das Foto verschwindet aus diesem Band. In deiner Fotomediathek bleibt es erhalten.', ja: 'Entfernen', nein: 'Behalten', gefahr: true })) { zu(); await entferneFotos([foto.id]) }
        }}>Entfernen</Knopf>
      </div>
    </Dialog>
  )
}
