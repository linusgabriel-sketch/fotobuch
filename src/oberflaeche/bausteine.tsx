import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { zeichneSeite, type Bildquelle } from '../buch/zeichne'
import type { Seitenbild } from '../buch/seite'
import { holeBild, type Bildart } from '../daten/db'
import { starte } from '../arbeit/client'
import type { Auftrag, Fortschritt } from '../arbeit/typen'

/* ---------- kleiner globaler Zustand ---------- */
function speicher<T>(start: T) {
  let wert = start
  const hoerer = new Set<() => void>()
  return {
    lies: () => wert,
    setze: (w: T) => { wert = w; hoerer.forEach((h) => h()) },
    nutze: () => useSyncExternalStore((h) => { hoerer.add(h); return () => hoerer.delete(h) }, () => wert),
  }
}

export function Knopf({ art = '', className = '', ...r }: ButtonHTMLAttributes<HTMLButtonElement> & { art?: string }) {
  return <button type="button" className={`knopf ${art} ${className}`} {...r} />
}

export function Feld({ name, children }: { name: string; children: ReactNode }) {
  return <label className="feld"><span>{name}</span>{children}</label>
}

/** Textfeld, das jede Eingabe sofort speichert, ohne dass der Cursor springt */
export function Text({ wert, aendere, mehrzeilig, ...r }: { wert: string; aendere: (s: string) => void; mehrzeilig?: number; placeholder?: string; autoFocus?: boolean; maxLength?: number }) {
  const [t, setT] = useState(wert)
  // Nur übernehmen, wenn sich der gespeicherte Wert ändert. So lässt sich ein Feld auch kurz leeren.
  const [gespeichert, setGespeichert] = useState(wert)
  if (wert !== gespeichert) { setGespeichert(wert); if (wert !== t) setT(wert) }
  const p = { value: t, onChange: (e: { target: { value: string } }) => { setT(e.target.value); aendere(e.target.value) }, ...r }
  return mehrzeilig ? <textarea rows={mehrzeilig} {...p} /> : <input type="text" autoComplete="off" {...p} />
}

export function Dialog({ titel, zu, gross, children }: { titel: string; zu?: () => void; gross?: boolean; children: ReactNode }) {
  return (
    <div className="schleier" onClick={(e) => { if (e.target === e.currentTarget) zu?.() }}>
      <div className={`dialog ${gross ? 'gross' : ''}`} role="dialog" aria-modal="true" aria-label={titel}>
        <h2>{titel}</h2>
        {children}
      </div>
    </div>
  )
}

/* ---------- Rückfragen und Meldungen ---------- */
interface Frage { titel: string; text: string; ja: string; nein?: string; gefahr?: boolean; antwort: (b: boolean) => void }
const fragen = speicher<Frage | null>(null)
const meldungen = speicher<{ text: string } | null>(null)
export const frage = (f: Omit<Frage, 'antwort'>) => new Promise<boolean>((antwort) => fragen.setze({ ...f, antwort }))
export const sage = (titel: string, text: string) => frage({ titel, text, ja: 'Verstanden' })
let uhr = 0
export function melde(text: string) {
  meldungen.setze({ text })
  clearTimeout(uhr)
  uhr = window.setTimeout(() => meldungen.setze(null), 3800)
}
export const fehlertext = (e: unknown) => (e as Error)?.message || 'Unbekannter Fehler'

/* ---------- lange Arbeiten ---------- */
const arbeit = speicher<{ titel: string; f: Fortschritt; abbrechen: () => void; bricht: boolean } | null>(null)

/** Startet eine lange Arbeit mit Fortschritt. Ergebnis null = abgebrochen oder Fehler (schon gemeldet). */
export async function arbeite<T>(titel: string, auftrag: Auftrag): Promise<T | null> {
  if (arbeit.lies()) return null
  const zustand = { titel, f: { fertig: 0, gesamt: 0, text: 'Wird vorbereitet' }, abbrechen: () => {}, bricht: false }
  arbeit.setze(zustand)
  const l = starte<T>(auftrag, (f) => { const a = arbeit.lies(); if (a) arbeit.setze({ ...a, f }) })
  arbeit.setze({ ...zustand, abbrechen: () => { l.abbrechen(); const a = arbeit.lies(); if (a) arbeit.setze({ ...a, bricht: true }) } })
  try {
    return await l.fertig
  } catch (e) {
    if ((e as Error).name === 'Abgebrochen') melde('Abgebrochen')
    else void sage((e as Error).name === 'SpeicherVoll' ? 'Speicher voll' : 'Das hat nicht geklappt', fehlertext(e))
    return null
  } finally { arbeit.setze(null) }
}

