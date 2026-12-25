import { describe, expect, it } from 'vitest'
import { ergaenze } from '../src/daten/altbestand'
import { dreheLinks, dreheRechts, ergebnismasse, fuellfaktor, istUnbearbeitet, UNBEARBEITET, zieheSchnitt } from '../src/logik/bearbeitung'
import { gruppen, sortiert } from '../src/logik/fotos'
import { orteNachDatum, ortJeFoto, verschiebe, type Ablage } from '../src/logik/reihenfolge'
import { verschiebeZeit } from '../src/logik/zeit'
import type { FormatId } from '../src/konfig/formate'
import type { Band, Foto, Urlaub } from '../src/modell/typen'
import { band, foto, urlaub, zufall } from './hilfen'

const ids = (l: Foto[]) => sortiert(l).map((f) => f.id).join('')
const reihe = (n: string, zeit = (i: number): string | null => `2026-07-01T10:${String(i).padStart(2, '0')}:00`) => [...n].map((id, i) => foto(id, { aufnahme: zeit(i) }))
const lege = (u: Urlaub, l: Foto[], id: string, ziel: Ablage) => {
  const e = verschiebe(u, l, id, ziel)
  return e ? { u: { ...u, abschnitte: e.abschnitte }, l: l.map((f) => (e.raenge.has(f.id) ? { ...f, rang: e.raenge.get(f.id)! } : f)), e } : { u, l, e }
}
/** "ab|cd": vor c beginnt ein Ort */
const bild = (u: Urlaub, l: Foto[]) => { const o = ortJeFoto(u, sortiert(l)); return sortiert(l).map((f) => (o.has(f.id) ? '|' : '') + f.id).join('') }

describe('Reihenfolge von Hand', () => {
  it('verschiebt genau ein Foto, die Aufnahmezeit bleibt', () => {
    const r = lege(urlaub('u1'), reihe('abcde'), 'e', { fotoId: 'b', seite: 'vor' })
    expect(ids(r.l)).toBe('aebcd')
    expect(r.e!.raenge.size).toBe(1)
    expect(r.l.find((f) => f.id === 'e')!.aufnahme).toBe('2026-07-01T10:04:00')
    expect(ids(lege(urlaub('u1'), reihe('abc'), 'c', { fotoId: 'a', seite: 'vor' }).l)).toBe('cab')
    expect(ids(lege(urlaub('u1'), reihe('abc'), 'a', { fotoId: 'c', seite: 'nach' }).l)).toBe('bca')
  })
  it('auch bei gleicher Zeit, ohne Datum und nach sehr vielen Schritten', () => {
    for (const zeit of [() => '2026-07-01T10:00:00', () => null, (i: number) => (i < 3 ? '2026-07-01T10:00:00' : null), undefined]) {
      let l = reihe('abcdefgh', zeit), soll = [...'abcdefgh']
      const r = zufall(3)
      for (let n = 0; n < 400; n++) {
        const id = soll[Math.floor(r() * 8)], z = soll[Math.floor(r() * 8)], seite = r() < 0.5 ? 'vor' as const : 'nach' as const
        if (id === z) continue
        l = lege(urlaub('u1'), l, id, { fotoId: z, seite }).l
        soll = soll.filter((x) => x !== id)
        soll.splice(soll.indexOf(z) + (seite === 'nach' ? 1 : 0), 0, id)
        expect(ids(l)).toBe(soll.join(''))
      }
    }
  })
  it('immer wieder in dieselbe Lücke', () => {
    let l = reihe('abcd')
    for (let n = 0; n < 300; n++) { l = lege(urlaub('u1'), l, n % 2 ? 'c' : 'd', { fotoId: 'a', seite: 'nach' }).l; expect(ids(l)).toBe(n % 2 ? 'acdb' : n ? 'adcb' : 'adbc') }
  })
  it('Orte bleiben an ihrer Stelle', () => {
    const u = urlaub('u1', { abschnitte: [{ id: 'x', titel: 'Lagos', abFotoId: 'c' }, { id: 'y', titel: 'Faro', abFotoId: 'e' }] }), l = reihe('abcdef')
    const t = (id: string, fotoId: string, seite: 'vor' | 'nach') => { const r = lege(u, l, id, { fotoId, seite }); return bild(r.u, r.l) }
    expect(bild(u, l)).toBe('ab|cd|ef')
    expect(t('c', 'a', 'vor')).toBe('cab|d|ef')
    expect(t('c', 'd', 'nach')).toBe('ab|dc|ef')
    expect(t('c', 'd', 'vor')).toBe('ab|cd|ef')
    expect(t('c', 'b', 'nach')).toBe('abc|d|ef')
    expect(t('b', 'c', 'vor')).toBe('a|bcd|ef')
    expect(t('f', 'c', 'vor')).toBe('ab|fcd|e')
    expect(t('f', 'b', 'nach')).toBe('abf|cd|e')
    const allein = lege(urlaub('u1', { abschnitte: [{ id: 'x', titel: 'Lagos', abFotoId: 'f' }] }), l, 'f', { fotoId: 'b', seite: 'nach' })
    expect(allein.e!.entfernterOrt).toBe('Lagos'); expect(bild(allein.u, allein.l)).toBe('abfcde')
  })
  it('neues Datum: der Ort wandert nur mit, wenn er noch passt', () => {
    const u = urlaub('u1', { abschnitte: [{ id: 'x', titel: 'Lagos', abFotoId: 'c' }] }), l = reihe('abcd')
    const mit = (z: string) => l.map((f) => (f.id === 'c' ? { ...f, aufnahme: z } : f))
    expect(orteNachDatum(u, l, mit('2025-07-01T10:00:00'), new Set('c'))[0].abFotoId).toBe('d')
    expect(orteNachDatum(u, l, mit('2026-07-01T10:02:30'), new Set('c'))[0].abFotoId).toBe('c')
    expect(verschiebeZeit('2025-12-31T23:59:30', 60)).toBe('2026-01-01T00:00:30')
  })
  it('weit auseinander aufgenommene Nachbarn bilden keine Gruppe', () => {
    expect(gruppen([foto('b', { aufnahme: '2026-07-09T10:00:00' }), foto('a', { aufnahme: '2026-07-01T10:00:00' })]).length).toBe(2)
  })
})

