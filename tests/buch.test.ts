import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { DESIGNS } from '../src/buch/design'
import { v1 } from '../src/buch/design/v1'
import { gestalteCover, gestalteSeite, lageVon } from '../src/buch/seite'
import { umbrechen } from '../src/buch/text'
import { DRUCK, FORMATE, type FormatId } from '../src/konfig/formate'
import { autoLayout } from '../src/logik/autolayout'
import { fuegeTextseiteEin, loescheSeite, schiebe, setzeAusschnitt, tausche, wechsleVorlage } from '../src/logik/bearbeiten'
import { buchkontext } from '../src/logik/kontext'
import { seitenzahlGueltig } from '../src/logik/seitenzahl'
import { sortiert } from '../src/logik/fotos'
import type { Band, Foto, Seite } from '../src/modell/typen'
import { band, fotos, messer, urlaub, zufall } from './hilfen'

const imBuch = (s: Seite[]) => s.flatMap((x) => x.plaetze.flatMap((p) => (p.fotoId ? [p.fotoId] : [])))

/** Regeln, die nach jedem Layout und jeder Bearbeitung gelten müssen */
function pruefeBuch(seiten: Seite[], fs: Foto[], b: Band, chronologisch = true) {
  const format = FORMATE[b.formatId]
  expect([...imBuch(seiten)].sort()).toEqual(fs.map((f) => f.id).sort())
  expect(seiten.length % 2).toBe(0)
  expect(seiten[0].art).toBe('titel')
  expect(seiten.at(-1)!.art).toBe('schluss')
  const folge: string[] = []
  seiten.forEach((s, i) => {
    if (s.art === 'kapitel') expect(lageVon(i + 1)).toBe('links')
    if (s.urlaubId && folge.at(-1) !== s.urlaubId) folge.push(s.urlaubId)
    for (const id of imBuch([s])) expect(fs.find((f) => f.id === id)!.urlaubId).toBe(s.urlaubId)
  })
  expect(folge).toEqual(b.urlaube.map((u) => u.id).filter((id) => folge.includes(id)))
  if (chronologisch) for (const u of b.urlaube) {
    const ids = imBuch(seiten.filter((s) => s.urlaubId === u.id && s.art === 'inhalt'))
    expect(ids).toEqual(sortiert(fs.filter((f) => ids.includes(f.id))).map((f) => f.id))
  }
  expect(seitenzahlGueltig(seiten.length, format) || seiten.length > format.seiten.max).toBe(true)
}

describe('Auto-Layout', () => {
  it('jedes gewählte Foto genau einmal, chronologisch, Urlaube getrennt, gewünschte Seitenzahl', () => {
    for (const formatId of Object.keys(FORMATE) as FormatId[]) for (const [n1, n2, wunsch] of [[90, 60, null], [30, 20, 24], [1, 1, null], [0, 9, 24], [40, 3, 60], [200, 100, 152], [50, 50, 40]] as const) {
      const fs = [...fotos(n1, 'u1', n1 + 1), ...fotos(n2, 'u2', n2 + 7, 10)]
      const b = band({ formatId, urlaube: [urlaub('u1'), urlaub('u2')], seitenWunsch: wunsch })
      const nicht = fotos(5, 'u1', 3, 20).map((f) => ({ ...f, id: 'nein' + f.id, entscheidung: 'nein' as const }))
      const e = autoLayout(b, [...nicht, ...fs].reverse(), v1, FORMATE[formatId])
      pruefeBuch(e.seiten, fs, b)
      if (wunsch && n1 + n2 >= wunsch) expect(e.seiten.length).toBe(wunsch)
      else if (wunsch && e.seiten.length < wunsch) expect(e.meldung).toContain('höchstens')
    }
  })
  it('zu wenige Seiten: Buch wird länger statt Fotos zu verlieren', () => {
    const fs = fotos(200)
    const e = autoLayout(band({ seitenWunsch: 24 }), fs, v1, FORMATE.a4hoch)
    pruefeBuch(e.seiten, fs, band())
    expect(e.meldung).toContain('mindestens')
  })
  it('gleiche Vorlagen nicht hintereinander, wenig Beschnitt', () => {
    const e = autoLayout(band(), fotos(120), v1, FORMATE.a4hoch)
    const v = e.seiten.filter((s) => s.art === 'inhalt').map((s) => s.vorlageId)
    expect(v.filter((x, i) => i && x === v[i - 1]).length / v.length).toBeLessThan(0.1)
    expect(new Set(v).size).toBeGreaterThanOrEqual(4)
  })
  it('Zwischenüberschrift beginnt immer eine neue Seite', () => {
    const fs = fotos(40)
    const b = band({ urlaube: [urlaub('u1', { abschnitte: [{ id: 'a', titel: 'Faro', abFotoId: fs[17].id }, { id: 'b', titel: 'Lagos', abFotoId: fs[0].id }] })] })
    b.buch = autoLayout(b, fs, v1, FORMATE.a4hoch).seiten
    expect(b.buch.some((s) => s.plaetze[0]?.fotoId === fs[17].id)).toBe(true)
    const k = buchkontext(b, fs, messer)
    expect([...k.ueberschriften.values()]).toEqual(['Lagos', 'Faro'])
  })
  it('von Hand geänderte Seiten bleiben beim erneuten Layout', () => {
    const fs = fotos(60)
    const u = { design: v1, format: FORMATE.a4hoch }
    const b = band()
    b.buch = autoLayout(b, fs, v1, FORMATE.a4hoch).seiten
    const ziel = b.buch.find((s, i) => i > 8 && s.plaetze.length === 2)!
    b.buch = setzeAusschnitt(b.buch, ziel.plaetze[0].fotoId!, { x: 0.2, y: 0.3, zoom: 1.5 }).seiten
    b.buch = fuegeTextseiteEin(u, b.buch, ziel.id).seiten
    const fest = b.buch.filter((s) => s.hand)
    expect(fest.length).toBe(2)
    for (const wunsch of [24, 30, 40]) {
      const e = autoLayout({ ...b, seitenWunsch: wunsch }, fs, v1, FORMATE.a4hoch)
      for (const f of fest) expect(e.seiten.find((s) => s.id === f.id)).toEqual(f)
      const i = e.seiten.findIndex((s) => s.id === ziel.id)
      expect(e.seiten[i + 1].vorlageId).toBe('text')
      pruefeBuch(e.seiten, fs, b)
    }
  })
})

