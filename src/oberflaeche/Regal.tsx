import { useCallback, useEffect, useState } from 'react'
import { AKTUELLES_DESIGN, designVon } from '../buch/design'
import { holeBaende, speichereBand } from '../daten/db'
import { FORMATE, STANDARD_FORMAT, type FormatId } from '../konfig/formate'
import { REGELN } from '../konfig/regeln'
import { jahrVon, MITTE, neueId, type Band, type Urlaub } from '../modell/typen'
import { arbeite, Dialog, Feld, fehlertext, Knopf, mb, melde, sage } from './bausteine'
import { Testseiten } from './Testseiten'
import { AppUpdate } from './AppUpdate'

export function Regal({ oeffne, widmung }: { oeffne: (id: string, neu?: boolean) => void; widmung: () => void }) {
  const [baende, setBaende] = useState<Band[] | null>(null)
  const [neu, setNeu] = useState(false)
  const [menue, setMenue] = useState(false)
  const [test, setTest] = useState(false)
  const lade = useCallback(() => {
    holeBaende().then(setBaende).catch((e) => { setBaende([]); void sage('Das Regal lässt sich nicht laden', fehlertext(e)) })
  }, [])
  useEffect(lade, [lade])
  if (!baende) return null
  const naechste = Math.max(0, ...baende.map((b) => b.nummer)) + 1
  return (
    <div className="schirm">
      <header className="kopf"><h1>Unsere Reisen</h1><Knopf onClick={() => setMenue(true)}>Menü</Knopf></header>
      <main className="inhalt">
        <AppUpdate />
        <Speicherwarnung />
        <div className="regal">
          {baende.map((b) => <Ruecken key={b.id} band={b} oeffne={() => oeffne(b.id)} />)}
          <div>
            <button className="ruecken neu" style={{ height: ruecken(baende.at(-1)?.formatId ?? STANDARD_FORMAT) }} onClick={() => setNeu(true)} aria-label={`Band ${naechste} anlegen`}>
              <span className="nr">{naechste}</span><span className="nr" aria-hidden>+</span>
            </button>
          </div>
          <div className="brett" />
        </div>
        {!baende.length && <p className="mitte leise" style={{ textAlign: 'center', marginTop: 'var(--a5)' }}>Tippe auf den leeren Platz und leg euren ersten Band an.</p>}
      </main>
      {neu && <BandAnlegen nummer={naechste} letzter={baende.at(-1) ?? null} zu={() => setNeu(false)} fertig={(id) => oeffne(id, true)} />}
      {menue && <Menue zu={() => setMenue(false)} widmung={widmung} test={() => { setMenue(false); setTest(true) }} wiederhergestellt={() => { setMenue(false); lade() }} />}
      {test && <Testseiten zu={() => setTest(false)} />}
    </div>
  )
}

const ruecken = (f: FormatId) => `calc(var(--ruecken-mm) * ${FORMATE[f].buch.hoehe})`

function Ruecken({ band, oeffne }: { band: Band; oeffne: () => void }) {
  // Farbe und Schriftfarbe kommen aus dem Design, mit dem der Band gestaltet ist
  let grund: string | undefined, farbe: string | undefined
  try { const d = designVon(band.designVersion); grund = d.coverVorne.grund; farbe = d.stile.titelGross.farbe } catch { /* unbekanntes Design */ }
  return (
    <div>
      <button className="ruecken" style={{ height: ruecken(band.formatId), background: grund, color: farbe }} onClick={oeffne} aria-label={`Band ${band.nummer}: ${band.titel}`}>
        <span className="nr">{band.nummer}</span><span className="titel">{band.titel}</span><span className="jahr">{jahrVon(band)}</span>
      </button>
    </div>
  )
}

export const neuerUrlaub = (name = ''): Urlaub => ({ id: neueId(), name, von: null, bis: null, abschnitte: [], titelFotoId: null })

