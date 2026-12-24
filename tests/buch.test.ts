import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { DESIGNS } from '../src/buch/design'
import { v1 } from '../src/buch/design/v1'
import { gestalteCover, gestalteSeite, lageVon, routeVorschlag, type Buchkontext, type Seitenbild } from '../src/buch/seite'
import { ausgewogen, setzeGross, setzeName, setzeZeilen } from '../src/buch/text'
import { DRUCK, FORMATE, type FormatId } from '../src/konfig/formate'
import { autoLayout } from '../src/logik/autolayout'
import { loescheSeite, schiebe, setzeAusschnitt, tausche, wechsleVorlage } from '../src/logik/bearbeiten'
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
    if (s.art === 'kapitel') expect([lageVon(i + 1), seiten[i + (s.vorlageId === 'auftakt-links' ? 1 : -1)].art]).toEqual([s.vorlageId.slice(8), 'kapitel'])
    if (s.urlaubId && folge.at(-1) !== s.urlaubId) folge.push(s.urlaubId)
    for (const id of imBuch([s])) expect(fs.find((f) => f.id === id)!.urlaubId).toBe(s.urlaubId)
  })
  expect(folge).toEqual(b.urlaube.map((u) => u.id).filter((id) => folge.includes(id)))
  if (chronologisch) for (const u of b.urlaube) {
    // Von Seite zu Seite chronologisch; auf der Seite darf das große Foto vorn stehen
    const jeSeite = seiten.filter((s) => s.urlaubId === u.id && s.art === 'inhalt').map((s) => sortiert(fs.filter((f) => imBuch([s]).includes(f.id))).map((f) => f.id))
    const ids = jeSeite.flat()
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
    expect(v.filter((x, i) => i && x === v[i - 1]).length / v.length).toBeLessThan(0.45)
    expect(new Set(v).size).toBeGreaterThanOrEqual(3)
    // Alle Fotovorlagen kommen vor, je nach Dichte
    const alle = new Set([60, 44].flatMap((seitenWunsch) => autoLayout(band({ seitenWunsch }), fotos(120), v1, FORMATE.a4hoch).seiten.map((s) => s.vorlageId)))
    expect(['ganz', 'zwei', 'drei', 'vier'].every((x) => alle.has(x))).toBe(true)
  })
  it('Auftakt nur bei mehreren Urlauben', () => {
    const fs = [...fotos(30, 'u1', 1), ...fotos(30, 'u2', 2, 10)]
    const zwei = band({ urlaube: [urlaub('u1'), urlaub('u2')] })
    expect(autoLayout(zwei, fs, v1, FORMATE.a4hoch).seiten.filter((s) => s.art === 'kapitel').length).toBe(4)
    expect(autoLayout(band(), fs, v1, FORMATE.a4hoch).seiten.filter((s) => s.art === 'kapitel').length).toBe(0)
  })
  it('beschriftete Fotos bekommen eine Seite mit Streifen', () => {
    const fs = fotos(50).map((f, i) => (i % 10 ? f : { ...f, beschriftung: 'Am Hafen' }))
    const e = autoLayout(band(), fs, v1, FORMATE.a4hoch).seiten
    for (const s of e.filter((x) => x.art === 'inhalt')) expect(s.vorlageId === 'unten').toBe(imBuch([s]).some((id) => fs.find((f) => f.id === id)!.beschriftung))
  })
  it('Ort beginnt immer eine neue Seite, das Banner liegt auf seiner ersten Seite', () => {
    const fs = fotos(40)
    const b = band({ urlaube: [urlaub('u1', { abschnitte: [{ id: 'a', titel: 'Faro', abFotoId: fs[17].id }, { id: 'b', titel: 'Lagos', abFotoId: fs[0].id }] })] })
    b.buch = autoLayout(b, fs, v1, FORMATE.a4hoch).seiten
    const seite = b.buch.find((s) => imBuch([s]).includes(fs[17].id))!
    expect(imBuch([seite])).not.toContain(fs[16].id)
    const k = buchkontext(b, fs, messer)
    expect([...k.banner]).toEqual([[b.buch[1].id, 'Lagos'], [seite.id, 'Faro']])
    // Schalter: Banner auf jeder Doppelseite, immer mit dem richtigen Ort
    const alle = buchkontext({ ...b, ortUeberall: true }, fs, messer)
    b.buch.forEach((_, i) => { if (i % 2 && i < b.buch!.length - 1) expect([b.buch![i], b.buch![i + 1]].filter((s) => alle.banner.has(s.id)).length).toBeGreaterThanOrEqual(1) })
    expect(b.buch.flatMap((s) => alle.banner.get(s.id) ?? []).join().match(/^(Lagos,)+(Faro,?)+$/)).toBeTruthy()
    // Großer Text oben: das Banner weicht auf die Seite gegenüber aus
    const i = b.buch.indexOf(seite)
    const mitText = b.buch.map((s) => (s === seite ? { ...s, vorlageId: 'oben', plaetze: s.plaetze.slice(0, 1) } : s))
    const w = buchkontext({ ...b, buch: mitText }, fs, messer)
    expect(w.banner.get(b.buch[i % 2 ? i + 1 : i - 1].id)).toBe('Faro')
  })
  it('von Hand geänderte Seiten bleiben beim erneuten Layout', () => {
    const fs = fotos(60)
    const u = { design: v1, format: FORMATE.a4hoch }
    const b = band()
    b.buch = autoLayout(b, fs, v1, FORMATE.a4hoch).seiten
    const ziel = b.buch.find((s, i) => i > 8 && s.plaetze.length === 2)!
    b.buch = setzeAusschnitt(b.buch, ziel.plaetze[0].fotoId!, { x: 0.2, y: 0.3, zoom: 1.5 }).seiten
    b.buch = wechsleVorlage(u, b.buch, b.buch[b.buch.indexOf(b.buch.find((s) => s.id === ziel.id)!) + 1].id, 'oben').seiten
    const fest = b.buch.filter((s) => s.hand)
    expect(fest.length).toBe(2)
    for (const wunsch of [24, 30, 40]) {
      const e = autoLayout({ ...b, seitenWunsch: wunsch }, fs, v1, FORMATE.a4hoch)
      for (const f of fest) expect(e.seiten.find((s) => s.id === f.id)).toEqual(f)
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
        const wahl = Math.floor(r() * 5)
        const vor = s
        s = [
          () => wechsleVorlage(u, s, seite.id, v1.vorlagen[Math.floor(r() * v1.vorlagen.length)].id),
          () => tausche(s, f, g), () => schiebe(u, s, f, 1), () => schiebe(u, s, f, -1),
          () => loescheSeite(u, s, seite.id),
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
    expect(wechsleVorlage(u, s, drei.id, 'ganz').meldung).toMatch(/2 Fotos rücken auf Seite \d+/)
  })
})

