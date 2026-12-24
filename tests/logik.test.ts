import { describe, expect, it } from 'vitest'
import { FORMATE } from '../src/konfig/formate'
import { dpiStufe, effektiveDpi, quellbereich } from '../src/logik/dpi'
import { gruppen, ortsvorschlaege, sortiert, ueberschriftenJeFoto } from '../src/logik/fotos'
import { ampel, begrenze, rahmen, seitenzahlGueltig, vorschlagSeiten } from '../src/logik/seitenzahl'
import { exifZeit, zeitraumImBuch, zeitraumText } from '../src/logik/zeit'
import { bandfarben, ausHex, ausHsl, abdunkeln, kontrastZuWeiss, noetigesSchwarz } from '../src/logik/farbe'
import { titelText } from '../src/buch/seite'
import { MITTE } from '../src/modell/typen'
import { band, foto, urlaub } from './hilfen'

const F = FORMATE.a4hoch

describe('Sortierung', () => {
  it('nach Zeit, Sekundenbruchteil, Name; ohne Datum ans Ende', () => {
    const t = '2026-07-01T10:00:00'
    const l = [foto('z'), foto('b10', { aufnahme: t, name: 'IMG_10' }), foto('b9', { aufnahme: t, name: 'IMG_9' }), foto('s2', { aufnahme: t, subsek: '50' }), foto('s1', { aufnahme: t, subsek: '123' }), foto('a', { aufnahme: '2026-06-30T23:59:59' })]
    expect(sortiert(l).map((f) => f.id)).toEqual(['a', 'b9', 'b10', 's1', 's2', 'z'])
  })
  it('EXIF-Zeit: ungültige Werte werden nie zu einem Datum', () => {
    expect(exifZeit('2026:07:12 14:03:11')).toBe('2026-07-12T14:03:11')
    for (const x of ['0000:00:00 00:00:00', '2026:02:31 10:00:00', '', undefined, 5, '    :  :     :  :  ']) expect(exifZeit(x)).toBeNull()
  })
  it('Gruppen bis 60 Sekunden Abstand', () => {
    const l = ['10:00:00', '10:00:50', '10:01:50', '10:02:51'].map((z, i) => foto('f' + i, { aufnahme: '2026-07-01T' + z }))
    expect(gruppen([...l, foto('o1'), foto('o2')]).map((g) => g.length)).toEqual([3, 1, 1, 1])
  })
  it('Ortswechsel und Überschriften', () => {
    const l = [[38.7, -9.1], [38.71, -9.12], [37.1, -8.2]].map(([lat, lon], i) => foto('f' + i, { lat, lon, aufnahme: `2026-07-0${i + 1}T10:00:00` }))
    expect(ortsvorschlaege(l).map((v) => v.fotoId)).toEqual(['f2'])
    const u = urlaub('u1', { abschnitte: [{ id: 'a', titel: 'Faro', abFotoId: 'f1' }] })
    expect([...ueberschriftenJeFoto(u, l, new Set(['f0', 'f2']))]).toEqual([['f2', 'Faro']])
  })
  it('Zeitraum', () => {
    expect(zeitraumText('2026-07-03', '2026-07-17', [])).toBe('3. bis 17. Juli 2026')
    expect(zeitraumText('2026-06-28', '2026-07-05', [])).toBe('28. Juni bis 5. Juli 2026')
    expect(zeitraumText(null, null, ['2026-12-30T10:00:00', '2027-01-02T10:00:00'])).toBe('30. Dezember 2026 bis 2. Januar 2027')
    expect(zeitraumText(null, null, [])).toBe('')
  })
})