describe('Drehen und Zuschneiden', () => {
  const roh = { breite: 4000, hoehe: 3000 }
  it('viermal drehen ergibt das Original, links hebt rechts auf', () => {
    const b = { ...UNBEARBEITET, schnitt: { x: 0.1, y: 0.2, b: 0.5, h: 0.3 } }
    let v = b; for (let i = 0; i < 4; i++) v = dreheRechts(v)
    const zurueck = dreheLinks(dreheRechts(b))
    for (const x of [v, zurueck]) { expect(x.drehung).toBe(0); for (const k of ['x', 'y', 'b', 'h'] as const) expect(x.schnitt[k]).toBeCloseTo(b.schnitt[k]) }
    expect(ergebnismasse(roh, dreheRechts(UNBEARBEITET))).toEqual({ breite: 3000, hoehe: 4000 })
    expect(ergebnismasse(roh, { ...UNBEARBEITET, schnitt: { x: 0, y: 0, b: 0.5, h: 0.5 } })).toEqual({ breite: 2000, hoehe: 1500 })
  })
  it('Geraderichten lässt keine leeren Ecken', () => {
    for (const w of [-15, -3, 0.5, 15]) {
      const s = fuellfaktor(4000, 3000, w), a = -w * Math.PI / 180
      for (const [x, y] of [[2000, 1500], [-2000, 1500], [2000, -1500]]) {
        expect(Math.abs(x * Math.cos(a) - y * Math.sin(a))).toBeLessThanOrEqual(2000 * s)
        expect(Math.abs(x * Math.sin(a) + y * Math.cos(a))).toBeLessThanOrEqual(1500 * s)
      }
    }
  })
  it('Rahmen bleibt im Bild und wird nie zu klein', () => {
    const r = zufall(9); let s = { x: 0, y: 0, b: 1, h: 1 }
    for (let i = 0; i < 2000; i++) {
      s = zieheSchnitt(s, (['mitte', 'nw', 'n', 'no', 'o', 'so', 's', 'sw', 'w'] as const)[Math.floor(r() * 9)], r() * 2 - 1, r() * 2 - 1)
      expect(Math.min(s.x, s.y)).toBeGreaterThanOrEqual(-1e-9); expect(Math.max(s.x + s.b, s.y + s.h)).toBeLessThanOrEqual(1 + 1e-9); expect(Math.min(s.b, s.h)).toBeGreaterThanOrEqual(0.1 - 1e-9)
    }
    expect(istUnbearbeitet(UNBEARBEITET)).toBe(true)
  })
})

it('Bände in Quer oder Quadrat werden A4 Hoch, alles außer den Seiten bleibt', () => {
  const alt: Band = band({ formatId: 'a4quer' as FormatId, buch: [], seitenWunsch: 30, farbe: '#123456', cover: { ...band().cover, route: 'Lissabon', ruecken: { mm: 8, seiten: 30 } } })
  expect(ergaenze(alt)).toEqual({ ...alt, formatId: 'a4hoch', buch: null, seitenWunsch: null, cover: { ...alt.cover, ruecken: null } })
  expect(ergaenze(band())).toEqual(band())
})