describe('Seitengestaltung', () => {
  const DESIGN = v1
  const kontext = (b: Band, fs: Foto[]) => buchkontext(b, fs, messer)
  const seite = (vorlageId: string, ids: string[]): Seite => ({ id: 's', art: 'inhalt', vorlageId, urlaubId: 'u1', hand: false, plaetze: ids.map((fotoId) => ({ fotoId, ausschnitt: { x: 0.5, y: 0.5, zoom: 1 } })) })
  const fotosAuf = (b: Seitenbild) => b.elemente.flatMap((e) => (e.art === 'foto' ? [e.r] : []))
  const mitText = (vorlage: string, beschriftung: string) => {
    const f = { ...fotos(1)[0], beschriftung }
    return gestalteSeite(kontext(band(), [f]), seite(vorlage, [f.id]), 2)
  }

  it('Fotos füllen die Seite bis in den Beschnitt, dazwischen 3 mm Fuge, Texte halten Abstand', () => {
    for (const formatId of Object.keys(FORMATE) as FormatId[]) {
      const fs = [...fotos(40), ...fotos(20, 'u2', 4, 10)].map((f, i) => ({ ...f, beschriftung: i % 9 ? '' : 'Am Hafen kurz vor dem Regen, danach gab es noch Kuchen' }))
      const b = band({ formatId, urlaube: [urlaub('u1', { abschnitte: [{ id: 'a', titel: 'Faro', abFotoId: fs[17].id }] }), urlaub('u2')] })
      const { innen } = FORMATE[formatId]
      b.buch = autoLayout(b, fs, v1, FORMATE[formatId]).seiten
      const k = kontext(b, fs)
      b.buch.forEach((s, i) => {
        const bild = gestalteSeite(k, s, i + 1)
        const einzel = s.art === 'titel' || s.art === 'schluss'
        const rand = einzel ? DRUCK.einzelseiteAbstandMm : DRUCK.sicherheitMm, seitlich = einzel ? 30 : 15
        for (const t of bild.textflaechen) {
          expect(t.x).toBeGreaterThanOrEqual(seitlich - 0.01); expect(t.x + t.b).toBeLessThanOrEqual(innen.breite - seitlich + 0.01)
          expect(t.y).toBeGreaterThanOrEqual(rand - 0.01); expect(t.y + t.h).toBeLessThanOrEqual(innen.hoehe - rand + 0.01)
        }
        const r = fotosAuf(bild)
        for (const f of r) {
          expect(f.x === -3 || r.some((g) => Math.abs(g.x + g.b + 3 - f.x) < 1e-6)).toBe(true)
          expect(Math.abs(f.x + f.b - innen.breite - 3) < 1e-6 || r.some((g) => Math.abs(f.x + f.b + 3 - g.x) < 1e-6)).toBe(true)
        }
        expect(bild.hinweise).toEqual([])
      })
    }
  })
  it('Streifen richtet sich nach dem Text: 23, 34 und 44 mm, Text genau in der Mitte', () => {
    for (const [text, zeilen, hoehe] of [['Letzter Abend in Lagos', 1, 23], ['Wort '.repeat(14), 2, 34], ['Wort '.repeat(27), 3, 44]] as const) {
      const b = mitText('unten', text)
      expect(b.elemente.filter((e) => e.art === 'text').length).toBe(zeilen)
      const f = fotosAuf(b)[0]
      expect(f.y + f.h).toBeCloseTo(275 - hoehe)
      const t = b.textflaechen[0]
      expect(t.y - (275 - hoehe)).toBeCloseTo(275 - t.y - t.h)
      expect(b.hinweise).toEqual([])
    }
    expect(mitText('unten', 'Wort '.repeat(80)).hinweise[0]).toMatchObject({ art: 'text-zu-lang', feld: 'beschriftung' })
  })
  it('großer Text füllt die Breite, höchstens 17 mm und 60 Zeichen', () => {
    const b = mitText('oben', 'Mit der 28 einmal quer durch die ganze Stadt')
    const t = b.elemente.flatMap((e) => (e.art === 'text' ? [e] : []))
    expect(t[0].mm).toBeLessThanOrEqual(17)
    expect(b.textflaechen[0].b).toBeLessThanOrEqual(182.01)
    expect(fotosAuf(b)[0].y).toBeCloseTo(30 + t.length * t[0].mm * 1.12)
    expect(mitText('oben', 'Wort '.repeat(20)).hinweise[0]).toMatchObject({ art: 'text-zu-lang', feld: 'gross' })
    expect(setzeGross('Endlich', 182, DESIGN.stile.gross, DESIGN, messer).mm).toBe(17)
  })
  it('Banner: Breite des Namens plus 13 mm, 13,5 mm bis zum Text, 7 mm darunter', () => {
    const fs = fotos(4)
    const b = band({ urlaube: [urlaub('u1', { abschnitte: [{ id: 'a', titel: 'Sintra', abFotoId: fs[0].id }] })] })
    b.buch = [seite('vier', fs.map((f) => f.id))]
    const bild = gestalteSeite(kontext(b, fs), b.buch[0], 3)
    const f = bild.elemente.find((e) => e.art === 'flaeche')!, t = bild.textflaechen[0]
    if (f.art !== 'flaeche') throw new Error()
    expect(f.r.y).toBe(-3)
    expect(f.r.b).toBeCloseTo(t.b + 26)
    expect(f.r.x + f.r.b / 2).toBeCloseTo(106)
    expect(t.y).toBeGreaterThanOrEqual(12)
    expect(f.r.y + f.r.h - t.y - t.h).toBeCloseTo(7)
  })
  it('Umbruch verliert kein Wort und lässt keins allein in der letzten Zeile', () => {
    const s = DESIGN.stile.saetze
    for (const t of ['eins zwei drei vier fünf sechs', 'Wir sind geblieben, bis es ganz dunkel war', 'a b c d e f g h i j k l']) for (const n of [2, 3]) {
      const z = ausgewogen(t, n, s, messer)!
      expect(z.join(' ')).toBe(t)
      expect(z.at(-1)!.split(' ').length).toBeGreaterThan(1)
    }
    const lang = setzeZeilen('Donaudampfschifffahrtsgesellschaftskapitänsmützenabzeichen '.repeat(9), 60, 3, s, DESIGN, messer)
    expect(lang.passt).toBe(false)
    expect(lang.zeilen.length).toBe(9)
  })
  it('lange Namen: erst kleiner bis 60 Prozent, dann zwei Zeilen', () => {
    const s = DESIGN.stile.titelVorne
    expect(setzeName('Rom', 183, s, DESIGN, messer)).toMatchObject({ mm: 27, zeilen: ['Rom'], passt: true })
    const a = setzeName('Aserbaidschan', 183, s, DESIGN, messer)
    expect(a.zeilen.length).toBe(1); expect(a.mm).toBeLessThan(27); expect(a.mm).toBeGreaterThanOrEqual(16.2)
    const n = setzeName('Neuseeland und Australien', 183, s, DESIGN, messer)
    expect(n.zeilen).toEqual(['Neuseeland', 'und Australien']); expect(n.passt).toBe(true)
  })
  it('Cover: Rückseite ohne Foto, Sperrzone frei, Rücken in derselben Farbe', () => {
    const fs = fotos(60)
    const b = band({ urlaube: [urlaub('u1', { abschnitte: [{ id: 'a', titel: 'Lissabon', abFotoId: fs[0].id }, { id: 'b', titel: 'Lagos', abFotoId: fs[30].id }] })] })
    b.cover.foto.fotoId = fs[0].id
    b.buch = Array.from({ length: 50 }, () => seite('leer', []))
    expect(routeVorschlag(b)).toBe('Von Lissabon\nbis Lagos')
    const k: Buchkontext = kontext(b, fs), c = gestalteCover(k)
    expect(c.breite).toBeCloseTo(438.9)
    expect(fotosAuf(c)).toEqual([{ x: 223.9, y: -15, b: 233, h: 305 }])
    const flaeche = c.elemente.find((e) => e.art === 'flaeche')!
    expect(flaeche).toMatchObject({ farbe: '#006b7a', r: { x: -18 } })
    if (flaeche.art === 'flaeche') expect(flaeche.r.x + flaeche.r.b).toBeCloseTo(223.9)
    for (const t of c.textflaechen.filter((x) => x.x < 215)) { expect(t.x).toBe(16); expect(t.y + t.h).toBeLessThanOrEqual(275 - 26) }
    expect(c.elemente.flatMap((e) => (e.art === 'text' && e.hoch ? [[e.text, e.gewicht, Math.round(e.mm * 100) / 100]] : []))).toEqual([['Band 3', 800, 4.9], ['Portugal 2026', 500, 4.9]])
    // Von Hand geänderte Breite gilt nur für diese Seitenzahl
    b.cover.ruecken = { mm: 9.4, seiten: 50 }
    expect(gestalteCover(k).breite).toBeCloseTo(439.4)
    b.buch = b.buch.slice(0, 48)
    expect(gestalteCover(k).breite).toBeCloseTo(438.7)
  })
})