describe('Bearbeiten', () => {
  it('800 zufällige Schritte: nie geht ein Foto verloren oder in einen anderen Urlaub', () => {
    const r = zufall(42)
    for (const formatId of ['a4hoch', 'quadrat20'] as const) {
      const fs = [...fotos(45, 'u1', 2), ...fotos(25, 'u2', 5, 10)]
      const u = { design: v1, format: FORMATE[formatId] }
      const b = band({ formatId, urlaube: [urlaub('u1'), urlaub('u2')] })
      let s = autoLayout(b, fs, v1, u.format).seiten
      for (let n = 0; n < 400; n++) {
        const seite = s[Math.floor(r() * s.length)], f = fs[Math.floor(r() * fs.length)].id, g = fs[Math.floor(r() * fs.length)].id
        const wahl = Math.floor(r() * 6)
        const vor = s
        s = [
          () => wechsleVorlage(u, s, seite.id, v1.vorlagen[Math.floor(r() * v1.vorlagen.length)].id),
          () => tausche(s, f, g), () => schiebe(u, s, f, 1), () => schiebe(u, s, f, -1),
          () => (n % 5 ? { seiten: s } : fuegeTextseiteEin(u, s, seite.id)), () => loescheSeite(u, s, seite.id),
        ][wahl]().seiten
        pruefeBuch(s, fs, b, false)
        for (const x of s) if (x.art === 'inhalt' && x.vorlageId !== 'leer') expect(x.plaetze.length).toBe(v1.vorlagen.find((v) => v.id === x.vorlageId)!.fotos)
        expect(vor.length).toBeGreaterThan(0)
        if (n % 60 === 59) { s = autoLayout({ ...b, buch: s }, fs, v1, u.format).seiten; pruefeBuch(s, fs, b, false) }
      }
    }
  })
  it('Vorlagenwechsel zeigt, wohin Fotos rücken', () => {
    const fs = fotos(60), u = { design: v1, format: FORMATE.a4hoch }
    const s = autoLayout(band(), fs, v1, u.format).seiten
    const drei = s.find((x) => x.plaetze.length === 3)!
    expect(wechsleVorlage(u, s, drei.id, 'einzel').meldung).toMatch(/2 Fotos rücken auf Seite \d+/)
  })
})

