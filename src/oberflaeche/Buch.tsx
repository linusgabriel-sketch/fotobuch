import { useEffect, useMemo, useRef, useState } from 'react'
import { gestalteSeite, lageVon, vorlageVon, type Hinweis, type Seitenbild } from '../buch/seite'
import { LEER } from '../logik/autolayout'
import { loescheSeite, schiebe, setzeAusschnitt, setzeHand, tausche, wechsleVorlage } from '../logik/bearbeiten'
import type { Seite } from '../modell/typen'
import { useBand } from './BandKontext'
import { Dialog, Feld, frage, Knopf, melde, SeitenCanvas, Text, useGroesse } from './bausteine'
import { DpiMarke, Zuschnitt } from './Zuschnitt'

/** Seitenpaare: [leer, 1], [2, 3], ... [n, leer] */
export const paare = (n: number): [number | null, number | null][] =>
  Array.from({ length: Math.floor(n / 2) + 1 }, (_, i) => [i ? i * 2 : null, i * 2 + 1 <= n ? i * 2 + 1 : null])

const MELDUNG: Record<Hinweis['art'], string> = { 'text-zu-lang': 'Text zu lang', 'ohne-platz': 'Text wird nicht gezeigt', 'ohne-text': 'Text fehlt', 'leerer-platz': 'Leerer Bildplatz' }

