import type { Messer } from '../src/buch/text'
import type { Band, Foto, Urlaub } from '../src/modell/typen'
import { MITTE } from '../src/modell/typen'

/** Feste Zeichenbreite, damit die Tests ohne Canvas laufen */
export const messer: Messer = { breite: (t, s) => t.length * (s === 'titel' ? 0.7 : 0.5) }

export const urlaub = (id: string, mehr: Partial<Urlaub> = {}): Urlaub => ({ id, name: 'Urlaub ' + id, von: null, bis: null, abschnitte: [], titelFotoId: null, ...mehr })

export const band = (mehr: Partial<Band> = {}): Band => ({
  id: 'b', nummer: 3, titel: 'Portugal', jahr: 2026, jahrAuto: 2026, formatId: 'a4hoch', designVersion: 1,
  urlaube: [urlaub('u1')], seitenWunsch: null, buch: null, cover: { foto: { fotoId: null, ausschnitt: MITTE }, route: '', ruecken: null }, farbe: '#006b7a', farbeVonHand: false, ortUeberall: false,
  auswahl: { urlaubId: null, fotoId: null, filter: 'alle' }, beschriftenFotoId: null, angelegt: '2026-01-01', geaendert: '2026-01-01', gesichert: null, ...mehr,
})

export const foto = (id: string, mehr: Partial<Foto> = {}): Foto => ({
  id, bandId: 'b', urlaubId: 'u1', name: id + '.jpg', typ: 'image/jpeg', groesse: 1, breite: 4032, hoehe: 3024,
  aufnahme: null, subsek: '', zeitQuelle: null, lat: null, lon: null, hash: id, entscheidung: 'ja', beschriftung: '', ...mehr,
})

/** Reproduzierbarer Zufall */
export function zufall(saat: number) {
  return () => {
    saat = (saat * 1664525 + 1013904223) >>> 0
    return saat / 2 ** 32
  }
}

export function fotos(n: number, urlaubId = 'u1', saat = 1, tag = 1): Foto[] {
  const r = zufall(saat)
  return Array.from({ length: n }, (_, i) => {
    const [breite, hoehe] = [[4032, 3024], [3024, 4032], [6000, 4000], [3024, 4032], [4032, 2268], [3000, 3000]][Math.floor(r() * 6)]
    const min = i * 7
    return foto(`${urlaubId}-${String(i).padStart(3, '0')}`, {
      urlaubId, breite, hoehe,
      aufnahme: `2026-07-${String(tag + Math.floor(min / 1440)).padStart(2, '0')}T${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}:00`,
    })
  })
}
