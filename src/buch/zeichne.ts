import { quellbereich } from '../logik/dpi'
import type { Seitenbild } from './seite'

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
    if (e.art === 'foto') {
      const x = x0 + e.r.x * pxProMm, y = y0 + e.r.y * pxProMm, b = e.r.b * pxProMm, h = e.r.h * pxProMm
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
    } else {
      // Immer 100px-Schrift skalieren: so stimmen die Laufweiten in jeder Auflösung mit der Messung überein
      ctx.save()
      ctx.translate(x0 + e.x * pxProMm, y0 + e.y * pxProMm)
      const f = (e.groesse * pxProMm) / 100
      ctx.scale(f, f)
      ctx.font = `${s.gewichte[e.gewicht]} 100px "${s.familie}", serif`
      ctx.fillStyle = e.farbe
      ctx.textAlign = e.mitte ? 'center' : 'left'
      ctx.textBaseline = 'alphabetic'
      ctx.fillText(e.text, 0, 0)
      ctx.restore()
    }
  }
}
