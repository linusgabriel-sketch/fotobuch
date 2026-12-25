import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { designVon } from '../buch/design'
import { canvasMesser, ladeSchriften } from '../buch/schriften'
import type { Buchkontext } from '../buch/seite'
import type { Messer } from '../buch/text'
import { holeBand, holeFotos, loescheFotos, speichereBand, speichereFotos } from '../daten/db'
import { istVoll } from '../arbeit/typen'
import { FORMATE, type Format } from '../konfig/formate'
import type { Ergebnis } from '../logik/bearbeiten'
import { autoLayout } from '../logik/autolayout'
import { inBuchfolge } from '../logik/fotos'
import { buchkontext } from '../logik/kontext'
import { orteNachDatum, verschiebe, type Ablage } from '../logik/reihenfolge'
import { MITTE, type Band, type Bearbeitung, type Foto, type Platz, type Seite } from '../modell/typen'
import { farbenAusFoto } from './farben'
import { arbeite, bildNeu, melde, sage } from './bausteine'

interface Schritt { buch: Seite[] | null; seitenWunsch: number | null }

export interface BandWerkzeug {
  band: Band
  format: Format
  /** Alle Fotos in Buchreihenfolge */
  fotos: Foto[]
  fotoVon: Map<string, Foto>
  gewaehlt: Foto[]
  kontext: Buchkontext
  /** still = keine inhaltliche Änderung, der Export bleibt gültig */
  aendere(p: Partial<Band> | ((b: Band) => Partial<Band>), still?: boolean): void
  aendereFotos(ids: string[], p: Partial<Foto>, still?: boolean): void
  /** Neue Aufnahmezeiten; Orte bleiben an ihrer Stelle */
  setzeZeiten(zeiten: Map<string, string>): void
  /** Foto innerhalb seines Urlaubs von Hand umsortieren */
  verschiebeFoto(id: string, ziel: Ablage): void
  /** Alle von Hand verschobenen Fotos eines Urlaubs wieder nach Datum ordnen */
  ordneNachDatum(urlaubId: string): void
  bearbeiteFoto(id: string, b: Bearbeitung | null): Promise<boolean>
  entferneFotos(ids: string[]): Promise<void>
  ladeFotos(): Promise<void>
  bearbeite(e: Ergebnis): boolean
  ordneNeu(seitenWunsch?: number | null): void
  zurueck(): void
  kannZurueck: boolean
}

const Ctx = createContext<BandWerkzeug | null>(null)
export const useBand = () => useContext(Ctx)!

/** Vorschlag fürs Cover: das erste Hochformat, das im Buch groß vorkommt, sonst das erste Foto */
function titelfoto(seiten: Seite[], fotos: Foto[]): string | null {
  const hoch = new Set(fotos.filter((f) => f.hoehe > f.breite).map((f) => f.id))
  const alle = [...seiten.filter((s) => s.plaetze.length === 1), ...seiten].flatMap((s) => s.plaetze.flatMap((p) => p.fotoId ?? []))
  return alle.find((id) => hoch.has(id)) ?? alle[0] ?? null
}

let warteschlange: Promise<unknown> = Promise.resolve()
let gewarnt = false
/** Speichert sofort und der Reihe nach */
function sichereSofort(f: () => Promise<unknown>) {
  warteschlange = warteschlange.then(f).then(() => { gewarnt = false }, (e) => {
    if (gewarnt) return
    gewarnt = true
    void sage(istVoll(e) ? 'Speicher voll' : 'Speichern hat nicht geklappt', istVoll(e)
      ? 'Deine letzte Änderung konnte nicht gespeichert werden, weil der Speicher voll ist. Sichere fertige Bände, lösche sie im Regal oder schaffe in den iPad-Einstellungen Platz.'
      : 'Deine letzte Änderung wurde nicht gespeichert. Schließe die App und öffne sie neu.')
  })
}