describe('Seitenzahl', () => {
  it('Grenzen und Schritt', () => {
    expect([22, 24, 25, 26, 152, 154].map((n) => seitenzahlGueltig(n, F))).toEqual([false, true, false, true, true, false])
    expect([begrenze(5, F), begrenze(25.2, F), begrenze(999, F)]).toEqual([24, 26, 152])
    expect([vorschlagSeiten(0, F), vorschlagSeiten(100, F), vorschlagSeiten(5000, F)]).toEqual([24, 50, 152])
  })
  it('Rahmen aus der Faustregel', () => {
    expect(rahmen(24)).toEqual({ min: 29, ideal: 48, max: 76 })
    expect(rahmen(100)).toEqual({ min: 120, ideal: 200, max: 320 })
  })
  it('Ampel nennt, was hilft', () => {
    expect(ampel(50, 24, F).farbe).toBe('gruen')
    expect(ampel(10, 24, F)).toEqual({ farbe: 'rot', rat: '19 Fotos mehr' })
    expect(ampel(43, 40, F)).toEqual({ farbe: 'gelb', rat: '5 Fotos mehr oder 6 Seiten weniger' })
    expect(ampel(80, 24, F)).toEqual({ farbe: 'gelb', rat: '4 Fotos weniger oder 2 Seiten mehr' })
    // Der Rat muss stimmen
    for (let n = 1; n < 500; n += 7) for (const s of [24, 40, 100, 152]) {
      const m = /(\d+) Fotos? (mehr|weniger)/.exec(ampel(n, s, F).rat)
      if (m) expect(ampel(n + (m[2] === 'mehr' ? 1 : -1) * +m[1], s, F).farbe).toBe('gruen')
    }
  })
})

describe('dpi', () => {
  it('aus Originalpixeln, Ausschnitt und Druckgröße', () => {
    expect(effektiveDpi(3000, 2000, { b: 254, h: 254 * (2 / 3) }, MITTE)).toBeCloseTo(300)
    expect(effektiveDpi(3000, 2000, { b: 254, h: 254 * (2 / 3) }, { ...MITTE, zoom: 2 })).toBeCloseTo(150)
    // Hochformatplatz schneidet das Querfoto: nur die Höhe zählt
    expect(effektiveDpi(4032, 3024, { b: 218, h: 281 }, MITTE)).toBeCloseTo(3024 / (281 / 25.4))
    expect([149, 150, 199, 200].map(dpiStufe)).toEqual(['rot', 'gelb', 'gelb', 'gut'])
  })
  it('Ausschnitt bleibt immer im Bild', () => {
    for (const x of [-1, 0, 0.3, 1, 2]) for (const zoom of [1, 1.7, 4]) for (const f of [0.5, 1, 3]) {
      const q = quellbereich(4000, 3000, f, { x, y: x, zoom })
      expect(q.sx).toBeGreaterThanOrEqual(0); expect(q.sx + q.sb).toBeLessThanOrEqual(4000.001)
      expect(q.sy).toBeGreaterThanOrEqual(0); expect(q.sy + q.sh).toBeLessThanOrEqual(3000.001)
    }
  })
})

it('Titel und Jahr, Jahr nicht doppelt; Zeitraum im Buch ohne Jahr', () => {
  expect(titelText(band())).toBe('Portugal 2026')
  expect(titelText(band({ titel: 'Portugal 2026' }))).toBe('Portugal 2026')
  expect(zeitraumImBuch('2026-06-03', '2026-06-07', [])).toBe('3. bis 7. Juni')
  expect(zeitraumImBuch('2026-12-30', '2027-01-02', [])).toBe('30. Dezember 2026 bis 2. Januar 2027')
})

describe('Farben', () => {
  const pixel = (...hex: string[]) => hex.flatMap((h) => Array.from({ length: 100 }, () => [...ausHex(h), 255])).flat()
  it('drei verschiedene satte Farben, auf denen weiße Schrift lesbar ist', () => {
    for (const p of [pixel('#ffd23c', '#19a0b4', '#e0e0e0'), pixel('#888888', '#f4f4f4'), pixel('#ffffff'), pixel('#c23a2a', '#c83c2c', '#88b0ff')]) {
      const f = bandfarben(p)
      expect(new Set(f).size).toBe(3)
      for (const x of f) {
        expect(kontrastZuWeiss(ausHex(x))).toBeGreaterThanOrEqual(4.5)
        const c = ausHex(x); expect(Math.max(...c) - Math.min(...c)).toBeGreaterThan(60)
      }
    }
  })
  it('Abdunkeln nur so weit wie nötig', () => {
    expect(abdunkeln('#006b7a')).toBe('#006b7a')
    expect(kontrastZuWeiss(ausHex(abdunkeln(ausHsl(50, 1, 0.5))))).toBeCloseTo(4.5, 0)
    expect(noetigesSchwarz([30, 60, 90], 3)).toBe(0)
    const a = noetigesSchwarz([255, 255, 255], 3)
    expect(kontrastZuWeiss([255 * (1 - a), 255 * (1 - a), 255 * (1 - a)])).toBeGreaterThanOrEqual(3)
    expect(a).toBeLessThan(0.5)
  })
})
