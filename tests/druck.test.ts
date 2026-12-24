import { mkdtempSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import exifr from 'exifr'
import { describe, expect, it } from 'vitest'
import { dm } from '../src/druck/dm'
import { exifBlock } from '../src/export/exif'
import { JpegSchreiber } from '../src/export/jpeg'
import { exportMasse } from '../src/export/masse'
import { baueZip, crc32, leseZip } from '../src/export/zip'
import { DRUCK, FORMATE, rueckenbreite } from '../src/konfig/formate'
import { preisCent, preisText } from '../src/logik/preis'

describe('Exportmaße', () => {
  const einzel = { inhalt: { art: 'seiten' as const, seiten: [1] } }
  const doppel = { inhalt: { art: 'seiten' as const, seiten: [2, 3] } }
  it('A4 Hoch: Doppelseite 5150 x 3319, Einzelseite 2575 x 3319', () => {
    expect(exportMasse(FORMATE.a4hoch, doppel)).toMatchObject({ breite: 5150, hoehe: 3319 })
    expect(exportMasse(FORMATE.a4hoch, einzel)).toMatchObject({ breite: 2575, hoehe: 3319 })
  })
  it('jede Datei bleibt unter 25 Megapixeln, der Falz liegt auf einer Pixelgrenze', () => {
    for (const f of Object.values(FORMATE)) {
      const m = exportMasse(f, doppel)
      expect(m.breite * m.hoehe).toBeLessThan(DRUCK.maxMegapixel * 1e6)
      expect(m.breite / 2).toBe(m.teilBreite)
      expect(m.teilBreite * m.hoehe).toBeLessThan(16_777_216)
    }
  })
})

describe('Cover', () => {
  it('Rückenbreite und Gesamtbild wie am dm-Editor gemessen', () => {
    for (const [n, r, b] of [[24, 7.1, 473.1], [50, 8.9, 474.9], [100, 12.3, 478.3], [152, 15.8, 481.8]]) {
      expect(rueckenbreite(n, FORMATE.a4hoch)).toBe(r)
      const [d] = dm.planeCover(r)
      const m = exportMasse(FORMATE.a4hoch, d)
      expect(Math.abs(m.breite - (b * 300) / 25.4)).toBeLessThanOrEqual(1)
      expect(m.hoehe).toBe(3602)
      expect(m.dpi).toBe(300)
      expect(m.breite * m.hoehe).toBeLessThan(25e6)
      expect(m.teilBreite * m.hoehe).toBeLessThan(16_777_216)
    }
  })
  it('über 25 Megapixel sinkt die Auflösung leicht', () => {
    const gross = { ...FORMATE.a4hoch, buch: { breite: 300, hoehe: 300 } }
    const m = exportMasse(gross, dm.planeCover(10)[0])
    expect(m.breite * m.hoehe).toBeLessThan(25e6)
    expect(m.breite * m.hoehe).toBeGreaterThan(24e6)
  })
  it('Bestellhilfe: erst Seitenzahl, dann Cover, Platzhalter löschen, Innenseiten', () => {
    const t = dm.bestellhilfe({ format: FORMATE.a4hoch, seitenzahl: 50, rueckenMm: 8.9, dateien: 26 }).schritte.map((s) => s.titel)
    const i = ['Zuerst die Seitenzahl einstellen', 'Cover einsetzen', 'Platzhalter „Dein Buchtitel“ löschen', 'Ein Bild pro Doppelseite'].map((x) => t.indexOf(x))
    expect(i[0]).toBeGreaterThanOrEqual(0)
    expect(i).toEqual([...i].sort((a, b) => a - b))
  })
})

describe('Dateiplan dm', () => {
  it('Namen in Buchreihenfolge, jede Seite genau einmal', () => {
    const p = dm.planeInnenseiten(24)
    expect(p.map((d) => d.name).slice(0, 3)).toEqual(['01_Seite-1.jpg', '02_Seite-2-3.jpg', '03_Seite-4-5.jpg'])
    expect(p.at(-1)!.name).toBe('13_Seite-24.jpg')
    for (const n of [24, 26, 100, 152]) {
      const plan = dm.planeInnenseiten(n)
      expect(plan.flatMap((d) => (d.inhalt.art === 'seiten' ? d.inhalt.seiten : []))).toEqual(Array.from({ length: n }, (_, i) => i + 1))
      expect(plan.map((d) => d.name)).toEqual(plan.map((d) => d.name).sort())
    }
  })
})

describe('Preis', () => {
  it('A4 Hoch', () => {
    expect(preisCent(24, FORMATE.a4hoch)).toBe(995)
    expect(preisCent(26, FORMATE.a4hoch)).toBe(1080)
    expect(preisText(100, FORMATE.a4hoch)).toBe('42,25 €')
  })
  it('ungeprüfte Formate zeigen keinen Preis', () => {
    expect(preisText(24, FORMATE.a4quer)).toBe('Preis bei dm prüfen')
    expect(preisText(24, FORMATE.quadrat20)).toBe('Preis bei dm prüfen')
  })
})

function bild(b: number, h: number, exif?: Uint8Array) {
  const j = new JpegSchreiber(b, h, 93, 300, exif)
  for (let y = 0; y < h; y += 8) {
    const n = Math.min(8, h - y), z = new Uint8ClampedArray(b * n * 4)
    for (let r = 0; r < n; r++) for (let x = 0; x < b; x++) z.set([(x * 255) / b, ((y + r) * 255) / h, (x ^ (y + r)) & 64 ? 200 : 30, 255], (r * b + x) * 4)
    j.blockzeile(z)
  }
  return j.fertig()
}

const hatPillow = (() => { try { execFileSync('python3', ['-I', '-c', 'import PIL'], { stdio: 'ignore' }); return true } catch { return false } })()

describe('JPEG, EXIF, ZIP', () => {
  it.skipIf(!hatPillow)('JPEG ist gültig und farbtreu, auch bei krummen Maßen', () => {
    const datei = join(mkdtempSync(join(tmpdir(), 'jpg-')), 'a.jpg')
    writeFileSync(datei, Buffer.concat(bild(101, 75)))
    const aus = execFileSync('python3', ['-I', '-c', `
from PIL import Image
im=Image.open(${JSON.stringify(datei)}); im.load(); im=im.convert('RGB')
m=0
for y in range(75):
  for x in range(101):
    if 1 < x%8 < 6 and 1 < y%8 < 6:
      p=im.getpixel((x,y)); s=(x*255/101,y*255/75,200 if (x^y)&64 else 30); m=max(m,*(abs(a-b) for a,b in zip(p,s)))
print(im.size, Image.open(${JSON.stringify(datei)}).info['dpi'], m<12, m)`]).toString()
    expect(aus).toContain('(101, 75)')
    expect(aus).toContain('300')
    expect(aus).toContain('True')
  })
  it('EXIF trägt Zeit, Auflösung, Drehung und Ort', async () => {
    const jpg = Buffer.concat(bild(16, 16, exifBlock({ zeit: '2026-12-24T18:05:00', dpi: 300, drehung: 6, lat: -8.5, lon: 115.25 })))
    const e = await exifr.parse(jpg, { gps: true, reviveValues: false, translateValues: false })
    expect(e).toMatchObject({ DateTimeOriginal: '2026:12:24 18:05:00', XResolution: 300, Orientation: 6, ColorSpace: 1 })
    expect(e.latitude).toBeCloseTo(-8.5, 4)
    expect(e.longitude).toBeCloseTo(115.25, 4)
  })
  it('ZIP ist für andere Programme lesbar und wieder einlesbar', async () => {
    const d = new TextEncoder().encode('Straße am Meer')
    const zip = baueZip([{ pfad: 'Originale/1 Süden/Foto ä.txt', blob: new Blob([d]), crc: crc32([d]) }, { pfad: 'leer.txt', blob: new Blob([]), crc: 0 }])
    const datei = join(mkdtempSync(join(tmpdir(), 'zip-')), 'a.zip')
    writeFileSync(datei, Buffer.from(await zip.arrayBuffer()))
    const aus = execFileSync('python3', ['-I', '-X', 'utf8', '-c', `import zipfile;z=zipfile.ZipFile(${JSON.stringify(datei)});print(z.testzip(),z.namelist(),z.read(z.namelist()[0]).decode())`]).toString()
    expect(aus).toContain('None')
    expect(aus).toContain('Foto ä.txt')
    expect(aus).toContain('Straße am Meer')
    const [a] = await leseZip(zip)
    expect(await (await a.lese()).text()).toBe('Straße am Meer')
    await expect(leseZip(zip.slice(0, 40))).rejects.toThrow()
  })
})
