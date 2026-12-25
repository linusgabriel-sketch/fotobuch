import { useEffect, useMemo, useRef, useState } from 'react'
import { REGELN } from '../konfig/regeln'
import { gruppen } from '../logik/fotos'
import { zeitText } from '../logik/zeit'
import type { Entscheidung, Foto } from '../modell/typen'
import { useBand } from './BandKontext'
import { Bild, bildUrl, Knopf, useGesten } from './bausteine'
import { Miniatur } from './Fotos'
import { Bearbeiten } from './Bearbeiten'
import { DatumDialog } from './Datum'

const FILTER: ['alle' | Entscheidung, string][] = [['alle', 'Alle'], ['offen', 'Offen'], ['ja', 'Ja'], ['vielleicht', 'Vielleicht'], ['nein', 'Nein']]
const SCHWELLE = 90

export function Auswaehlen({ zuFotos }: { zuFotos: () => void }) {
  const { band, fotos, aendere, aendereFotos } = useBand()
  const { filter, fotoId } = band.auswahl
  const urlaubId = band.urlaube.some((u) => u.id === band.auswahl.urlaubId) ? band.auswahl.urlaubId : null
  const imUrlaub = useMemo(() => fotos.filter((f) => !urlaubId || f.urlaubId === urlaubId), [fotos, urlaubId])
  const liste = useMemo(() => imUrlaub.filter((f) => filter === 'alle' || f.entscheidung === filter), [imUrlaub, filter])
  const i = Math.max(0, liste.findIndex((f) => f.id === fotoId))
  const foto = liste[i] as Foto | undefined
  const verlauf = useRef<{ id: string; vorher: Entscheidung }[]>([])
  const [zug, setZug] = useState(0)
  const start = useRef<{ x: number; id: number } | null>(null)
  const [vergleich, setVergleich] = useState(false)
  const [dialog, setDialog] = useState<'datum' | 'bearbeiten' | null>(null)
  const gruppe = useMemo(() => (foto ? gruppen(imUrlaub).find((g) => g.some((f) => f.id === foto.id)) ?? [] : []), [imUrlaub, foto])

  const merke = (p: Partial<typeof band.auswahl>) => aendere((b) => ({ auswahl: { ...b.auswahl, ...p } }), true)
  const geh = (n: number) => { const f = liste[i + n]; if (f) merke({ fotoId: f.id }) }
  const urteile = (f: Foto, e: Entscheidung) => { verlauf.current.push({ id: f.id, vorher: f.entscheidung }); aendereFotos([f.id], { entscheidung: e }) }
  const entscheide = (e: Entscheidung) => {
    if (!foto) return
    const naechstes = liste[i + 1] ?? (filter === 'alle' || filter === e ? foto : liste[i - 1])
    urteile(foto, e)
    merke({ fotoId: naechstes?.id ?? null })
  }
  const zurueck = () => {
    const v = verlauf.current.pop()
    if (!v) return
    aendereFotos([v.id], { entscheidung: v.vorher })
    merke({ fotoId: v.id, ...(filter !== 'alle' && filter !== v.vorher ? { filter: 'alle' as const } : {}) })
  }
  useEffect(() => { for (const n of [1, 2, -1]) if (liste[i + n]) void bildUrl('vorschauen', liste[i + n].id) }, [i, liste])

  const entschieden = imUrlaub.filter((f) => f.entscheidung !== 'offen').length
  const loslassen = () => {
    if (!start.current) return
    start.current = null
    if (zug > SCHWELLE) entscheide('ja')
    else if (zug < -SCHWELLE) entscheide('nein')
    setZug(0)
  }
  if (!fotos.length) return <div className="buehne"><div className="leer"><p>Hier gibt es noch keine Fotos.</p><Knopf onClick={zuFotos}>Fotos laden</Knopf></div></div>
  return (
    <>
      <div className="leiste" style={{ flexWrap: 'wrap' }}>
        {band.urlaube.length > 1 && (
          <select className="knopf" aria-label="Urlaub" value={urlaubId ?? ''} onChange={(e) => merke({ urlaubId: e.target.value || null, fotoId: null })}>
            <option value="">Alle Urlaube</option>{band.urlaube.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
        )}
        {FILTER.map(([k, n]) => <Knopf key={k} art={filter === k ? 'an' : ''} onClick={() => merke({ filter: k })}>{n} {k === 'alle' ? imUrlaub.length : imUrlaub.filter((f) => f.entscheidung === k).length}</Knopf>)}
        <span style={{ marginLeft: 'auto' }} className="leise">{entschieden} von {imUrlaub.length}</span>
      </div>
      <div className="buehne"
        onPointerDown={(e) => { if (!foto || (e.target as HTMLElement).closest('button')) return; e.currentTarget.setPointerCapture(e.pointerId); start.current = { x: e.clientX, id: e.pointerId } }}
        onPointerMove={(e) => { if (start.current?.id === e.pointerId) setZug(e.clientX - start.current.x) }}
        onPointerUp={loslassen} onPointerCancel={() => { start.current = null; setZug(0) }}>
        {foto ? (
          <>
            <Bild id={foto.id} art="vorschauen" style={{ transform: `translateX(${zug}px) rotate(${zug / 60}deg)` }} />
            {zug > 30 && <span className="urteil" style={{ left: 'var(--a4)', background: 'var(--gut)', opacity: Math.min(1, zug / SCHWELLE) }}>Ja</span>}
            {zug < -30 && <span className="urteil" style={{ right: 'var(--a4)', background: 'var(--fehler)', opacity: Math.min(1, -zug / SCHWELLE) }}>Nein</span>}
            {foto.entscheidung !== 'offen' && Math.abs(zug) <= 30 && <span className="urteil" style={{ right: 'var(--a4)', background: foto.entscheidung === 'ja' ? 'var(--gut)' : foto.entscheidung === 'nein' ? 'var(--fehler)' : 'var(--warn)' }}>{FILTER.find(([k]) => k === foto.entscheidung)![1]}</span>}
          </>
        ) : <div className="leer"><p>{filter === 'offen' ? 'Alles entschieden.' : 'In diesem Filter liegt kein Foto.'}</p><Knopf onClick={() => merke({ filter: 'alle' })}>Alle zeigen</Knopf></div>}
      </div>
      {foto && (
        <div className="leiste fotozeile">
          <span className="info">{i + 1} / {liste.length} · {foto.aufnahme ? zeitText(foto.aufnahme) : 'Ohne Datum'}</span>
          <Knopf onClick={() => { merke({ fotoId: foto.id }); setDialog('datum') }}>Datum ändern</Knopf>
          <Knopf onClick={() => { merke({ fotoId: foto.id }); setDialog('bearbeiten') }}>Zuschneiden und drehen</Knopf>
        </div>
      )}
      {foto && gruppe.length > 1 && (
        <div className="leiste gruppe" aria-label="Kurz nacheinander aufgenommen">
          {gruppe.map((f) => <Miniatur key={f.id} foto={f} an={f.id === foto.id} onClick={() => merke({ fotoId: f.id, ...(filter !== 'alle' && f.entscheidung !== filter ? { filter: 'alle' as const } : {}) })} />)}
        </div>
      )}
      <div className="steuerung">
      <div className="leiste">
        <Knopf disabled={i === 0} onClick={() => geh(-1)} aria-label="Voriges Foto">‹</Knopf>
        <Knopf disabled={!foto || i >= liste.length - 1} onClick={() => geh(1)} aria-label="Nächstes Foto">›</Knopf>
        <Knopf disabled={!verlauf.current.length} onClick={zurueck}>Rückgängig</Knopf>
        <Knopf disabled={!foto} style={{ marginLeft: 'auto' }} onClick={() => setVergleich(true)}>{gruppe.length > 1 ? `Vergleichen (${gruppe.length})` : 'Vergrößern'}</Knopf>
      </div>
      <div className="leiste tasten">
        <Knopf art="nein" disabled={!foto} onClick={() => entscheide('nein')}>Nein</Knopf>
        <Knopf art="vielleicht" disabled={!foto} onClick={() => entscheide('vielleicht')}>Vielleicht</Knopf>
        <Knopf art="ja" disabled={!foto} onClick={() => entscheide('ja')}>Ja</Knopf>
      </div>
      </div>
      {dialog === 'datum' && foto && <DatumDialog foto={foto} zu={() => setDialog(null)} />}
      {dialog === 'bearbeiten' && foto && <Bearbeiten foto={foto} zu={() => setDialog(null)} />}
      {vergleich && foto && <Vergleich gruppe={gruppe.length ? gruppe : [foto]} start={foto.id} urteile={urteile} zu={() => setVergleich(false)} />}
    </>
  )
}

function Vergleich({ gruppe, start, urteile, zu }: { gruppe: Foto[]; start: string; urteile: (f: Foto, e: Entscheidung) => void; zu: () => void }) {
  const [ids, setIds] = useState(() => {
    const a = Math.max(0, Math.min(gruppe.findIndex((f) => f.id === start), gruppe.length - 4))
    return gruppe.slice(a, a + 4).map((f) => f.id)
  })
  const [sicht, setSicht] = useState({ z: 1, x: 0, y: 0 })
  // Alle Bilder teilen sich eine Sicht: x und y als Anteil der Bildfläche
  const gesten = useGesten(({ dx, dy, faktor, x, y, el }) => setSicht((s) => {
    const b = el.clientWidth, h = el.clientHeight
    const z = Math.min(REGELN.maxZoom * 2, Math.max(1, s.z * faktor))
    const f = z / s.z
    const grenze = (v: number) => Math.min(0, Math.max(1 - z, v))
    return { z, x: grenze(x / b - (x / b - s.x) * f + dx / b), y: grenze(y / h - (y / h - s.y) * f + dy / h) }
  }))
  const zeigen = gruppe.filter((f) => ids.includes(f.id))
  const n = zeigen.length
  const quer = innerWidth > innerHeight
  const spalten = n === 4 || (n > 1 && quer) ? (n === 4 ? 2 : n) : n === 3 ? 1 : n === 2 ? 1 : 1
  return (
    <div className="vergleich" role="dialog" aria-label="Vergleich">
      <div className="bilder" style={{ gridTemplateColumns: `repeat(${spalten}, 1fr)`, gridAutoRows: '1fr' }}>
        {zeigen.map((f) => (
          <div className="zelle" key={f.id}>
            <div className="zoombild" {...gesten} onDoubleClick={() => setSicht((s) => (s.z > 1 ? { z: 1, x: 0, y: 0 } : { z: 2.5, x: -0.75, y: -0.75 }))}>
              <Bild id={f.id} art="vorschauen" style={{ transform: `translate(${sicht.x * 100}%, ${sicht.y * 100}%) scale(${sicht.z})`, transformOrigin: '0 0' }} />
            </div>
            <div className="leiste">
              {(['nein', 'vielleicht', 'ja'] as const).map((e) => <Knopf key={e} style={{ flex: 1, padding: 0 }} art={f.entscheidung === e ? e : ''} onClick={() => urteile(f, f.entscheidung === e ? 'offen' : e)}>{FILTER.find(([k]) => k === e)![1]}</Knopf>)}
            </div>
          </div>
        ))}
      </div>
      <div className="leiste">
        <div className="reihe gruppe" style={{ flex: 1, flexWrap: 'nowrap' }}>
          {gruppe.length > 2 && gruppe.map((f) => <Miniatur key={f.id} foto={f} an={ids.includes(f.id)} onClick={() => setIds((a) => (a.includes(f.id) ? (a.length > 1 ? a.filter((x) => x !== f.id) : a) : [...a.slice(-3), f.id]))} />)}
          {gruppe.length <= 2 && <span className="leise klein">Zwei Finger zum Zoomen{gruppe.length > 1 ? ', beide Bilder folgen' : ''}</span>}
        </div>
        <Knopf art="haupt" onClick={zu}>Fertig</Knopf>
      </div>
    </div>
  )
}
