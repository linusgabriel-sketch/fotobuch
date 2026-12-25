import { gestalteCover, gestalteSeite, rueckenVon, type Buchkontext, type Seitenbild } from '../buch/seite'
import { canvasMesser, ladeSchriften } from '../buch/schriften'
import { designVon, AKTUELLES_DESIGN } from '../buch/design'
import { zeichneSeite, type Ctx } from '../buch/zeichne'
import { holeBand, holeBild, holeFotos, loescheExport, setzeMerker, speichereExportdatei, type Exportstand } from '../daten/db'
import type { Ausgabedatei } from '../druck/anbieter'
import { ANBIETER } from '../druck'
import { testseite } from '../druck/testseiten'
import { DRUCK, FORMATE, type FormatId } from '../konfig/formate'
import { leseMetadaten } from '../import/import'
import { ladeBild, neueFlaeche, wendeAn, type GeladenesBild } from '../import/bild'
import { buchkontext } from '../logik/kontext'
import { Abgebrochen, type Exportbericht, type Steuerung } from '../arbeit/typen'
import { exifBlock } from './exif'
import { JpegSchreiber } from './jpeg'
import { exportMasse } from './masse'
import { crc32 } from './zip'

type Zeichner = (ctx: Ctx, teil: number) => Promise<void>

