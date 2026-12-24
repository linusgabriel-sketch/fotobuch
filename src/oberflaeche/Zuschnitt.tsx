import { useEffect, useState } from 'react'
import { REGELN } from '../konfig/regeln'
import { dpiStufe, effektiveDpi, quellbereich } from '../logik/dpi'
import { MITTE, type Ausschnitt, type Foto } from '../modell/typen'
import type { Rechteck } from '../buch/block'
import type { Seitenbild } from '../buch/seite'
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

export function Zuschnitt({ foto, mm, start, fertig, zu, bild }: { foto: Foto; mm: Rechteck; start: Ausschnitt; fertig: (a: Ausschnitt) => void; bild?: Seitenbild; zu: () => void }) {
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
        {bild && <Darueber bild={bild} r={mm} f={breite / mm.b} />}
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

/** Zeigt, was im Buch auf dem Foto liegt: das Ortsbanner oder den Titel auf dem Cover */
function Darueber({ bild, r, f }: { bild: Seitenbild; r: Rechteck; f: number }) {
  const ab = bild.elemente.findIndex((e) => e.art === 'foto')
  return <>{bild.elemente.slice(ab).map((e, i) => {
    if (e.art === 'flaeche') return <i key={i} className="darueber" style={{ left: (e.r.x - r.x) * f, top: (e.r.y - r.y) * f, width: e.r.b * f, height: e.r.h * f, background: e.farbe }} />
    if (e.art !== 'text' || e.hoch) return null
    const versatz = e.ausrichtung === 'mitte' ? '-50%' : '0'
    // Zeilenhöhe 0: die Grundlinie liegt dann etwa 0,36 em unter der Mitte
    return <span key={i} className="darueber" style={{ left: (e.x - r.x) * f, top: (e.y - r.y - 0.36 * e.mm) * f, transform: `translateX(${versatz})`, lineHeight: 0, whiteSpace: 'nowrap', color: e.farbe, font: `${e.gewicht} ${e.mm * f}px/0 "${bild.familien[e.schrift]}"` }}>{e.text}</span>
  })}</>
}
