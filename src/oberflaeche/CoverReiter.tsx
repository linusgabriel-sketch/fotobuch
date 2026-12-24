import { useMemo, useState } from 'react'
import { gestalteCover, gestalteSeite, rueckentext, type Seitenbild } from '../buch/seite'
import { DRUCK } from '../konfig/formate'
import { MITTE } from '../modell/typen'
import { useBand } from './BandKontext'
import { Dialog, Feld, Knopf, kopiere, SeitenCanvas, Text } from './bausteine'
import { Miniatur } from './Fotos'
import { DpiMarke, Zuschnitt } from './Zuschnitt'

export function CoverReiter() {
  const { band, kontext, gewaehlt, fotoVon, aendere } = useBand()
  const vorne = useMemo(() => gestalteCover(kontext, 'vorne'), [kontext])
  const hinten = useMemo(() => gestalteCover(kontext, 'hinten'), [kontext])
  const schluss = useMemo(() => { const n = band.buch?.length; return n ? gestalteSeite(kontext, band.buch![n - 1], n) : null }, [kontext, band.buch])
  const [wahl, setWahl] = useState(false)
  const [schnitt, setSchnitt] = useState(false)
  const el = vorne.elemente.find((e) => e.art === 'foto')
  const foto = band.cover.foto.fotoId ? fotoVon.get(band.cover.foto.fotoId) : undefined
  const ruecken = rueckentext(band, kontext.design)
  return (
    <div className="stapel mitte" style={{ maxWidth: 980 }}>
      <div className="zweispaltig">
        <Ansicht titel="Vorderseite" bild={vorne} />
        <Ansicht titel="Rückseite" bild={hinten} />
      </div>
      <div className="reihe">
        <Knopf art="haupt" disabled={!gewaehlt.length} onClick={() => setWahl(true)}>Coverfoto wählen</Knopf>
        <Knopf disabled={!foto} onClick={() => setSchnitt(true)}>Ausschnitt</Knopf>
        {el?.art === 'foto' && el.dpi !== null && <DpiMarke dpi={el.dpi} immer />}
      </div>
      <div className="zweispaltig">
        <div className="karte">
          <Feld name="Titel"><Text wert={band.titel} aendere={(titel) => aendere({ titel })} /></Feld>
          <Feld name="Untertitel"><Text wert={band.untertitel} aendere={(untertitel) => aendere({ untertitel })} /></Feld>
          {vorne.hinweise.some((h) => h.art === 'text-zu-lang') && <p className="hinweis rot">Titel und Untertitel sind zu lang für die Vorderseite.</p>}
          <Feld name="Text auf der Rückseite"><Text mehrzeilig={4} wert={band.cover.rueckseite} aendere={(rueckseite) => aendere((b) => ({ cover: { ...b.cover, rueckseite } }))} /></Feld>
          {hinten.hinweise.length > 0 && <p className="hinweis rot">Der Text ist zu lang für die Rückseite.</p>}
        </div>
        <div className="karte">
          <h3>Rückentext</h3>
          <p style={{ fontSize: 'var(--text-gross)' }}>{ruecken}</p>
          <p className="leise klein">Er entsteht für alle Bände nach demselben Muster. Trage ihn bei dm von Hand ein, denn die Breite des Rückens hängt von der Seitenzahl ab.</p>
          <Knopf onClick={() => kopiere(ruecken)}>Rückentext kopieren</Knopf>
          <Feld name="Text auf der letzten Seite im Buch (optional)"><Text mehrzeilig={3} wert={band.schlusstext} aendere={(schlusstext) => aendere({ schlusstext })} /></Feld>
          {schluss && schluss.hinweise.length > 0 && <p className="hinweis rot">Der Text ist zu lang für die letzte Seite.</p>}
        </div>
      </div>
      <p className="leise klein">Das Coverbild ist {kontext.format.buch.breite} x {kontext.format.buch.hoehe} mm plus {DRUCK.zugabeMm} mm Zugabe. Dieses Maß ist noch nicht am dm-Editor geprüft, deshalb liegt aller Inhalt weit in der Mitte.</p>
      {wahl && (
        <Dialog titel="Coverfoto wählen" zu={() => setWahl(false)} gross>
          <div className="minis">{gewaehlt.map((f) => <Miniatur key={f.id} foto={f} marke={false} an={f.id === foto?.id} onClick={() => { aendere((b) => ({ cover: { ...b.cover, foto: { fotoId: f.id, ausschnitt: MITTE } } })); setWahl(false) }} />)}</div>
          <Knopf onClick={() => setWahl(false)}>Schließen</Knopf>
        </Dialog>
      )}
      {schnitt && foto && el?.art === 'foto' && <Zuschnitt foto={foto} mm={el.r} start={el.ausschnitt} zu={() => setSchnitt(false)} fertig={(ausschnitt) => aendere((b) => ({ cover: { ...b.cover, foto: { ...b.cover.foto, ausschnitt } } }))} />}
    </div>
  )
}

function Ansicht({ titel, bild }: { titel: string; bild: Seitenbild }) {
  const b = 300
  return <div className="stapel" style={{ justifyItems: 'center' }}><h3>{titel}</h3><div className="seite" style={{ width: b, height: (b * bild.hoehe) / bild.breite }}><SeitenCanvas bild={bild} breite={b} art="vorschauen" /></div></div>
}