function BandAnlegen({ nummer, letzter, zu, fertig }: { nummer: number; letzter: Band | null; zu: () => void; fertig: (id: string) => void }) {
  const reihe = letzter?.formatId ?? STANDARD_FORMAT
  const [titel, setTitel] = useState('')
  const [nr, setNr] = useState(String(nummer))
  const [format, setFormat] = useState<FormatId>(reihe)
  const [urlaube, setUrlaube] = useState([neuerUrlaub()])
  const setze = (i: number, p: Partial<Urlaub>) => setUrlaube(urlaube.map((u, j) => (j === i ? { ...u, ...p } : u)))
  const lege = async () => {
    const jetzt = new Date().toISOString()
    const band: Band = {
      id: neueId(), nummer: Math.max(1, Math.floor(Number(nr)) || nummer), titel: titel.trim(), untertitel: '', jahr: null, jahrAuto: Number((urlaube.at(-1)!.bis ?? urlaube.at(-1)!.von ?? jetzt).slice(0, 4)),
      formatId: format, designVersion: AKTUELLES_DESIGN,
      urlaube: urlaube.map((u) => ({ ...u, name: u.name.trim() || titel.trim() })),
      seitenWunsch: null, buch: null, cover: { foto: { fotoId: null, ausschnitt: MITTE }, rueckseite: '' }, schlusstext: '',
      auswahl: { urlaubId: null, fotoId: null, filter: 'alle' }, beschriftenFotoId: null, angelegt: jetzt, geaendert: jetzt, gesichert: null,
    }
    try { await speichereBand(band); fertig(band.id) } catch (e) { void sage('Der Band wurde nicht angelegt', fehlertext(e)) }
  }
  return (
    <Dialog titel="Neuer Band" zu={zu}>
      <div className="reihe" style={{ flexWrap: 'nowrap', alignItems: 'end' }}>
        <div style={{ width: 90 }}><Feld name="Band"><input type="number" inputMode="numeric" min={1} value={nr} onChange={(e) => setNr(e.target.value)} /></Feld></div>
        <div style={{ flex: 1 }}><Feld name="Titel"><input value={titel} onChange={(e) => setTitel(e.target.value)} placeholder="Zum Beispiel Portugal" autoComplete="off" /></Feld></div>
      </div>
      <Feld name="Format">
        <select value={format} onChange={(e) => setFormat(e.target.value as FormatId)}>
          {Object.values(FORMATE).map((f) => <option key={f.id} value={f.id}>{f.name}, {f.einband}{f.geprueft ? '' : ' (noch nicht am dm-Editor geprüft)'}</option>)}
        </select>
      </Feld>
      {letzter && format !== reihe && <p className="hinweis warn">Dein letzter Band ist {FORMATE[reihe].name}. Mit einem anderen Format fällt dieser Band im Regal aus der Reihe.</p>}
      {!FORMATE[format].geprueft && <p className="hinweis warn">Dieses Format ist noch nicht am dm-Editor geprüft. Bestelle erst, wenn die Testseiten dort passen.</p>}
      {urlaube.map((u, i) => (
        <div className="karte" key={u.id}>
          <div className="reihe weit"><h3>Urlaub{urlaube.length > 1 ? ` ${i + 1}` : ''}</h3>{urlaube.length > 1 && <Knopf art="blank" onClick={() => setUrlaube(urlaube.filter((_, j) => j !== i))}>Entfernen</Knopf>}</div>
          <Feld name="Name"><input value={u.name} onChange={(e) => setze(i, { name: e.target.value })} placeholder={titel || 'Zum Beispiel Algarve'} autoComplete="off" /></Feld>
          <Zeitraum u={u} setze={(p) => setze(i, p)} />
        </div>
      ))}
      <Knopf onClick={() => setUrlaube([...urlaube, neuerUrlaub()])}>Weiteren Urlaub hinzufügen</Knopf>
      <div className="reihe"><Knopf art="haupt" disabled={!titel.trim()} onClick={lege}>Band anlegen</Knopf><Knopf onClick={zu}>Abbrechen</Knopf></div>
    </Dialog>
  )
}

export function Zeitraum({ u, setze }: { u: Urlaub; setze: (p: Partial<Urlaub>) => void }) {
  return (
    <>
      <div className="reihe">
        <div style={{ flex: 1, minWidth: 150 }}><Feld name="Von (optional)"><input type="date" value={u.von ?? ''} onChange={(e) => setze({ von: e.target.value || null })} /></Feld></div>
        <div style={{ flex: 1, minWidth: 150 }}><Feld name="Bis (optional)"><input type="date" value={u.bis ?? ''} onChange={(e) => setze({ bis: e.target.value || null })} /></Feld></div>
      </div>
      {u.von && u.bis && u.bis < u.von && <p className="hinweis warn">Das Ende liegt vor dem Anfang.</p>}
    </>
  )
}

function useSpeicher() {
  const [s, setS] = useState<{ belegt: number; gesamt: number; dauerhaft: boolean } | null>(null)
  useEffect(() => {
    void (async () => {
      try {
        const e = await navigator.storage.estimate()
        setS({ belegt: e.usage ?? 0, gesamt: e.quota ?? 0, dauerhaft: await navigator.storage.persisted() })
      } catch { /* zeigt dann nichts an */ }
    })()
  }, [])
  return s
}

function Speicherwarnung() {
  const s = useSpeicher()
  if (!s?.gesamt || 1 - s.belegt / s.gesamt > REGELN.speicherWarnungFrei) return null
  return <p className="hinweis warn">Der Speicher für die App ist fast voll: {mb(s.belegt)} von {mb(s.gesamt)}. Sichere fertige Bände und lösche sie danach hier, bevor du neue Fotos lädst.</p>
}

function Menue({ zu, widmung, test, wiederhergestellt }: { zu: () => void; widmung: () => void; test: () => void; wiederhergestellt: () => void }) {
  const s = useSpeicher()
  return (
    <Dialog titel="Menü" zu={zu}>
      <Knopf onClick={widmung}>Widmung</Knopf>
      <Knopf onClick={test}>Testseiten exportieren</Knopf>
      <label className="knopf">Band aus Sicherung wiederherstellen
        <input type="file" accept=".zip,application/zip" multiple hidden onChange={async (e) => {
          const dateien = [...(e.target.files ?? [])]
          e.target.value = ''
          if (!dateien.length) return
          const r = await arbeite<{ titel: string; fotos: number }>('Band wird wiederhergestellt', { art: 'wiederherstellen', dateien })
          if (r) { melde(`„${r.titel}“ ist mit ${r.fotos} Fotos wieder da.`); wiederhergestellt() }
        }} />
      </label>
      <p className="leise klein">Gehört eine Sicherung aus mehreren Teilen zusammen, wähle alle Teile auf einmal aus.</p>
      {s && (
        <div className="karte">
          <h3>Speicher</h3>
          <progress max={s.gesamt || 1} value={s.belegt} />
          <p className="klein leise">{mb(s.belegt)} von {mb(s.gesamt)} belegt. {s.dauerhaft ? 'Safari schützt die Daten vor automatischem Löschen.' : 'Safari hat noch keinen dauerhaften Schutz bestätigt. Sichere fertige Bände als Datei.'}</p>
        </div>
      )}
      <Knopf onClick={zu}>Schließen</Knopf>
    </Dialog>
  )
}