describe('Design-Versionen', () => {
  const fs = fotos(30)
  const gestaltung = (b: Band) => {
    const k = buchkontext(b, fs, messer)
    return JSON.stringify([...b.buch!.map((s, i) => gestalteSeite(k, s, i + 1)), gestalteCover(k)])
  }
  it('Band mit alter Version bleibt nach einer Design-Änderung unverändert', () => {
    const alt = band()
    alt.buch = autoLayout(alt, fs, v1, FORMATE.a4hoch).seiten
    const vorher = gestaltung(alt)
    DESIGNS[99] = { ...structuredClone(v1), version: 99, fuge: 6, farben: { ...v1.farben, grund: '#101010' } }
    try {
      expect(gestaltung(alt)).toBe(vorher)
      expect(gestaltung({ ...alt, designVersion: 99 })).not.toBe(vorher)
    } finally { delete DESIGNS[99] }
  })
  it('Design 1 ist eingefroren, Daten und Berechnung', () => {
    // Schlägt dieser Test an, würden gedruckte Bände anders aussehen: neues Design als v2 anlegen.
    const h = (s: string) => createHash('sha256').update(s).digest('hex').slice(0, 16)
    const b = band({ urlaube: [urlaub('u1', { abschnitte: [{ id: 'a', titel: 'Faro', abFotoId: fs[0].id }] })] })
    const x = fs.map((f, i) => ({ ...f, beschriftung: 'Ein Text ' + i }))
    // Feste Seiten statt Auto-Layout, damit nur die Gestaltung zählt
    const reihe = v1.vorlagen.map((v) => v.id)
    let n = 0
    const seiten = reihe.map((id): Seite => ({ id, art: 'inhalt', vorlageId: id, urlaubId: 'u1', hand: false, plaetze: Array.from({ length: v1.vorlagen.find((v) => v.id === id)!.fotos }, () => ({ fotoId: x[n++].id, ausschnitt: { x: 0.5, y: 0.5, zoom: 1 } })) }))
    seiten.push({ ...seiten[0], id: 'l', art: 'kapitel', vorlageId: 'auftakt-links' }, { ...seiten[0], id: 'r', art: 'kapitel', vorlageId: 'auftakt-rechts' }, { ...seiten[0], id: 't', art: 'titel', plaetze: [] })
    b.buch = seiten
    const k = buchkontext(b, x, messer)
    const bild = [...seiten.map((s, i) => gestalteSeite(k, s, i + 1)), gestalteCover(k)]
    const gerundet = JSON.stringify(bild, (_, w) => (typeof w === 'number' ? Math.round(w * 1000) / 1000 : w))
    expect({ daten: h(JSON.stringify(v1)), bild: h(gerundet) }).toMatchInlineSnapshot(`
      {
        "bild": "f1fc2d283f4228d1",
        "daten": "85eb4e04901e910f",
      }
    `)
  })
})