const ortszeit = (d: Date) => {
  const z = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())}`
}

/** Rendert eine Datei: jede Hälfte auf ein eigenes Canvas, dann streifenweise ins JPG. */
async function rendere(
  flaechen: { c: { width: number; height: number }; ctx: Ctx }[], m: ReturnType<typeof exportMasse>, zeichne: Zeichner, zeit: string, s: Steuerung,
): Promise<Uint8Array<ArrayBuffer>[]> {
  while (flaechen.length < m.teile) flaechen.push(neueFlaeche(m.teilBreite, m.hoehe, true))
  for (let t = 0; t < m.teile; t++) {
    const { c } = flaechen[t]
    if (c.width !== m.teilBreite || c.height !== m.hoehe) { c.width = m.teilBreite; c.height = m.hoehe }
    await zeichne(flaechen[t].ctx, t)
    if (s.abgebrochen()) throw new Abgebrochen()
  }
  const jpg = new JpegSchreiber(m.breite, m.hoehe, DRUCK.jpegQualitaet, m.dpi, exifBlock({ zeit, dpi: m.dpi }))
  const STREIFEN = 64
  const zeile = m.breite * 4
  const puffer = new Uint8ClampedArray(zeile * STREIFEN)
  for (let y = 0; y < m.hoehe; y += STREIFEN) {
    const n = Math.min(STREIFEN, m.hoehe - y)
    for (let t = 0; t < m.teile; t++) {
      const d = flaechen[t].ctx.getImageData(0, y, m.teilBreite, n).data
      const tb = m.teilBreite * 4
      for (let r = 0; r < n; r++) puffer.set(d.subarray(r * tb, (r + 1) * tb), r * zeile + t * tb)
    }
    for (let r = 0; r < n; r += 8) jpg.blockzeile(puffer, r * zeile)
    if (y % 512 === 0) {
      await new Promise((f) => setTimeout(f))
      if (s.abgebrochen()) throw new Abgebrochen()
    }
  }
  return jpg.fertig()
}

async function fuehreAus(auftrag: string, stand: string, seiten: number, plan: Ausgabedatei[], formatId: FormatId, zeichner: (d: Ausgabedatei) => Zeichner, s: Steuerung): Promise<Exportbericht> {
  // Nur der letzte Export bleibt gespeichert
  await loescheExport()
  const flaechen: { c: { width: number; height: number }; ctx: Ctx }[] = []
  const start = new Date()
  start.setSeconds(0, 0)
  let bytes = 0
  try {
    for (let i = 0; i < plan.length; i++) {
      const d = plan[i]
      if (s.abgebrochen()) throw new Abgebrochen()
      s.melde({ fertig: i, gesamt: plan.length, text: d.name })
      const m = exportMasse(FORMATE[formatId], d)
      const teile = await rendere(flaechen, m, zeichner(d), ortszeit(new Date(start.getTime() + i * 60_000)), s)
      const blob = new Blob(teile, { type: 'image/jpeg' })
      await speichereExportdatei({ schluessel: `${auftrag}/${String(i).padStart(3, '0')}`, auftrag, reihe: i, ordner: d.ordner, name: d.name, blob, crc: crc32(teile) })
      bytes += blob.size
    }
    const eintrag: Exportstand = { id: auftrag, auftrag, stand, seiten, dateien: plan.length, bytes, fertigAm: new Date().toISOString() }
    await setzeMerker('export:' + auftrag, eintrag)
    return { auftrag, dateien: plan.length, bytes }
  } catch (e) {
    await loescheExport().catch(() => {})
    throw e
  } finally {
    for (const f of flaechen) f.c.width = f.c.height = 1
  }
}

export async function exportiereBand(bandId: string, s: Steuerung): Promise<Exportbericht> {
  const band = await holeBand(bandId)
  if (!band?.buch?.length) throw new Error('Dieser Band hat noch keine Seiten.')
  const fotos = await holeFotos(bandId)
  const design = designVon(band.designVersion)
  await ladeSchriften(design.schriftsatz)
  const k: Buchkontext = buchkontext(band, fotos, canvasMesser(design.schriften))
  const plan = [...ANBIETER.planeInnenseiten(band.buch.length), ...ANBIETER.planeCover(rueckenVon(band, k.format))]

  const zeichner = (d: Ausgabedatei): Zeichner => async (ctx, teil) => {
    const seite: Seitenbild = d.inhalt.art === 'cover'
      ? gestalteCover(k)
      : gestalteSeite(k, band.buch![d.inhalt.seiten[teil] - 1], d.inhalt.seiten[teil])
    let offen: GeladenesBild | null = null
    const m = exportMasse(k.format, d), cover = d.inhalt.art === 'cover'
    const x0 = cover ? k.format.cover.beschnittSeite * m.pxProMm - teil * m.teilBreite : DRUCK.zugabeMm * m.pxProMm
    const y0 = (cover ? k.format.cover.beschnittOben : DRUCK.zugabeMm) * m.pxProMm
    try {
      await zeichneSeite(ctx, seite, m.pxProMm, x0, y0, async (id) => {
        const f = k.fotos.get(id)!
        const blob = await holeBild('originale', id)
        if (!blob) throw new Error(`Das Original von „${f.name}“ fehlt.`)
        const drehung = blob.type === 'image/jpeg' ? (await leseMetadaten(await blob.slice(0, 262144).arrayBuffer())).drehung : 1
        const b = wendeAn(await ladeBild(blob, drehung), f.bearbeitung)
        offen = b
        if (Math.abs(b.breite / b.hoehe - f.breite / f.hoehe) > 0.02) throw new Error(`„${f.name}“ wurde falsch gedreht geladen.`)
        return b
      }, { platzhalter: false, nachFoto: () => { offen?.frei(); offen = null }, abgebrochen: s.abgebrochen })
    } finally { (offen as GeladenesBild | null)?.frei() }
  }
  return fuehreAus(bandId, band.geaendert, band.buch.length, plan, band.formatId, zeichner, s)
}

export async function exportiereTestseiten(formatId: FormatId, s: Steuerung): Promise<Exportbericht> {
  const design = designVon(AKTUELLES_DESIGN)
  await ladeSchriften(design.schriftsatz)
  const format = FORMATE[formatId]
  const n = format.seiten.min
  const plan = ANBIETER.planeInnenseiten(n)
  return fuehreAus('test:' + formatId, 'test', n, plan, formatId, (d) => async (ctx, teil) => {
    if (d.inhalt.art === 'seiten') testseite(ctx, format, d.inhalt.seiten[teil], n, design)
  }, s)
}