export function BandRahmen({ id, zurueck, children }: { id: string; zurueck: () => void; children: ReactNode }) {
  const [band, setBand] = useState<Band | null>(null)
  const [roh, setRoh] = useState<Foto[]>([])
  const [messer, setMesser] = useState<Messer | null>(null)
  const bandRef = useRef<Band | null>(null)
  const rohRef = useRef<Foto[]>([])
  const verlauf = useRef<Schritt[]>([])
  const [, stupse] = useState(0)

  useEffect(() => {
    let aktiv = true
    void (async () => {
      try {
        const [b, f] = await Promise.all([holeBand(id), holeFotos(id)])
        if (!b) throw new Error('Dieser Band wurde nicht gefunden.')
        const d = designVon(b.designVersion)
        await ladeSchriften(d.schriftsatz)
        if (!aktiv) return
        bandRef.current = b
        rohRef.current = f
        setMesser(canvasMesser(d.schriften))
        setRoh(f)
        setBand(b)
      } catch (e) {
        if (!aktiv) return
        await sage('Der Band lässt sich nicht öffnen', (e as Error).message)
        zurueck()
      }
    })()
    return () => { aktiv = false }
  }, [id])

  const aendere = useCallback<BandWerkzeug['aendere']>((p, still) => {
    const alt = bandRef.current!
    const neu = { ...alt, ...(typeof p === 'function' ? p(alt) : p) }
    if (!still) neu.geaendert = new Date().toISOString()
    bandRef.current = neu
    setBand(neu)
    sichereSofort(() => speichereBand(neu))
  }, [])

  const setzeFotos = useCallback((f: Foto[]) => {
    rohRef.current = f
    setRoh(f)
    // Jahr des Bandes aus dem spätesten Foto ableiten
    const jahre = f.flatMap((x) => (x.aufnahme ? [+x.aufnahme.slice(0, 4)] : []))
    if (jahre.length && Math.max(...jahre) !== bandRef.current!.jahrAuto) aendere({ jahrAuto: Math.max(...jahre) })
  }, [aendere])

  const aendereFotos = useCallback<BandWerkzeug['aendereFotos']>((ids, p, still) => {
    const s = new Set(ids)
    const neu = rohRef.current.map((f) => (s.has(f.id) ? { ...f, ...p } : f))
    sichereSofort(() => speichereFotos(neu.filter((f) => s.has(f.id))))
    setzeFotos(neu)
    if (!still) aendere({})
  }, [aendere, setzeFotos])

  /** Einzelne Fotos und dazu passend die Orte ändern */
  const setzeEinzeln = useCallback((neu: Map<string, Partial<Foto>>, orte: (vorher: Foto[], nachher: Foto[]) => Band['urlaube']) => {
    const vorher = rohRef.current
    const nachher = vorher.map((f) => (neu.has(f.id) ? { ...f, ...neu.get(f.id) } : f))
    const urlaube = orte(vorher, nachher)
    sichereSofort(() => speichereFotos(nachher.filter((f) => neu.has(f.id))))
    setzeFotos(nachher)
    aendere({ urlaube })
  }, [aendere, setzeFotos])

  const nachDatum = (bewegt: Set<string>) => (vorher: Foto[], nachher: Foto[]) => bandRef.current!.urlaube.map((u) => ({
    ...u, abschnitte: orteNachDatum(u, vorher.filter((f) => f.urlaubId === u.id), nachher.filter((f) => f.urlaubId === u.id), bewegt),
  }))
  const setzeZeiten = useCallback<BandWerkzeug['setzeZeiten']>((zeiten) => {
    setzeEinzeln(new Map([...zeiten].map(([id, aufnahme]) => [id, { aufnahme, zeitQuelle: 'hand', rang: null }])), nachDatum(new Set(zeiten.keys())))
  }, [setzeEinzeln])
  const ordneNachDatum = useCallback((urlaubId: string) => {
    const ids = rohRef.current.filter((f) => f.urlaubId === urlaubId && f.rang != null).map((f) => f.id)
    setzeEinzeln(new Map(ids.map((id) => [id, { rang: null }])), nachDatum(new Set(ids)))
  }, [setzeEinzeln])

  const verschiebeFoto = useCallback((id: string, ziel: Ablage) => {
    const b = bandRef.current!
    const u = b.urlaube.find((x) => x.id === rohRef.current.find((f) => f.id === id)?.urlaubId)
    const e = u && verschiebe(u, rohRef.current.filter((f) => f.urlaubId === u.id), id, ziel)
    if (!e) return
    setzeEinzeln(new Map([...e.raenge].map(([x, rang]) => [x, { rang }])), () => b.urlaube.map((x) => (x === u ? { ...x, abschnitte: e.abschnitte } : x)))
    melde(e.entfernterOrt ? `„${e.entfernterOrt}“ hatte nur dieses Foto. Der Ort ist entfernt.` : b.buch ? 'Verschoben. Im Buch gilt das nach „Neu anordnen“.' : 'Verschoben')
  }, [setzeEinzeln])

  const bearbeiteFoto = useCallback<BandWerkzeug['bearbeiteFoto']>(async (fotoId, bearbeitung) => {
    await warteschlange
    const p = await arbeite<Partial<Foto>>('Foto wird bearbeitet', { art: 'bearbeiten', fotoId, bearbeitung })
    if (!p) return false
    bildNeu(fotoId)
    setzeFotos(rohRef.current.map((f) => (f.id === fotoId ? { ...f, ...p } : f)))
    // Alte Ausschnitte im Buch passen nicht mehr zum neuen Bild
    const mittig = (x: Platz): Platz => (x.fotoId === fotoId ? { ...x, ausschnitt: { ...MITTE } } : x)
    const seiten = (b: Seite[] | null) => b?.map((s) => ({ ...s, plaetze: s.plaetze.map(mittig) })) ?? null
    const b = bandRef.current!
    verlauf.current = verlauf.current.map((v) => ({ ...v, buch: seiten(v.buch) }))
    aendere({ buch: seiten(b.buch), cover: { ...b.cover, foto: mittig(b.cover.foto) } })
    return true
  }, [aendere, setzeFotos])

  const ladeFotos = useCallback(async () => {
    setzeFotos(await holeFotos(id))
    aendere({})
  }, [id, aendere, setzeFotos])

  const entferneFotos = useCallback(async (ids: string[]) => {
    const s = new Set(ids)
    const b = bandRef.current!
    const folge = inBuchfolge(b, rohRef.current)
    // Zwischenüberschriften wandern zum nächsten verbleibenden Foto
    const urlaube = b.urlaube.map((u) => ({
      ...u,
      titelFotoId: u.titelFotoId && s.has(u.titelFotoId) ? null : u.titelFotoId,
      abschnitte: u.abschnitte.flatMap((a) => {
        if (!s.has(a.abFotoId)) return [a]
        const eigene = folge.filter((f) => f.urlaubId === u.id)
        const ziel = eigene.slice(eigene.findIndex((f) => f.id === a.abFotoId)).find((f) => !s.has(f.id))
        return ziel ? [{ ...a, abFotoId: ziel.id }] : []
      }),
    }))
    const leere = (x: Seite) => ({ ...x, plaetze: x.plaetze.map((p) => (p.fotoId && s.has(p.fotoId) ? { ...p, fotoId: null } : p)) })
    aendere({
      urlaube, buch: b.buch?.map(leere) ?? null,
      cover: b.cover.foto.fotoId && s.has(b.cover.foto.fotoId) ? { ...b.cover, foto: { ...b.cover.foto, fotoId: null } } : b.cover,
    })
    verlauf.current = verlauf.current.map((v) => ({ ...v, buch: v.buch?.map(leere) ?? null }))
    setzeFotos(rohRef.current.filter((f) => !s.has(f.id)))
    sichereSofort(() => loescheFotos(ids))
    await warteschlange
  }, [aendere, setzeFotos])

  const merke = () => {
    const b = bandRef.current!
    verlauf.current.push({ buch: b.buch, seitenWunsch: b.seitenWunsch })
    if (verlauf.current.length > 60) verlauf.current.shift()
  }

  const bearbeite = useCallback((e: Ergebnis) => {
    if (e.fehler) { melde(e.fehler); return false }
    if (e.seiten === bandRef.current!.buch) return false
    merke()
    aendere({ buch: e.seiten })
    if (e.meldung) melde(e.meldung)
    return true
  }, [aendere])

  const ordneNeu = useCallback((wunsch?: number | null) => {
    const b = bandRef.current!
    if (b.buch) merke()
    const mit = wunsch === undefined ? b : { ...b, seitenWunsch: wunsch }
    const e = autoLayout(mit, rohRef.current, designVon(b.designVersion), FORMATE[b.formatId])
    const cover = b.cover.foto.fotoId ? b.cover : {
      ...b.cover, foto: { ...b.cover.foto, fotoId: titelfoto(e.seiten, rohRef.current) },
    }
    aendere({ buch: e.seiten, seitenWunsch: mit.seitenWunsch, cover })
    if (e.meldung) melde(e.meldung)
  }, [aendere])

  const zurueckNehmen = useCallback(() => {
    const v = verlauf.current.pop()
    if (v) { aendere(v); melde('Rückgängig gemacht'); stupse((n) => n + 1) }
  }, [aendere])

  // Die Bandfarbe folgt dem Titelfoto, bis jemand selbst eine wählt
  const coverId = band?.cover.foto.fotoId, vonHand = band?.farbeVonHand
  useEffect(() => {
    if (!coverId || vonHand) return
    let aktiv = true
    void farbenAusFoto(coverId).then(([farbe]) => {
      const b = bandRef.current!
      if (aktiv && farbe && !b.farbeVonHand && b.cover.foto.fotoId === coverId && b.farbe !== farbe) aendere({ farbe })
    })
    return () => { aktiv = false }
  }, [coverId, vonHand, aendere])

  const wert = useMemo<BandWerkzeug | null>(() => {
    if (!band || !messer) return null
    const fotos = inBuchfolge(band, roh)
    return {
      band, format: FORMATE[band.formatId], fotos, fotoVon: new Map(roh.map((f) => [f.id, f])),
      gewaehlt: fotos.filter((f) => f.entscheidung === 'ja'), kontext: buchkontext(band, roh, messer),
      aendere, aendereFotos, setzeZeiten, verschiebeFoto, ordneNachDatum, bearbeiteFoto, entferneFotos, ladeFotos, bearbeite, ordneNeu, zurueck: zurueckNehmen, kannZurueck: verlauf.current.length > 0,
    }
  }, [band, roh, messer, aendere, aendereFotos, setzeZeiten, verschiebeFoto, ordneNachDatum, bearbeiteFoto, entferneFotos, ladeFotos, bearbeite, ordneNeu, zurueckNehmen])

  return wert ? <Ctx value={wert}>{children}</Ctx> : <div className="start"><p className="leise">Band wird geöffnet …</p></div>
}
