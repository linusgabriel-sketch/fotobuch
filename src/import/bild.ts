import { exifBlock } from '../export/exif'
import { JpegSchreiber } from '../export/jpeg'
import { fuellfaktor, gedreht } from '../logik/bearbeitung'
import type { Bearbeitung } from '../modell/typen'

type Flaeche = OffscreenCanvas | HTMLCanvasElement
type Ctx2d = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D

export function neueFlaeche(b: number, h: number, lesen = false): { c: Flaeche; ctx: Ctx2d } {
  let c: Flaeche
  if (typeof OffscreenCanvas !== 'undefined') c = new OffscreenCanvas(b, h)
  else if (typeof document !== 'undefined') { c = document.createElement('canvas'); c.width = b; c.height = h }
  else throw new Ungeeignet('Kein Canvas im Hintergrund')
  const ctx = c.getContext('2d', { alpha: false, willReadFrequently: lesen }) as Ctx2d | null
  if (!ctx) throw new Ungeeignet('Kein Canvas im Hintergrund')
  return { c, ctx }
}

/** Der Hintergrund-Worker kann das nicht: Auftrag im Hauptprogramm wiederholen */
export class Ungeeignet extends Error { name = 'Ungeeignet' }
export class Bildfehler extends Error { name = 'Bildfehler' }

export interface GeladenesBild { bild: CanvasImageSource; breite: number; hoehe: number; frei(): void }

let drehtSelbst: Promise<boolean> | null = null
/** Beachtet createImageBitmap die EXIF-Drehung? Einmal mit einem Mini-Testbild prüfen. */
function browserDreht() {
  drehtSelbst ??= (async () => {
    const j = new JpegSchreiber(16, 8, 80, 72, exifBlock({ dpi: 72, drehung: 6 }))
    j.blockzeile(new Uint8ClampedArray(16 * 8 * 4).fill(128))
    const b = await createImageBitmap(new Blob(j.fertig(), { type: 'image/jpeg' }))
    const ok = b.width === 8
    b.close()
    return ok
  })()
  return drehtSelbst
}

/** Lädt ein Original in voller Auflösung, richtig herum. Danach unbedingt frei() aufrufen. */
export async function ladeBild(blob: Blob, drehung = 1): Promise<GeladenesBild> {
  let b: ImageBitmap | null = null
  let gedreht = true
  try {
    if (typeof createImageBitmap === 'undefined') throw new Error('fehlt')
    gedreht = await browserDreht()
    b = await createImageBitmap(blob)
  } catch {
    if (typeof document === 'undefined') throw new Ungeeignet('Bild im Hintergrund nicht lesbar')
    return ladeUeberElement(blob)
  }
  const bild = b
  if (gedreht || drehung < 2 || blob.type !== 'image/jpeg') return { bild, breite: bild.width, hoehe: bild.height, frei: () => bild.close() }
  // Ältere Browser: selbst drehen, dabei die Canvas-Grenze von Safari einhalten
  const quer = drehung >= 5
  const [b0, h0] = quer ? [bild.height, bild.width] : [bild.width, bild.height]
  const f = Math.min(1, Math.sqrt(16_000_000 / (b0 * h0)))
  const { c, ctx } = neueFlaeche(Math.round(b0 * f), Math.round(h0 * f))
  const m: Record<number, [number, number, number, number, number, number]> = {
    2: [-1, 0, 0, 1, b0, 0], 3: [-1, 0, 0, -1, b0, h0], 4: [1, 0, 0, -1, 0, h0], 5: [0, 1, 1, 0, 0, 0],
    6: [0, 1, -1, 0, b0, 0], 7: [0, -1, -1, 0, b0, h0], 8: [0, -1, 1, 0, 0, h0],
  }
  ctx.scale(f, f)
  ctx.transform(...m[drehung])
  ctx.drawImage(bild, 0, 0)
  bild.close()
  return { bild: c, breite: c.width, hoehe: c.height, frei: () => { c.width = c.height = 1 } }
}

async function ladeUeberElement(blob: Blob): Promise<GeladenesBild> {
  const url = URL.createObjectURL(blob)
  const img = new Image()
  img.src = url
  try { await img.decode() } catch { URL.revokeObjectURL(url); throw new Bildfehler('Dieses Bild kann der Browser nicht lesen') }
  return { bild: img, breite: img.naturalWidth, hoehe: img.naturalHeight, frei: () => { URL.revokeObjectURL(url); img.src = '' } }
}

/** Dreht und schneidet ein geladenes Bild. Gibt die Vorlage danach frei. */
export function wendeAn(q: GeladenesBild, b: Bearbeitung | null | undefined): GeladenesBild {
  if (!b) return q
  try {
    const { breite: B, hoehe: H } = gedreht(q.breite, q.hoehe, b.drehung)
    const s = fuellfaktor(B, H, b.winkel), { schnitt } = b
    const zb = (B * schnitt.b) / s, zh = (H * schnitt.h) / s
    // Canvas-Grenze von Safari einhalten; das reicht auch für eine ganze Seite in 300 dpi
    const f = Math.min(1, Math.sqrt(16_000_000 / (zb * zh)))
    const { c, ctx } = neueFlaeche(Math.max(1, Math.round(zb * f)), Math.max(1, Math.round(zh * f)))
    ctx.imageSmoothingQuality = 'high'
    ctx.scale(c.width / (B * schnitt.b), c.height / (H * schnitt.h))
    ctx.translate(B / 2 - schnitt.x * B, H / 2 - schnitt.y * H)
    ctx.rotate(((b.drehung + b.winkel) * Math.PI) / 180)
    ctx.scale(s, s)
    ctx.drawImage(q.bild, -q.breite / 2, -q.hoehe / 2, q.breite, q.hoehe)
    return { bild: c, breite: c.width, hoehe: c.height, frei: () => { c.width = c.height = 1 } }
  } finally { q.frei() }
}

/** Verkleinerte JPG-Fassung */
export async function verkleinere(q: { bild: CanvasImageSource; breite: number; hoehe: number }, kante: number, guete: number): Promise<Blob> {
  const f = Math.min(1, kante / Math.max(q.breite, q.hoehe))
  const { c, ctx } = neueFlaeche(Math.max(1, Math.round(q.breite * f)), Math.max(1, Math.round(q.hoehe * f)))
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(q.bild, 0, 0, c.width, c.height)
  const blob = 'convertToBlob' in c
    ? await c.convertToBlob({ type: 'image/jpeg', quality: guete })
    : await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', guete))
  c.width = c.height = 1
  if (!blob?.size) throw new Bildfehler('Vorschau konnte nicht erstellt werden')
  return blob
}