export function Buch({ sprung }: { sprung: { seiteId: string; fotoId?: string } | null }) {
  const { band, gewaehlt, fotoVon, kontext, ordneNeu, bearbeite, zurueck, kannZurueck, format } = useBand()
  const buch = band.buch
  const [paar, setPaar] = useState(0)
  const [seiteId, setSeiteId] = useState<string | null>(null)
  const [fotoId, setFotoId] = useState<string | null>(null)
  const [tauschVon, setTauschVon] = useState<string | null>(null)
  const [schnitt, setSchnitt] = useState(false)
  const [textId, setTextId] = useState<string | null>(null)
  const [ref, g] = useGroesse<HTMLDivElement>()
  const wisch = useRef<{ x: number; y: number } | null>(null)
  const angelegt = useRef(false)

  useEffect(() => { if (!buch && gewaehlt.length && !angelegt.current) { angelegt.current = true; ordneNeu() } }, [buch, gewaehlt.length, ordneNeu])
  useEffect(() => {
    if (!sprung || !buch) return
    const i = buch.findIndex((s) => s.id === sprung.seiteId)
    if (i < 0) return
    setPaar(Math.floor((i + 1) / 2)); setSeiteId(sprung.seiteId); setFotoId(sprung.fotoId ?? null)
  }, [sprung])

  const bilder = useMemo(() => buch?.map((s, i) => gestalteSeite(kontext, s, i + 1)) ?? [], [buch, kontext])
  if (!buch) return <div className="inhalt"><p className="leise">{gewaehlt.length ? 'Das Buch wird angeordnet …' : 'Wähle zuerst Fotos mit Ja aus. Danach ordnet die App sie hier auf Seiten an.'}</p></div>

  const alle = paare(buch.length)
  const p = Math.min(paar, alle.length - 1)
  const u = { design: kontext.design, format }
  const seite = buch.find((s) => s.id === seiteId)
  const nummer = seite ? buch.indexOf(seite) + 1 : 0
  const fotoSeite = fotoId ? buch.find((s) => s.plaetze.some((x) => x.fotoId === fotoId)) : undefined
  const fotoEl = fotoSeite && bilder[buch.indexOf(fotoSeite)].elemente.find((e) => e.art === 'foto' && e.fotoId === fotoId)
  const imBuch = new Set(buch.flatMap((s) => s.plaetze.map((x) => x.fotoId)))
  const fehlen = gewaehlt.filter((f) => !imBuch.has(f.id)).length
  const zuviel = [...imBuch].filter((id) => id && fotoVon.get(id)?.entscheidung !== 'ja').length

  const blaettere = (n: number) => { setPaar(Math.min(alle.length - 1, Math.max(0, p + n))); if (!tauschVon) { setSeiteId(null); setFotoId(null) } }
  const waehleFoto = (s: Seite, id: string | null) => {
    if (tauschVon) {
      if (id && id !== tauschVon) { bearbeite(tausche(buch, tauschVon, id)); setTauschVon(null); setFotoId(tauschVon); setSeiteId(s.id) }
      else if (id === tauschVon) setTauschVon(null)
      else melde('Tippe ein anderes Foto an')
      return
    }
    setSeiteId(s.id); setFotoId(id === fotoId ? null : id)
  }
  // Nach dem Verschieben zur neuen Seite des Fotos blättern
  const folge = (e: ReturnType<typeof schiebe>, id: string) => {
    if (!bearbeite(e)) return
    const i = e.seiten.findIndex((s) => s.plaetze.some((x) => x.fotoId === id))
    if (i >= 0) { setPaar(Math.floor((i + 1) / 2)); setSeiteId(e.seiten[i].id) }
  }

  const { breite, hoehe } = format.innen
  const b = Math.max(0, Math.min((g.b - 24) / 2, ((g.h - 44) * breite) / hoehe))
  const h = (b * hoehe) / breite
  return (
    <>
      <div className="leiste">
        <Knopf disabled={!kannZurueck} onClick={() => { setFotoId(null); setTauschVon(null); zurueck() }}>Rückgängig</Knopf>
        <Knopf onClick={async () => {
          if (await frage({ titel: 'Buch neu anordnen?', text: 'Die App verteilt die Fotos neu auf die Seiten. Von Hand geänderte Seiten bleiben, wie sie sind. Du kannst es rückgängig machen.', ja: 'Neu anordnen', nein: 'Abbrechen' })) { setSeiteId(null); setFotoId(null); ordneNeu() }
        }}>Neu anordnen</Knopf>
        <span className="leise" style={{ marginLeft: 'auto' }}>{alle[p][0] && alle[p][1] ? `Seite ${alle[p][0]} und ${alle[p][1]}` : `Seite ${alle[p][0] ?? alle[p][1]}`} von {buch.length}</span>
      </div>
      {(fehlen > 0 || zuviel > 0) && <p className="hinweis warn" style={{ borderRadius: 0 }}>Deine Auswahl hat sich geändert: {[fehlen && `${fehlen} ${fehlen === 1 ? 'Foto fehlt' : 'Fotos fehlen'} im Buch`, zuviel && `${zuviel} nicht mehr gewählt`].filter(Boolean).join(', ')}. Tippe auf „Neu anordnen“.</p>}
      <div className="tisch">
      <div className="aufschlag" ref={ref}
        onPointerDown={(e) => { wisch.current = { x: e.clientX, y: e.clientY } }}
        onPointerCancel={() => { wisch.current = null }}
        onPointerUp={(e) => {
          const w = wisch.current
          wisch.current = null
          if (w && Math.abs(e.clientX - w.x) > 60 && Math.abs(e.clientY - w.y) < 80) blaettere(e.clientX < w.x ? 1 : -1)
        }}>
        {b > 0 && alle[p].map((nr, i) => (nr === null
          ? <div key={'v' + i} className="seite vorsatz" style={{ width: b, height: h }}>Vorsatzpapier, wird nicht bedruckt</div>
          : <Seitenansicht key={buch[nr - 1].id} seite={buch[nr - 1]} nummer={nr} bild={bilder[nr - 1]} breite={b} hoehe={h}
              gewaehlt={buch[nr - 1].id === seiteId && !fotoId} fotoId={fotoId} tauschVon={tauschVon}
              waehleSeite={() => { if (!tauschVon) { setSeiteId(buch[nr - 1].id); setFotoId(null) } }} waehleFoto={(id) => waehleFoto(buch[nr - 1], id)} />))}
      </div>
      <div className="werkzeug">
        <div className="reihe">
          <Knopf aria-label="Zurückblättern" disabled={p === 0} onClick={() => blaettere(-1)}>‹</Knopf>
          <Knopf aria-label="Weiterblättern" disabled={p >= alle.length - 1} onClick={() => blaettere(1)}>›</Knopf>
          {tauschVon ? <><b>Tippe das zweite Foto an. Du kannst dabei blättern.</b><Knopf onClick={() => setTauschVon(null)}>Abbrechen</Knopf></>
            : fotoId && fotoSeite ? (
              <>
                <Knopf onClick={() => setTauschVon(fotoId)}>Tauschen</Knopf>
                <Knopf onClick={() => folge(schiebe(u, buch, fotoId, -1), fotoId)}>Auf Seite davor</Knopf>
                <Knopf onClick={() => folge(schiebe(u, buch, fotoId, 1), fotoId)}>Auf Seite danach</Knopf>
                <Knopf onClick={() => setSchnitt(true)}>Ausschnitt</Knopf>
                {fotoEl?.art === 'foto' && fotoEl.dpi !== null && <DpiMarke dpi={fotoEl.dpi} immer />}
              </>
            ) : seite ? (
              <>
                {seite.art === 'inhalt' && vorlageVon(kontext.design, seite.vorlageId)?.text && <Knopf art="haupt" onClick={() => setTextId(seite.id)}>Text schreiben</Knopf>}
                {seite.art === 'inhalt' && <Knopf art="gefahr" onClick={() => { if (bearbeite(loescheSeite(u, buch, seite.id))) setSeiteId(null) }}>Seite löschen</Knopf>}
                {seite.hand && seite.art === 'inhalt' && <Knopf onClick={() => { bearbeite(setzeHand(buch, seite.id, false)); melde('Diese Seite wird beim nächsten Anordnen wieder automatisch gestaltet.') }}>Wieder automatisch</Knopf>}
                {seite.art !== 'inhalt' && <span className="leise">Seite {nummer} hat eine feste Vorlage. {seite.art === 'schluss' ? 'Sie bleibt schwarz und ohne Text.' : seite.art === 'titel' ? 'Titel und Jahr änderst du unter „Angaben“.' : 'Name und Zeitraum änderst du unter „Gliedern“.'}</span>}
              </>
            ) : <span className="leise">Tippe eine Seite oder ein Foto an, um etwas zu ändern.</span>}
        </div>
        {!tauschVon && !fotoId && seite?.art === 'inhalt' && (
          <div className="reihe" role="group" aria-label="Vorlage">
            {kontext.design.vorlagen.map((v) => <Knopf key={v.id} art={v.id === seite.vorlageId ? 'an' : ''} onClick={() => { if (v.id !== seite.vorlageId && bearbeite(wechsleVorlage(u, buch, seite.id, v.id)) && v.text && !fotoVon.get(seite.plaetze[0]?.fotoId ?? '')?.beschriftung.trim()) setTextId(seite.id) }}>{v.name}</Knopf>)}
          </div>
        )}
      </div>
      </div>
      <Film paar={p} setPaar={(n) => { setPaar(n); if (!tauschVon) { setSeiteId(null); setFotoId(null) } }} bilder={bilder} buch={buch} />
      {schnitt && fotoEl?.art === 'foto' && fotoVon.get(fotoId!) && (
        <Zuschnitt foto={fotoVon.get(fotoId!)!} mm={fotoEl.r} bild={bilder[buch.indexOf(fotoSeite!)]} start={fotoEl.ausschnitt} zu={() => setSchnitt(false)} fertig={(a) => bearbeite(setzeAusschnitt(buch, fotoId!, a))} />
      )}
      {textId && <TextDialog id={textId} zu={() => setTextId(null)} />}
    </>
  )
}

