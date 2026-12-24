import { gestalteCover, gestalteSeite, lageVon, type Buchkontext, type Seitenbild } from '../buch/seite'
import { DRUCK } from '../konfig/formate'
import { dpiStufe } from './dpi'
import { LEER } from './autolayout'
import { seitenzahlGueltig } from './seitenzahl'

export type Ziel =
  | { zu: 'seite'; seiteId: string; fotoId?: string }
  | { zu: 'cover' } | { zu: 'buch' } | { zu: 'beschriften'; fotoId: string } | { zu: 'fotos' }

export interface Befund { stufe: 'rot' | 'gelb'; titel: string; text: string; ziel: Ziel }

export function pruefe(k: Buchkontext): Befund[] {
  const { band, format } = k
  const buch = band.buch ?? []
  const aus: Befund[] = []
  if (!buch.length) return [{ stufe: 'rot', titel: 'Noch kein Buch', text: 'Ordne zuerst die Fotos auf Seiten an.', ziel: { zu: 'buch' } }]
  if (!seitenzahlGueltig(buch.length, format)) {
    aus.push({ stufe: 'rot', titel: 'Seitenzahl passt nicht', text: `${buch.length} Seiten. ${format.name} geht von ${format.seiten.min} bis ${format.seiten.max} in ${format.seiten.schritt}er-Schritten.`, ziel: { zu: 'buch' } })
  }
  const imBuch = new Set(buch.flatMap((s) => s.plaetze.map((p) => p.fotoId)))
  const ohne = [...k.fotos.values()].filter((f) => f.entscheidung === 'ja' && !imBuch.has(f.id))
  if (ohne.length) aus.push({ stufe: 'rot', titel: `${ohne.length === 1 ? '1 gewähltes Foto' : `${ohne.length} gewählte Fotos`} ohne Platz`, text: 'Tippe im Buch auf „Neu anordnen“.', ziel: { zu: 'buch' } })
  const undatiert = [...k.fotos.values()].filter((f) => f.entscheidung === 'ja' && !f.aufnahme)
  if (undatiert.length) aus.push({ stufe: 'gelb', titel: `${undatiert.length === 1 ? '1 gewähltes Foto' : `${undatiert.length} gewählte Fotos`} ohne Datum`, text: 'Sie stehen am Ende ihres Urlaubs, bis du ein Datum setzt.', ziel: { zu: 'fotos' } })

  const leere = buch.map((s, i) => ({ s, i })).filter(({ s }) => (s.vorlageId === LEER || (s.vorlageId === 'text' && !s.text.trim())))
  if (leere.length) aus.push({
    stufe: 'gelb', titel: leere.length === 1 ? `Seite ${leere[0].i + 1} ist leer` : `${leere.length} leere Seiten`,
    text: leere.length === 1 ? 'Wähle dort eine Vorlage oder lass sie bewusst frei.' : `Seite ${leere.map((x) => x.i + 1).join(', ')}`,
    ziel: { zu: 'seite', seiteId: leere[0].s.id },
  })

  buch.forEach((s, i) => {
    const bild = gestalteSeite(k, s, i + 1)
    const einzel = s.art === 'titel' || s.art === 'schluss'
    aus.push(...bildBefunde(bild, `Seite ${i + 1}`, (fotoId) => ({ zu: 'seite', seiteId: s.id, fotoId })))
    for (const p of s.plaetze) {
      const f = p.fotoId ? k.fotos.get(p.fotoId) : undefined
      if (f && f.entscheidung !== 'ja') aus.push({ stufe: 'gelb', titel: `Seite ${i + 1}: Foto nicht mehr gewählt`, text: 'Ordne neu an oder wähle das Foto wieder aus.', ziel: { zu: 'seite', seiteId: s.id, fotoId: f.id } })
    }
    const falz = einzel ? DRUCK.einzelseiteAbstandMm : DRUCK.sicherheitFalzMm
    const rand = einzel ? DRUCK.einzelseiteAbstandMm : DRUCK.sicherheitMm
    const links = lageVon(i + 1) === 'links' ? rand : falz
    const rechts = lageVon(i + 1) === 'links' ? falz : rand
    if (ausserhalb(bild, links, rechts, rand)) aus.push({ stufe: 'rot', titel: `Seite ${i + 1}: Text zu nah am Rand`, text: 'Kürze den Text oder nimm eine andere Vorlage.', ziel: { zu: 'seite', seiteId: s.id } })
  })
  for (const seite of ['vorne', 'hinten'] as const) {
    const bild = gestalteCover(k, seite)
    const name = seite === 'vorne' ? 'Cover vorne' : 'Cover hinten'
    aus.push(...bildBefunde(bild, name, () => ({ zu: 'cover' })))
    const r = DRUCK.einzelseiteAbstandMm
    if (ausserhalb(bild, r, r, r)) aus.push({ stufe: 'rot', titel: `${name}: Text zu nah am Rand`, text: 'Kürze den Text.', ziel: { zu: 'cover' } })
  }
  return aus.sort((a, b) => Number(b.stufe === 'rot') - Number(a.stufe === 'rot'))
}

function ausserhalb(b: Seitenbild, links: number, rechts: number, rand: number) {
  const e = 0.05
  return b.textflaechen.some((t) => t.x < links - e || t.x + t.b > b.breite - rechts + e || t.y < rand - e || t.y + t.h > b.hoehe - rand + e)
}

function bildBefunde(bild: Seitenbild, ort: string, ziel: (fotoId?: string) => Ziel): Befund[] {
  const aus: Befund[] = []
  for (const e of bild.elemente) {
    if (e.art !== 'foto' || e.dpi === null) continue
    const stufe = dpiStufe(e.dpi)
    if (stufe !== 'gut') aus.push({
      stufe, titel: `${ort}: ${Math.round(e.dpi)} dpi`,
      text: stufe === 'rot' ? 'Das Foto wird im Druck sichtbar unscharf. Nimm eine kleinere Vorlage oder weniger Zoom.' : 'Die Auflösung ist etwas knapp.',
      ziel: ziel(e.fotoId!),
    })
  }
  const FELD = { text: 'Text', titel: 'Titel', beschriftung: 'Beschriftung', ueberschrift: 'Überschrift' }
  for (const h of bild.hinweise) {
    if (h.art === 'leerer-platz') aus.push({ stufe: 'rot', titel: `${ort}: leerer Bildplatz`, text: 'Tausche ein Foto hinein oder ändere die Vorlage.', ziel: ziel() })
    else if (h.art === 'text-zu-lang') aus.push({ stufe: 'rot', titel: `${ort}: ${FELD[h.feld]} zu lang`, text: 'Der Text passt nicht in sein Feld. Bitte kürzen.', ziel: h.feld === 'beschriftung' ? { zu: 'beschriften', fotoId: h.fotoId! } : ziel(h.fotoId) })
    else aus.push({ stufe: 'rot', titel: `${ort}: ${FELD[h.feld]} wird nicht gezeigt`, text: 'Diese Vorlage hat dafür keinen Platz. Nimm zum Beispiel „Mit Rand“.', ziel: ziel(h.fotoId) })
  }
  return aus
}
