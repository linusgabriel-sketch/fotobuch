import { useEffect, useState } from 'react'
import { REGELN } from '../konfig/regeln'
import { dpiStufe, effektiveDpi, quellbereich } from '../logik/dpi'
import { MITTE, type Ausschnitt, type Foto } from '../modell/typen'
import { Bild, Dialog, Knopf, useGesten } from './bausteine'

/** Hält die Bildmitte dort, wo der Ausschnitt noch ganz im Foto liegt */
function klemme(a: Ausschnitt, f: Foto, format: number): Ausschnitt {
  const zoom = Math.min(REGELN.maxZoom, Math.max(1, a.zoom))
  const q = quellbereich(f.breite, f.hoehe, format, { ...a, zoom })
  return { zoom, x: (q.sx + q.sb / 2) / f.breite, y: (q.sy + q.sh / 2) / f.hoehe }
}

export function DpiMarke({ dpi, immer }: { dpi: number; immer?: boolean }) {
  const s = dpiStufe(dpi)
  return s === 'gut' && !immer ? null : <span className={`dpi ${s}`}>{Math.round(dpi)} dpi</span>
}

export function Zuschnitt({ foto, mm, start, fertig, zu }: { foto: Foto; mm: { b: number; h: number }; start: Ausschnitt; fertig: (a: Ausschnitt) => void; zu: () => void }) {
  const format = mm.b / mm.h
  const [a, setA] = useState(() => klemme(start, foto, format))
  const [fenster, setFenster] = useState({ b: innerWidth, h: innerHeight })
  useEffect(() => { const f = () => setFenster({ b: innerWidth, h: innerHeight }); addEventListener('resize', f); return () => removeEventListener('resize', f) }, [])
  const breite = Math.min(fenster.b - 100, 860, fenster.h * 0.52 * format)
  const q = quellbereich(foto.breite, foto.hoehe, format, a)
  const f = breite / q.sb
  const gesten = useGesten(({ dx, dy, faktor }) => setA((v) => {
    const massstab = breite / quellbereich(foto.breite, foto.hoehe, format, v).sb
    return klemme({ zoom: v.zoom * faktor, x: v.x - dx / massstab / foto.breite, y: v.y - dy / massstab / foto.hoehe }, foto, format)
  }))
  const dpi = effektiveDpi(foto.breite, foto.hoehe, mm, a)
  return (
    <Dialog titel="Ausschnitt" zu={zu} gross>
      <div className="zuschnitt" style={{ width: breite, height: breite / format }} {...gesten}>
        <Bild id={foto.id} art="vorschauen" style={{ width: foto.breite * f, height: foto.hoehe * f, left: -q.sx * f, top: -q.sy * f }} />
      </div>
      <label className="reihe" style={{ flexWrap: 'nowrap' }}><span>Zoom</span>
        <input type="range" min={1} max={REGELN.maxZoom} step={0.01} value={a.zoom} onChange={(e) => setA(klemme({ ...a, zoom: Number(e.target.value) }, foto, format))} />
        <DpiMarke dpi={dpi} immer />
      </label>
      <p className="klein leise">{dpiStufe(dpi) === 'gut' ? 'Schieben mit einem Finger, zoomen mit zwei.' : dpiStufe(dpi) === 'gelb' ? 'Die Auflösung ist etwas knapp. Weniger Zoom hilft.' : 'So wird das Foto im Druck unscharf. Nimm weniger Zoom oder eine kleinere Vorlage.'}</p>
      <div className="reihe">
        <Knopf art="haupt" onClick={() => { fertig(a); zu() }}>Übernehmen</Knopf>
        <Knopf onClick={() => setA(klemme(MITTE, foto, format))}>Zurücksetzen</Knopf>
        <Knopf onClick={zu}>Abbrechen</Knopf>
      </div>
    </Dialog>
  )
}
