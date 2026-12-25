import { useEffect, useRef, useState } from 'react'
import { dreheLinks, dreheRechts, ergebnismasse, fuellfaktor, gedreht, istUnbearbeitet, MAX_WINKEL, rohmasse, UNBEARBEITET, zieheSchnitt, type Griff } from '../logik/bearbeitung'
import { holeBild } from '../daten/db'
import type { Bearbeitung, Foto } from '../modell/typen'
import { useBand } from './BandKontext'
import { bildUrl, Dialog, Knopf, melde } from './bausteine'

const GRIFFE: Griff[] = ['nw', 'n', 'no', 'o', 'so', 's', 'sw', 'w']

/** Das ganze Foto ohne Bearbeitung: bei unbearbeiteten Fotos reicht die Vorschau */
function useGanzesBild(foto: Foto) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    let aktiv = true, eigene: string | null = null
    void (async () => {
      if (!foto.bearbeitung) { const u = await bildUrl('vorschauen', foto.id); if (aktiv) setUrl(u); return }
      const blob = await holeBild('originale', foto.id)
      if (!aktiv || !blob) return
      eigene = URL.createObjectURL(blob)
      setUrl(eigene)
    })()
    return () => { aktiv = false; if (eigene) URL.revokeObjectURL(eigene) }
  }, [foto.id])
  return url
}

/** Drehen, geraderichten und zuschneiden wie in der Fotos-App */
export function Bearbeiten({ foto, zu }: { foto: Foto; zu: () => void }) {
  const { bearbeiteFoto } = useBand()
  const [b, setB] = useState<Bearbeitung>(foto.bearbeitung ?? UNBEARBEITET)
  const [fenster, setFenster] = useState({ b: innerWidth, h: innerHeight })
  useEffect(() => { const f = () => setFenster({ b: innerWidth, h: innerHeight }); addEventListener('resize', f); return () => removeEventListener('resize', f) }, [])
  const url = useGanzesBild(foto)
  const griff = useRef<{ g: Griff; x: number; y: number; id: number } | null>(null)

  const roh = rohmasse(foto)
  const g = gedreht(roh.breite, roh.hoehe, b.drehung)
  const f = Math.min(Math.min(fenster.b - 120, 860) / g.breite, (fenster.h * 0.46) / g.hoehe)
  const B = g.breite * f, H = g.hoehe * f
  const { schnitt } = b
  const ziel = ergebnismasse(roh, b)
  const unveraendert = JSON.stringify(b) === JSON.stringify(foto.bearbeitung ?? UNBEARBEITET)
  const speichere = async () => {
    zu()
    if (unveraendert) return
    if (await bearbeiteFoto(foto.id, istUnbearbeitet(b) ? null : b)) melde(istUnbearbeitet(b) ? 'Original wiederhergestellt' : 'Foto gespeichert')
  }
  return (
    <Dialog titel="Zuschneiden und drehen" gross>
      <div className="bearbeiten" style={{ width: B, height: H }}
        onPointerDown={(e) => {
          const ziel = (e.target as HTMLElement).closest<HTMLElement>('[data-griff]')
          if (!ziel || griff.current) return
          e.currentTarget.setPointerCapture(e.pointerId)
          griff.current = { g: ziel.dataset.griff as Griff, x: e.clientX, y: e.clientY, id: e.pointerId }
        }}
        onPointerMove={(e) => {
          const z = griff.current
          if (z?.id !== e.pointerId) return
          const dx = (e.clientX - z.x) / B, dy = (e.clientY - z.y) / H
          z.x = e.clientX; z.y = e.clientY
          setB((v) => ({ ...v, schnitt: zieheSchnitt(v.schnitt, z.g, dx, dy) }))
        }}
        onPointerUp={() => { griff.current = null }} onPointerCancel={() => { griff.current = null }}>
        <div className="flaeche">
          {url && <img src={url} alt="" draggable={false} style={{ width: roh.breite * f, height: roh.hoehe * f, transform: `translate(-50%, -50%) rotate(${b.drehung + b.winkel}deg) scale(${fuellfaktor(g.breite, g.hoehe, b.winkel)})` }} />}
          <div className="schatten" style={{ left: schnitt.x * B, top: schnitt.y * H, width: schnitt.b * B, height: schnitt.h * H }} />
        </div>
        <div className="schnitt" data-griff="mitte" style={{ left: schnitt.x * B, top: schnitt.y * H, width: schnitt.b * B, height: schnitt.h * H }}>
          {GRIFFE.map((x) => <i key={x} data-griff={x} className={`griff ${x}`} />)}
        </div>
      </div>
      <div className="reihe">
        <Knopf onClick={() => setB(dreheLinks)}>↺ Nach links</Knopf>
        <Knopf onClick={() => setB(dreheRechts)}>↻ Nach rechts</Knopf>
        <span className="leise klein" style={{ marginLeft: 'auto' }}>{ziel.breite} x {ziel.hoehe} Pixel</span>
      </div>
      <label className="reihe" style={{ flexWrap: 'nowrap' }}><span style={{ whiteSpace: 'nowrap' }}>Gerade richten</span>
        <input type="range" min={-MAX_WINKEL} max={MAX_WINKEL} step={0.1} value={b.winkel} onChange={(e) => { const w = Number(e.target.value); setB((v) => ({ ...v, winkel: Math.abs(w) < 0.3 ? 0 : w })) }} />
        <span style={{ width: 56, textAlign: 'right' }}>{b.winkel.toFixed(1).replace('.', ',')}°</span>
      </label>
      <p className="klein leise">Zieh an den Ecken oder Kanten. Das Original bleibt erhalten, du kannst alles später zurücksetzen.</p>
      <div className="reihe">
        <Knopf art="haupt" onClick={speichere}>Übernehmen</Knopf>
        <Knopf disabled={istUnbearbeitet(b)} onClick={() => setB(UNBEARBEITET)}>Zurücksetzen</Knopf>
        <Knopf onClick={zu}>Abbrechen</Knopf>
      </div>
    </Dialog>
  )
}
