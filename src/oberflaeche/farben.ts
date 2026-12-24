import { holeBild } from '../daten/db'
import { bandfarben } from '../logik/farbe'

/** Drei kräftige Farben aus einem Foto, gelesen aus der Miniatur */
export async function farbenAusFoto(id: string): Promise<string[]> {
  const blob = await holeBild('miniaturen', id)
  if (!blob) return []
  const bild = new Image()
  bild.src = URL.createObjectURL(blob)
  try {
    await bild.decode()
    const c = document.createElement('canvas')
    c.width = c.height = 80
    const ctx = c.getContext('2d', { willReadFrequently: true })!
    ctx.drawImage(bild, 0, 0, 80, 80)
    return bandfarben(ctx.getImageData(0, 0, 80, 80).data)
  } catch { return [] } finally { URL.revokeObjectURL(bild.src) }
}