export function Ebenen() {
  const f = fragen.nutze(), m = meldungen.nutze(), a = arbeit.nutze()
  const antworte = (b: boolean) => { f!.antwort(b); fragen.setze(null) }
  return (
    <>
      {a && (
        <Dialog titel={a.titel}>
          <progress max={a.f.gesamt || 1} value={a.f.gesamt ? a.f.fertig : undefined} />
          <p className="leise" aria-live="polite">{a.f.gesamt ? `${a.f.fertig} von ${a.f.gesamt} · ` : ''}{a.f.text}</p>
          <p className="klein leise">Lass die App geöffnet, bis alles fertig ist.</p>
          <Knopf disabled={a.bricht} onClick={a.abbrechen}>{a.bricht ? 'Wird abgebrochen …' : 'Abbrechen'}</Knopf>
        </Dialog>
      )}
      {f && (
        <Dialog titel={f.titel}>
          <p style={{ whiteSpace: 'pre-line' }}>{f.text}</p>
          <div className="reihe">
            <Knopf art={f.gefahr ? 'gefahr' : 'haupt'} onClick={() => antworte(true)}>{f.ja}</Knopf>
            {f.nein && <Knopf onClick={() => antworte(false)}>{f.nein}</Knopf>}
          </div>
        </Dialog>
      )}
      {m && <div className="meldung" role="status">{m.text}</div>}
    </>
  )
}

/* ---------- Bilder ---------- */
/** Kleiner Zwischenspeicher für Bild-URLs, alte werden wieder freigegeben */
class Bildlager {
  private lager = new Map<string, Promise<string | null>>()
  constructor(private art: Bildart, private max: number) {}
  vergiss(id: string) {
    const u = this.lager.get(id)
    this.lager.delete(id)
    void u?.then((x) => x && setTimeout(() => URL.revokeObjectURL(x), 10_000))
  }
  url(id: string) {
    let p = this.lager.get(id)
    if (p) this.lager.delete(id)
    else p = holeBild(this.art, id).then((b) => (b ? URL.createObjectURL(b) : null)).catch(() => { this.lager.delete(id); return null })
    this.lager.set(id, p)
    if (this.lager.size > this.max) {
      const [alt, u] = this.lager.entries().next().value!
      this.lager.delete(alt)
      void u.then((x) => x && setTimeout(() => URL.revokeObjectURL(x), 10_000))
    }
    return p
  }
}
const lager = { miniaturen: new Bildlager('miniaturen', 800), vorschauen: new Bildlager('vorschauen', 30) }
export type Schauart = keyof typeof lager
export const bildUrl = (art: Schauart, id: string) => lager[art].url(id)

export function Bild({ id, art = 'miniaturen', style }: { id: string; art?: Schauart; style?: React.CSSProperties }) {
  const [url, setUrl] = useState<{ id: string; u: string | null } | null>(null)
  const stand = bildstand.nutze()
  useEffect(() => {
    let aktiv = true
    void bildUrl(art, id).then((u) => aktiv && setUrl({ id, u }))
    return () => { aktiv = false }
  }, [id, art, stand])
  return url?.u && url.id === id ? <img src={url.u} alt="" draggable={false} style={style} decoding="async" /> : null
}

const geladen = { miniaturen: new Map<string, Promise<HTMLImageElement | null>>(), vorschauen: new Map<string, Promise<HTMLImageElement | null>>() }
/** Zählt hoch, wenn ein Foto bearbeitet wurde, damit alle Ansichten es neu laden */
const bildstand = speicher(0)
export function bildNeu(id: string) {
  for (const a of ['miniaturen', 'vorschauen'] as const) { lager[a].vergiss(id); geladen[a].delete(id) }
  bildstand.setze(bildstand.lies() + 1)
}
function ladeElement(art: Schauart, id: string) {
  const m = geladen[art]
  let p = m.get(id)
  if (p) m.delete(id)
  else p = bildUrl(art, id).then(async (u) => {
    if (!u) return null
    const i = new Image()
    i.src = u
    try { await i.decode() } catch { m.delete(id); return null }
    return i
  })
  m.set(id, p)
  if (m.size > (art === 'vorschauen' ? 16 : 300)) m.delete(m.keys().next().value!)
  return p
}