describe('Seitengestaltung', () => {
  it('Weißraum, Falz und Einzelseiten halten die Mindestabstände in allen Formaten', () => {
    for (const formatId of Object.keys(FORMATE) as FormatId[]) {
      const fs = fotos(60).map((f, i) => ({ ...f, beschriftung: i % 3 ? '' : 'Am Hafen kurz vor dem Regen, danach gab es Kuchen für alle' }))
      const b = band({ formatId, schlusstext: 'Bis zum nächsten Mal.', untertitel: 'Zwei Wochen am Meer' })
      b.cover.rueckseite = 'Ein Sommer.'
      b.cover.foto.fotoId = fs[0].id
      const { innen } = FORMATE[formatId]
      b.buch = autoLayout(b, fs, v1, FORMATE[formatId]).seiten
      const k = buchkontext(b, fs, messer)
      b.buch.forEach((s, i) => {
        const bild = gestalteSeite(k, s, i + 1)
        const einzel = s.art === 'titel' || s.art === 'schluss'
        const aussen = einzel ? DRUCK.einzelseiteAbstandMm : DRUCK.weissrandMinMm
        const falz = einzel ? DRUCK.einzelseiteAbstandMm : DRUCK.sicherheitFalzMm
        const [l, r] = lageVon(i + 1) === 'links' ? [aussen, falz] : [falz, aussen]
        const flaechen = [...bild.textflaechen, ...bild.elemente.flatMap((e) => (e.art === 'foto' && e.r.x >= 0 ? [e.r] : []))]
        if (einzel) expect(bild.elemente.every((e) => e.art === 'text')).toBe(true)
        for (const f of flaechen) {
          expect(f.x).toBeGreaterThanOrEqual(l - 0.01); expect(f.x + f.b).toBeLessThanOrEqual(innen.breite - r + 0.01)
          expect(f.y).toBeGreaterThanOrEqual(aussen - 0.01); expect(f.y + f.h).toBeLessThanOrEqual(innen.hoehe - aussen + 0.01)
        }
        expect(bild.hinweise.filter((h) => h.art !== 'leerer-platz')).toEqual([])
      })
      for (const seite of ['vorne', 'hinten'] as const) expect(gestalteCover(k, seite).hinweise).toEqual([])
    }
  })
  it('Umbruch verliert kein Zeichen', () => {
    const t = 'Donaudampfschifffahrtsgesellschaftskapitän fährt weiter\n\nund winkt'
    const z = umbrechen(t, 20, v1.stile.text, messer).zeilen.map((x) => x.text).join('')
    expect(z.replace(/\s/g, '')).toBe(t.replace(/\s/g, ''))
  })
  it('zu langer Text wird gemeldet und vollständig gesetzt', () => {
    const fs = fotos(4), b = band()
    b.buch = autoLayout(b, fs, v1, FORMATE.a4hoch).seiten
    const s = { ...b.buch[2], vorlageId: 'text', plaetze: [], text: 'Wort '.repeat(3000) }
    const bild = gestalteSeite(buchkontext(b, fs, messer), s, 3)
    expect(bild.hinweise).toEqual([{ art: 'text-zu-lang', feld: 'text' }])
    expect(bild.elemente.map((e) => (e.art === 'text' ? e.text : '')).join(' ').split(' ').length).toBe(3000)
  })
})

describe('Design-Versionen', () => {
  const fs = fotos(30)
  const gestaltung = (b: Band) => {
    const k = buchkontext(b, fs, messer)
    return JSON.stringify([...b.buch!.map((s, i) => gestalteSeite(k, s, i + 1)), gestalteCover(k, 'vorne'), gestalteCover(k, 'hinten')])
  }
  it('Band mit alter Version bleibt nach einer Design-Änderung unverändert', () => {
    const alt = band()
    alt.buch = autoLayout(alt, fs, v1, FORMATE.a4hoch).seiten
    const vorher = gestaltung(alt)
    DESIGNS[99] = { ...structuredClone(v1), version: 99, raender: { aussen: 25, falz: 30, oben: 25, unten: 25 }, farben: { ...v1.farben, papier: '#fdf6e3' } }
    try {
      expect(gestaltung(alt)).toBe(vorher)
      expect(gestaltung({ ...alt, designVersion: 99 })).not.toBe(vorher)
    } finally { delete DESIGNS[99] }
  })
  it('Design 1 ist eingefroren, Daten und Berechnung', () => {
    // Schlägt dieser Test an, würden gedruckte Bände anders aussehen: neues Design als v2 anlegen.
    const h = (s: string) => createHash('sha256').update(s).digest('hex').slice(0, 16)
    const b = band({ untertitel: 'Zwei Wochen', schlusstext: 'Ende' })
    const x = fs.map((f, i) => ({ ...f, beschriftung: i % 4 ? '' : 'Ein Text darunter' }))
    // Feste Seiten statt Auto-Layout, damit nur die Gestaltung zählt
    const reihe = ['randlos', 'einzel', 'zwei', 'drei', 'vier', 'foto-text', 'text']
    let n = 0
    const seiten = reihe.map((id): Seite => ({ id, art: 'inhalt', vorlageId: id, urlaubId: 'u1', text: 'Etwas Text', hand: false, plaetze: Array.from({ length: v1.vorlagen.find((v) => v.id === id)!.fotos }, () => ({ fotoId: x[n++].id, ausschnitt: { x: 0.5, y: 0.5, zoom: 1 } })) }))
    b.buch = seiten
    const k = buchkontext(b, x, messer)
    const bild = [...seiten.map((s, i) => gestalteSeite(k, s, i + 1)), gestalteCover(k, 'vorne'), gestalteCover(k, 'hinten')]
    const gerundet = JSON.stringify(bild, (_, w) => (typeof w === 'number' ? Math.round(w * 1000) / 1000 : w))
    expect({ daten: h(JSON.stringify(v1)), bild: h(gerundet) }).toMatchInlineSnapshot(`
      {
        "bild": "8511d80ba2ff9de2",
        "daten": "6ab2491ddb35491e",
      }
    `)
  })
})