const prozent = (n: number) => `${n * 100}%`

function Seitenansicht({ seite, nummer, bild, breite, hoehe, gewaehlt, fotoId, tauschVon, waehleSeite, waehleFoto }: {
  seite: Seite; nummer: number; bild: Seitenbild; breite: number; hoehe: number; gewaehlt: boolean; fotoId: string | null; tauschVon: string | null
  waehleSeite: () => void; waehleFoto: (id: string | null) => void
}) {
  const hinweis = bild.hinweise[0]
  return (
    <div className={`seite ${gewaehlt ? 'gewaehlt' : ''}`} style={{ width: breite, height: hoehe, zIndex: gewaehlt ? 1 : 0 }} data-seite={nummer} data-lage={lageVon(nummer)}>
      <SeitenCanvas bild={bild} breite={breite} art="vorschauen" />
      <button type="button" className="waehlen" aria-label={`Seite ${nummer}`} onClick={waehleSeite} />
      {bild.elemente.map((e) => {
        if (e.art !== 'foto') return null
        const x = Math.max(0, e.r.x), y = Math.max(0, e.r.y)
        // Auch bei randlosen Fotos bleibt oben ein Streifen, um die Seite selbst anzutippen
        const oben = e.r.y < 0 ? bild.hoehe * 0.12 : y
        return (
          <button type="button" key={e.platz} className={`fotoplatz ${e.fotoId && e.fotoId === fotoId ? 'an' : ''} ${e.fotoId && e.fotoId === tauschVon ? 'quelle' : ''}`}
            aria-label={`Foto ${e.platz + 1} auf Seite ${nummer}`}
            style={{ left: prozent(x / bild.breite), top: prozent(oben / bild.hoehe), width: prozent((Math.min(bild.breite, e.r.x + e.r.b) - x) / bild.breite), height: prozent((Math.min(bild.hoehe, e.r.y + e.r.h) - oben) / bild.hoehe) }}
            onClick={() => (e.fotoId ? waehleFoto(e.fotoId) : waehleSeite())}>
            {e.dpi !== null && <DpiMarke dpi={e.dpi} />}
          </button>
        )
      })}
      {(hinweis || (seite.vorlageId === LEER && seite.art === 'inhalt')) && <span className="fahne">{hinweis ? MELDUNG[hinweis.art] : 'Leere Seite'}</span>}
    </div>
  )
}

