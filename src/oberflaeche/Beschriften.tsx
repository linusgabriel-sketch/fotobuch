import { useMemo } from 'react'
import { gestalteSeite } from '../buch/seite'
import { wechsleVorlage } from '../logik/bearbeiten'
import { zeitText } from '../logik/zeit'
import { useBand } from './BandKontext'
import { Bild, Feld, Knopf, SeitenCanvas, Text } from './bausteine'

/** Eigener Durchgang: Foto für Foto in Buchreihenfolge, Beschriftung freiwillig */
export function Beschriften({ zumBuch }: { zumBuch: (seiteId: string, fotoId: string) => void }) {
  const { band, fotoVon, kontext, aendere, aendereFotos, bearbeite, format } = useBand()
  const buch = band.buch ?? []
  const folge = buch.flatMap((s, i) => (s.art === 'inhalt' ? s.plaetze.flatMap((p) => (p.fotoId && fotoVon.has(p.fotoId) ? [{ fotoId: p.fotoId, seite: s, nummer: i + 1 }] : [])) : []))
  const i = Math.max(0, folge.findIndex((x) => x.fotoId === band.beschriftenFotoId))
  const hier = folge[i]
  const bild = useMemo(() => (hier ? gestalteSeite(kontext, hier.seite, hier.nummer) : null), [kontext, hier?.fotoId, hier?.seite, hier?.nummer])
  if (!hier || !bild) return <p className="leise">Ordne zuerst deine Fotos im Buch an. Danach kannst du sie hier der Reihe nach beschriften.</p>
  const foto = fotoVon.get(hier.fotoId)!
  const geh = (n: number) => { if (folge[n]) aendere({ beschriftenFotoId: folge[n].fotoId }, true) }
  const hinweis = bild.hinweise.find((h) => 'feld' in h && (h.feld === 'beschriftung' || h.feld === 'gross') && h.fotoId === foto.id)
  const fertig = folge.filter((x) => fotoVon.get(x.fotoId)!.beschriftung.trim()).length
  const b = 250
  return (
    <div className="mitte stapel" style={{ maxWidth: 980 }}>
      <div className="reihe weit"><h2>Foto {i + 1} von {folge.length}</h2><span className="leise">{fertig} beschriftet</span></div>
      <div className="zweispaltig">
        <div className="stapel" key={foto.id}>
          <div className="zoombild" style={{ height: '32vh', background: 'var(--flaeche-ruhig)' }}><Bild id={foto.id} art="vorschauen" /></div>
          <p className="leise klein">Seite {hier.nummer}{foto.aufnahme ? ` · ${zeitText(foto.aufnahme)}` : ''}</p>
          <Feld name="Beschriftung (optional)"><Text mehrzeilig={3} wert={foto.beschriftung} aendere={(beschriftung) => aendereFotos([foto.id], { beschriftung })} /></Feld>
          {hinweis?.art === 'text-zu-lang' && hinweis.feld === 'gross' && <p className="hinweis rot">Als großer Text sind höchstens 60 Zeichen möglich. Kürze ihn, oder nimm im Buch die Vorlage „Text unten“.</p>}
          {hinweis?.art === 'text-zu-lang' && hinweis.feld !== 'gross' && <p className="hinweis rot">Der Text ist zu lang. Unter dem Foto ist Platz für höchstens drei Zeilen.</p>}
          {hinweis?.art === 'ohne-platz' && (
            <div className="hinweis warn stapel"><span>Text steht nur unter einem Foto, das eine eigene Seite hat. Die anderen Fotos dieser Seite rücken dann weiter.</span>
              <Knopf onClick={() => bearbeite(wechsleVorlage({ design: kontext.design, format }, buch, hier.seite.id, 'unten', foto.id))}>Eigene Seite mit Text</Knopf></div>
          )}
          <div className="reihe">
            <Knopf disabled={i === 0} onClick={() => geh(i - 1)}>Zurück</Knopf>
            <Knopf art="haupt" disabled={i >= folge.length - 1} onClick={() => geh(i + 1)}>{foto.beschriftung.trim() ? 'Weiter' : 'Überspringen'}</Knopf>
            <Knopf art="blank" onClick={() => zumBuch(hier.seite.id, foto.id)}>Im Buch zeigen</Knopf>
          </div>
        </div>
        <div className="seite" style={{ width: b, height: (b * bild.hoehe) / bild.breite, margin: '0 auto' }}><SeitenCanvas bild={bild} breite={b} art="vorschauen" /></div>
      </div>
    </div>
  )
}
