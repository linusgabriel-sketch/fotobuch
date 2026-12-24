import { useEffect, useMemo, useState } from 'react'
import { gestalteCover, routeVorschlag, rueckenVon } from '../buch/seite'
import { rueckenbreite } from '../konfig/formate'
import { abdunkeln } from '../logik/farbe'
import { MITTE } from '../modell/typen'
import { useBand } from './BandKontext'
import { Dialog, Feld, Knopf, SeitenCanvas, Text, useGroesse } from './bausteine'
import { farbenAusFoto } from './farben'
import { Miniatur } from './Fotos'
import { DpiMarke, Zuschnitt } from './Zuschnitt'

const mm = (n: number) => n.toFixed(1).replace('.', ',')

export function CoverReiter() {
  const { band, kontext, format, gewaehlt, fotoVon, aendere } = useBand()
  const cover = useMemo(() => gestalteCover(kontext), [kontext])
  const [wahl, setWahl] = useState(false)
  const [schnitt, setSchnitt] = useState(false)
  const [farben, setFarben] = useState<string[]>([])
  const [ref, g] = useGroesse<HTMLDivElement>()
  const el = cover.elemente.find((e) => e.art === 'foto')
  const fotoId = band.cover.foto.fotoId
  const foto = fotoId ? fotoVon.get(fotoId) : undefined
  useEffect(() => { let aktiv = true; setFarben([]); if (fotoId) void farbenAusFoto(fotoId).then((f) => aktiv && setFarben(f)); return () => { aktiv = false } }, [fotoId])
  const seiten = band.buch?.length ?? format.seiten.min
  const ruecken = rueckenVon(band, format), berechnet = rueckenbreite(seiten, format)
  const setzeRuecken = (s: string) => {
    const n = Number(s.replace(',', '.'))
    if (!s.trim() || n === berechnet) aendere((b) => ({ cover: { ...b.cover, ruecken: null } }))
    else if (n >= 3 && n <= 40) aendere((b) => ({ cover: { ...b.cover, ruecken: { mm: n, seiten } } }))
  }
  const breite = Math.min(g.b, 900)
  const hat = (feld: string) => cover.hinweise.some((h) => 'feld' in h && h.feld === feld)
  return (
    <div className="stapel mitte" style={{ maxWidth: 980 }} ref={ref}>
      {breite > 0 && <div className="seite" style={{ width: breite, height: (breite * cover.hoehe) / cover.breite, margin: '0 auto' }}><SeitenCanvas bild={cover} breite={breite} art="vorschauen" /></div>}
      <div className="reihe">
        <Knopf art="haupt" disabled={!gewaehlt.length} onClick={() => setWahl(true)}>Titelfoto wählen</Knopf>
        <Knopf disabled={!foto} onClick={() => setSchnitt(true)}>Ausschnitt</Knopf>
        {el?.art === 'foto' && el.dpi !== null && <DpiMarke dpi={el.dpi} immer />}
      </div>
      <div className="zweispaltig">
        <div className="karte">
          <h3>Bandfarbe</h3>
          <div className="reihe" role="group" aria-label="Bandfarbe">
            {farben.map((f) => <button type="button" key={f} className={`farbe ${f === band.farbe ? 'an' : ''}`} style={{ background: f }} aria-label={`Farbe ${f}`} aria-pressed={f === band.farbe} onClick={() => aendere({ farbe: f, farbeVonHand: true })} />)}
            <label className="knopf">Eigene Farbe<input type="color" value={band.farbe} onChange={(e) => aendere({ farbe: abdunkeln(e.target.value), farbeVonHand: true })} /></label>
          </div>
          <p className="leise klein">Die Vorschläge richten sich nach dem Titelfoto. Zu helle Farben dunkelt die App ab, damit die weiße Schrift lesbar bleibt.</p>
        </div>
        <div className="karte">
          <Feld name="Titel"><Text wert={band.titel} aendere={(titel) => aendere({ titel })} /></Feld>
          {hat('titel') && <p className="hinweis rot">Der Titel ist zu lang für das Cover.</p>}
          <Feld name="Route auf der Rückseite"><Text mehrzeilig={3} wert={band.cover.route} placeholder={routeVorschlag(band) || 'Von Lissabon\nbis an die Algarve'} aendere={(route) => aendere((b) => ({ cover: { ...b.cover, route } }))} /></Feld>
          {hat('route') && <p className="hinweis rot">Die Route ist zu lang für die Rückseite.</p>}
          <Feld name={`Breite des Buchrückens in mm (berechnet: ${mm(berechnet)} bei ${seiten} Seiten)`}><Text key={seiten} wert={mm(ruecken)} aendere={setzeRuecken} /></Feld>
        </div>
      </div>
      <p className="leise klein">Unten auf die Rückseite druckt dm sein Logo und einen Barcode. Der Streifen bleibt deshalb frei.{!format.cover.geprueft && ` Das Covermaß für ${format.name} ist noch nicht am dm-Editor geprüft.`}</p>
      {wahl && (
        <Dialog titel="Titelfoto wählen" zu={() => setWahl(false)} gross>
          <div className="minis">{gewaehlt.map((f) => <Miniatur key={f.id} foto={f} marke={false} an={f.id === foto?.id} onClick={() => { aendere((b) => ({ cover: { ...b.cover, foto: { fotoId: f.id, ausschnitt: MITTE } } })); setWahl(false) }} />)}</div>
          <Knopf onClick={() => setWahl(false)}>Schließen</Knopf>
        </Dialog>
      )}
      {schnitt && foto && el?.art === 'foto' && <Zuschnitt foto={foto} mm={el.r} bild={cover} start={el.ausschnitt} zu={() => setSchnitt(false)} fertig={(ausschnitt) => aendere((b) => ({ cover: { ...b.cover, foto: { ...b.cover.foto, ausschnitt } } }))} />}
    </div>
  )
}