function Film({ paar, setPaar, bilder, buch }: { paar: number; setPaar: (n: number) => void; bilder: Seitenbild[]; buch: Seite[] }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => { ref.current?.children[paar]?.scrollIntoView({ block: 'nearest', inline: 'center' }) }, [paar])
  return (
    <div className="film" ref={ref}>
      {paare(buch.length).map(([l, r], i) => (
        <button type="button" key={i} className={i === paar ? 'an' : ''} onClick={() => setPaar(i)} aria-label={`Zu Seite ${l ?? r}`}>
          <span className="paar">{[l, r].map((n, j) => {
            const b = (62 * (bilder[0].breite / bilder[0].hoehe))
            return <span key={j} style={{ width: b, height: 62, display: 'block', overflow: 'hidden' }}>{n && <SeitenCanvas bild={bilder[n - 1]} breite={b} art="miniaturen" />}</span>
          })}</span>
          <small>{[l, r].filter(Boolean).join('–')}</small>
        </button>
      ))}
    </div>
  )
}

/** Text zum Foto einer Seite, mit der fertigen Seite daneben */
function TextDialog({ id, zu }: { id: string; zu: () => void }) {
  const { band, kontext, fotoVon, aendereFotos } = useBand()
  const i = band.buch?.findIndex((s) => s.id === id) ?? -1
  const seite = band.buch?.[i]
  const bild = useMemo(() => (seite ? gestalteSeite(kontext, seite, i + 1) : null), [kontext, seite, i])
  const foto = fotoVon.get(seite?.plaetze[0]?.fotoId ?? '')
  if (!seite || !bild) return null
  const gross = vorlageVon(kontext.design, seite.vorlageId)?.text === 'oben'
  const max = kontext.design.gross.maxZeichen
  return (
    <Dialog titel={`Text auf Seite ${i + 1}`} zu={zu} gross>
      <div className="zweispaltig">
        <div className="stapel">
          {foto ? <Feld name={gross ? `Kurzer Satz (${foto.beschriftung.trim().length} von ${max} Zeichen)` : 'Text unter dem Foto'}><Text mehrzeilig={4} autoFocus wert={foto.beschriftung} aendere={(beschriftung) => aendereFotos([foto.id], { beschriftung })} /></Feld>
            : <p className="hinweis warn">Lege zuerst ein Foto auf diese Seite.</p>}
          {bild.hinweise.some((h) => h.art === 'text-zu-lang' && h.feld !== 'ort') && <p className="hinweis rot">{gross ? `Als großer Text sind höchstens ${max} Zeichen möglich.` : 'Unter dem Foto ist Platz für höchstens drei Zeilen.'}</p>}
          <Knopf art="haupt" onClick={zu}>Fertig</Knopf>
        </div>
        <div className="seite" style={{ width: 260, height: (260 * bild.hoehe) / bild.breite, margin: '0 auto' }}><SeitenCanvas bild={bild} breite={260} art="vorschauen" /></div>
      </div>
    </Dialog>
  )
}
