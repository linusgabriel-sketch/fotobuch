/** Erzeugt 150 Testbilder mit EXIF in testdaten/: npx tsx tools/testbilder.ts [teil] [teile] */
import { mkdirSync, writeFileSync } from 'node:fs'
import { exifBlock } from '../src/export/exif'
import { JpegSchreiber } from '../src/export/jpeg'

const ZIFFERN = ['757557', '262227', '717477', '717117', '557111', '747117', '747577', '711111', '757577', '757117']
  .map((_, i) => ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001001001001', '111101111101111', '111101111001111'][i])

function bild(nr: number, b: number, h: number, exif?: Uint8Array, drehung = 1) {
  // gespeicherte Pixel liegen bei Drehung 6 auf der Seite
  const [sb, sh] = drehung === 6 ? [h, b] : [b, h]
  const j = new JpegSchreiber(sb, sh, 80, 72, exif)
  const text = String(nr).padStart(3, '0')
  const zelle = Math.floor(Math.min(b, h) / 16)
  const x0 = Math.floor((b - zelle * 11) / 2), y0 = Math.floor((h - zelle * 5) / 2)
  const [r0, g0, b0] = [(nr * 67) % 200 + 30, (nr * 131) % 200 + 30, (nr * 29) % 200 + 30]
  const farbe = (x: number, y: number): [number, number, number] => {
    // Orientierung: roter Balken oben, blauer Balken links; Rand mit Teilstrichen für den Beschnitt
    if (y < h * 0.03) return [220, 30, 30]
    if (x < b * 0.03) return [30, 60, 220]
    const zx = Math.floor((x - x0) / zelle), zy = Math.floor((y - y0) / zelle)
    if (zx >= 0 && zx < 11 && zy >= 0 && zy < 5 && zx % 4 < 3 && ZIFFERN[+text[Math.floor(zx / 4)]][zy * 3 + (zx % 4)] === '1') return [255, 255, 255]
    const v = y / h
    return [r0 * (1 - v * 0.6), g0 * (1 - v * 0.4), b0 + v * 25]
  }
  for (let y = 0; y < sh; y += 8) {
    const n = Math.min(8, sh - y)
    const z = new Uint8ClampedArray(sb * n * 4)
    for (let r = 0; r < n; r++) for (let x = 0; x < sb; x++) {
      const [R, G, B] = drehung === 6 ? farbe(b - 1 - (y + r), x) : farbe(x, y + r)
      const p = (r * sb + x) * 4
      z[p] = R; z[p + 1] = G; z[p + 2] = B
    }
    j.blockzeile(z)
  }
  return Buffer.concat(j.fertig())
}

const [teil = 0, teile = 1] = process.argv.slice(2).map(Number)
const FORMATE = [[2016, 1512], [1512, 2016], [2400, 1600], [1512, 2016], [2016, 1134], [1512, 1512], [4032, 3024], [3024, 4032]]
for (const u of ['urlaub1', 'urlaub2']) mkdirSync(`testdaten/${u}`, { recursive: true })
for (let i = 1; i <= 150; i++) {
  if (i % teile !== teil % teile) continue
  const zweiter = i > 90
  // Reihenfolge der Nummern = Reihenfolge der Zeit; jedes 9. Bild gehört zu einer Serie
  const gross = i % 25 === 0
  const [b, h] = gross ? FORMATE[6 + ((i / 25) % 2)] : i % 40 === 7 ? [640, 480] : FORMATE[(i * 5 + Math.floor(i / 7)) % 6]
  const t = new Date(Date.UTC(2026, zweiter ? 8 : 6, zweiter ? 1 : 3, 8, 0, 0) + (i - (zweiter ? 90 : 0)) * 47 * 60_000 - (i % 9 === 1 ? 46.5 * 60_000 : 0))
  const ohne = [20, 61, 100, 140].includes(i)
  const drehung = h > b && i % 2 ? 6 : 1
  const ort = zweiter ? { lat: 45.44, lon: 12.33 } : i < 45 ? { lat: 38.72, lon: -9.14 } : { lat: 37.09, lon: -8.25 }
  const exif = ohne ? undefined : exifBlock({ zeit: t.toISOString().slice(0, 19), dpi: 72, drehung, ...ort })
  // Dateinamen absichtlich nicht in Zeitfolge
  writeFileSync(`testdaten/${zweiter ? 'urlaub2' : 'urlaub1'}/IMG_${String((i * 37) % 151).padStart(4, '0')}.jpg`, bild(i, b, h, exif, ohne ? 1 : drehung))
}
