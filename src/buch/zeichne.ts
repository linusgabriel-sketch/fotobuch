import { helligkeit, noetigesSchwarz, type Rgb } from '../logik/farbe'
import { quellbereich } from '../logik/dpi'
import type { Element, Seitenbild } from './seite'

export interface Bildquelle { bild: CanvasImageSource; breite: number; hoehe: number }
export type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

/**
 * Zeichnet eine Seite. (x0, y0) ist die linke obere Ecke des Endmaßes in Pixeln.
 * Wird für Vorschau UND Export benutzt, nur Maßstab und Bildquelle unterscheiden sich.
 */
export async function zeichneSeite(
  ctx: Ctx, s: Seitenbild, pxProMm: number, x0: number, y0: number,
  hole: (fotoId: string) => Promise<Bildquelle | null> | Bildquelle | null,
  opt: { platzhalter: boolean; nachFoto?: (fotoId: string) => void; abgebrochen?: () => boolean },
) {
  ctx.fillStyle = s.grund
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height)
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  for (const e of s.elemente) {
    if (e.art === 'text') {
      // Immer 100px-Schrift skalieren: so stimmen die Laufweiten in jeder Auflösung mit der Messung überein
      ctx.save()
      ctx.translate(x0 + e.x * pxProMm, y0 + e.y * pxProMm)
      if (e.hoch) ctx.rotate(-Math.PI / 2)
      const f = (e.mm * pxProMm) / 100
      ctx.scale(f, f)
      ctx.font = `${e.gewicht} 100px "${s.familien[e.schrift]}", sans-serif`
      ctx.fillStyle = e.farbe
      ctx.textAlign = e.ausrichtung === 'mitte' ? 'center' : e.ausrichtung === 'rechts' ? 'right' : 'left'
      ctx.textBaseline = 'alphabetic'
      ctx.fillText(e.text, 0, 0)
      ctx.restore()
      continue
    }
    const x = x0 + e.r.x * pxProMm, y = y0 + e.r.y * pxProMm, b = e.r.b * pxProMm, h = e.r.h * pxProMm
    // Beim Cover liegt jede Hälfte auf einem eigenen Canvas
    if (x >= ctx.canvas.width || x + b <= 0) continue
    if (e.art === 'flaeche') { ctx.fillStyle = e.farbe; ctx.fillRect(x, y, b, h); continue }
    if (e.art === 'verlauf') { zeichneVerlauf(ctx, e, pxProMm, x0, y0); continue }
    if (!e.fotoId) {
      if (opt.platzhalter) { ctx.fillStyle = s.platzhalter; ctx.fillRect(x, y, b, h) }
      continue
    }
    const q = await hole(e.fotoId)
    if (opt.abgebrochen?.()) return
    if (q) {
      const z = quellbereich(q.breite, q.hoehe, e.r.b / e.r.h, e.ausschnitt)
      ctx.drawImage(q.bild, z.sx, z.sy, z.sb, z.sh, x, y, b, h)
    } else if (opt.platzhalter) { ctx.fillStyle = s.platzhalter; ctx.fillRect(x, y, b, h) }
    opt.nachFoto?.(e.fotoId)
  }
}

const RASTER = 48

/** Misst die hellste Stelle hinter der Schrift und dunkelt nur so weit ab, bis der Kontrast stimmt. */
function zeichneVerlauf(ctx: Ctx, e: Extract<Element, { art: 'verlauf' }>, px: number, x0: number, y0: number) {
  const klein = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(RASTER, RASTER) : Object.assign(document.createElement('canvas'), { width: RASTER, height: RASTER })
  const k = klein.getContext('2d', { willReadFrequently: true }) as Ctx
  k.imageSmoothingQuality = 'high'
  const t = e.text
  k.drawImage(ctx.canvas, x0 + t.x * px, y0 + t.y * px, t.b * px, t.h * px, 0, 0, RASTER, RASTER)
  const d = k.getImageData(0, 0, RASTER, RASTER).data
  let hell: Rgb = [0, 0, 0]
  for (let i = 0; i < d.length; i += 4) {
    const c: Rgb = [d[i], d[i + 1], d[i + 2]]
    if (helligkeit(c) > helligkeit(hell)) hell = c
  }
  const noetig = noetigesSchwarz(hell, e.kontrast)
  if (!noetig) return
  const a = Math.min(1, noetig + 0.05)
  const oben = y0 + e.r.y * px, voll = y0 + (t.y + t.h) * px, ende = voll + e.auslauf * px
  const g = ctx.createLinearGradient(0, oben, 0, ende)
  const ab = (voll - oben) / (ende - oben)
  g.addColorStop(0, `rgba(0,0,0,${a})`)
  // Weicher Auslauf ohne sichtbare Kante
  for (let i = 0; i <= 10; i++) g.addColorStop(ab + (1 - ab) * (i / 10), `rgba(0,0,0,${(a * (1 + Math.cos((Math.PI * i) / 10))) / 2})`)
  ctx.fillStyle = g
  ctx.fillRect(x0 + e.r.x * px, oben, e.r.b * px, ende - oben)
}
