import { useEffect, useRef, useState } from 'react'
import type { Ablage } from '../logik/reihenfolge'
import { Bild } from './bausteine'

const HALTEN_MS = 260

interface Lauf { id: string; start: { x: number; y: number }; x: number; y: number; zeiger: number; art: string; aktiv: boolean; bewegt: boolean; uhr: number; bild: number; ablage: Ablage | null }

/**
 * Fotos verschieben: mit dem Finger kurz halten und ziehen, mit der Maus direkt ziehen.
 * Ohne Halten scrollt der Finger wie gewohnt. Kacheln tragen data-foto, Überschriften data-vor.
 */
export function useZiehen(ablegen: (id: string, a: Ablage) => void) {
  const [zug, setZug] = useState<{ id: string; x: number; y: number; ablage: Ablage | null } | null>(null)
  const lauf = useRef<Lauf | null>(null)
  const kasten = useRef<HTMLDivElement>(null)
  const klickSperre = useRef(false)
  const fertig = useRef(ablegen)
  fertig.current = ablegen

  useEffect(() => {
    const el = kasten.current
    if (!el) return
    const zeige = () => { const l = lauf.current; setZug(l?.aktiv ? { id: l.id, x: l.x, y: l.y, ablage: l.ablage } : null) }
    const suche = (l: Lauf) => {
      const unter = document.elementFromPoint(l.x, l.y)
      const kopf = unter?.closest<HTMLElement>('[data-vor]'), kachel = unter?.closest<HTMLElement>('[data-foto]')
      if (kopf && el.contains(kopf)) l.ablage = kopf.dataset.vor === l.id ? null : { fotoId: kopf.dataset.vor!, seite: 'vor' }
      else if (kachel && el.contains(kachel)) {
        const r = kachel.getBoundingClientRect()
        l.ablage = kachel.dataset.foto === l.id ? null : { fotoId: kachel.dataset.foto!, seite: l.x < r.left + r.width / 2 ? 'vor' : 'nach' }
      }
    }
    // Am oberen und unteren Rand läuft die Seite mit
    const laufe = () => {
      const l = lauf.current
      if (!l?.aktiv) return
      const s = el.closest('.inhalt'), r = s?.getBoundingClientRect()
      if (s && r) {
        const oben = r.top + 90 - l.y, unten = l.y - (r.bottom - 90)
        const weg = oben > 0 ? -Math.min(16, oben / 5) : unten > 0 ? Math.min(16, unten / 5) : 0
        if (weg) { s.scrollBy(0, weg); suche(l); zeige() }
      }
      l.bild = requestAnimationFrame(laufe)
    }
    const los = () => { const l = lauf.current; if (l && !l.aktiv) { l.aktiv = true; zeige(); l.bild = requestAnimationFrame(laufe) } }
    const ende = () => { const l = lauf.current; if (l) { clearTimeout(l.uhr); cancelAnimationFrame(l.bild) } lauf.current = null; zeige() }
    const runter = (e: PointerEvent) => {
      const k = (e.target as HTMLElement).closest<HTMLElement>('[data-foto]')
      if (!k || lauf.current || e.button !== 0) return
      const p = { x: e.clientX, y: e.clientY }
      lauf.current = { id: k.dataset.foto!, start: p, ...p, zeiger: e.pointerId, art: e.pointerType, aktiv: false, bewegt: false, bild: 0, ablage: null, uhr: e.pointerType === 'mouse' ? 0 : window.setTimeout(los, HALTEN_MS) }
    }
    const weiter = (e: PointerEvent) => {
      const l = lauf.current
      if (l?.zeiger !== e.pointerId) return
      l.x = e.clientX; l.y = e.clientY
      const weit = Math.hypot(l.x - l.start.x, l.y - l.start.y) > 8
      if (!l.aktiv) { if (!weit) return; if (l.art !== 'mouse') return ende(); los() }
      if (weit) l.bewegt = true
      if (l.bewegt) suche(l)
      zeige()
    }
    const hoch = (e: PointerEvent) => {
      const l = lauf.current
      if (l?.zeiger !== e.pointerId) return
      const a = l.aktiv && l.bewegt ? l.ablage : null
      if (l.bewegt) { klickSperre.current = true; setTimeout(() => { klickSperre.current = false }, 60) }
      ende()
      if (a) fertig.current(l.id, a)
    }
    const abbruch = (e: PointerEvent) => { if (lauf.current?.zeiger === e.pointerId) ende() }
    const haltFest = (e: Event) => { if (lauf.current?.aktiv) e.preventDefault() }
    const klick = (e: Event) => { if (klickSperre.current) { klickSperre.current = false; e.preventDefault(); e.stopPropagation() } }
    el.addEventListener('pointerdown', runter)
    el.addEventListener('touchmove', haltFest, { passive: false })
    el.addEventListener('contextmenu', haltFest)
    el.addEventListener('click', klick, true)
    addEventListener('pointermove', weiter)
    addEventListener('pointerup', hoch)
    addEventListener('pointercancel', abbruch)
    return () => {
      ende()
      el.removeEventListener('pointerdown', runter)
      el.removeEventListener('touchmove', haltFest)
      el.removeEventListener('contextmenu', haltFest)
      el.removeEventListener('click', klick, true)
      removeEventListener('pointermove', weiter)
      removeEventListener('pointerup', hoch)
      removeEventListener('pointercancel', abbruch)
    }
  }, [])

  const klasse = (id: string) => (zug?.id === id ? 'gezogen' : zug?.ablage?.fotoId === id ? zug.ablage.seite : '')
  const schwebend = zug && <div className="schwebend" style={{ left: zug.x, top: zug.y }}><Bild id={zug.id} /></div>
  return { kasten, klasse, schwebend }
}