/** Zeichnet eine Buchseite mit derselben Funktion wie der Export, nur mit Vorschaubildern. */
export function SeitenCanvas({ bild, breite, art }: { bild: Seitenbild; breite: number; art: Schauart }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const stand = bildstand.nutze()
  const [sichtbar, setSichtbar] = useState(art === 'vorschauen')
  useEffect(() => {
    if (sichtbar) return
    const o = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) setSichtbar(true) }, { rootMargin: '300px' })
    o.observe(ref.current!)
    return () => o.disconnect()
  }, [sichtbar])
  useEffect(() => {
    if (!sichtbar || breite < 1) return
    let aktiv = true
    void (async () => {
      const ids = bild.elemente.flatMap((e) => (e.art === 'foto' && e.fotoId ? [e.fotoId] : []))
      const bilder = new Map<string, Bildquelle | null>()
      await Promise.all(ids.map(async (id) => {
        const i = await ladeElement(art, id)
        bilder.set(id, i && { bild: i, breite: i.naturalWidth, hoehe: i.naturalHeight })
      }))
      const c = ref.current
      if (!aktiv || !c) return
      const px = (breite * Math.min(devicePixelRatio || 1, 2)) / bild.breite
      c.width = Math.round(bild.breite * px)
      c.height = Math.round(bild.hoehe * px)
      await zeichneSeite(c.getContext('2d')!, bild, px, 0, 0, (id) => bilder.get(id) ?? null, { platzhalter: true, abgebrochen: () => !aktiv })
    })()
    return () => { aktiv = false }
  }, [bild, breite, art, sichtbar, stand])
  return <canvas ref={ref} />
}

/** Misst die Größe eines Elements laufend mit */
export function useGroesse<T extends HTMLElement>() {
  const [g, setG] = useState({ b: 0, h: 0 })
  // Als Funktion, damit auch später erscheinende Elemente gemessen werden
  const ref = useCallback((el: T | null) => {
    if (!el) return
    const o = new ResizeObserver(() => setG({ b: el.clientWidth, h: el.clientHeight }))
    o.observe(el)
    return () => o.disconnect()
  }, [])
  return [ref, g] as const
}

/** Ein Finger schiebt, zwei Finger zoomen. Liefert Änderungen, den Zustand hält der Aufrufer. */
export function useGesten(bewegt: (g: { dx: number; dy: number; faktor: number; x: number; y: number; el: HTMLElement }) => void) {
  const finger = useRef(new Map<number, { x: number; y: number }>())
  const los = (e: React.PointerEvent) => { finger.current.delete(e.pointerId) }
  return {
    onPointerDown(e: React.PointerEvent<HTMLElement>) {
      e.currentTarget.setPointerCapture(e.pointerId)
      finger.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    },
    onPointerMove(e: React.PointerEvent<HTMLElement>) {
      const f = finger.current
      if (!f.has(e.pointerId)) return
      const lage = () => {
        const p = [...f.values()].slice(0, 2)
        const x = p.reduce((s, q) => s + q.x, 0) / p.length, y = p.reduce((s, q) => s + q.y, 0) / p.length
        return { x, y, d: p.length > 1 ? Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) : 0 }
      }
      const vor = lage()
      f.set(e.pointerId, { x: e.clientX, y: e.clientY })
      const nach = lage()
      const r = e.currentTarget.getBoundingClientRect()
      bewegt({ dx: nach.x - vor.x, dy: nach.y - vor.y, faktor: vor.d > 10 ? nach.d / vor.d : 1, x: nach.x - r.left, y: nach.y - r.top, el: e.currentTarget })
    },
    onPointerUp: los, onPointerCancel: los, onLostPointerCapture: los,
  }
}

/** Kopiert Text; ohne Zwischenablage-Recht wird er zum Markieren gezeigt */
export async function kopiere(text: string) {
  try { await navigator.clipboard.writeText(text); melde('Kopiert') } catch { void sage('Text zum Kopieren', text) }
}

export async function teile(dateien: File[]): Promise<boolean> {
  if (!navigator.canShare?.({ files: dateien })) return false
  try { await navigator.share({ files: dateien }) } catch (e) { if ((e as Error).name !== 'AbortError') return false }
  return true
}

export function lade(blob: Blob, name: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 120_000)
}

export const mb = (n: number) => (n >= 1e9 ? `${(n / 1e9).toFixed(1).replace('.', ',')} GB` : `${Math.max(1, Math.round(n / 1e6))} MB`)
