import { designVon } from '../buch/design'
import { holeBand, holeBild, holeExportdateien, holeExportstand, holeFotos, speichereBand, speichereNeuesFoto, loescheBand } from '../daten/db'
import { ergaenze } from '../daten/altbestand'
import { FORMATE } from '../konfig/formate'
import { REGELN } from '../konfig/regeln'
import { inBuchfolge } from '../logik/fotos'
import { jahrVon, neueId, type Band, type Foto } from '../modell/typen'
import { Abgebrochen, type Sicherungsteil, type Steuerung } from '../arbeit/typen'
import { ladeBild, verkleinere } from '../import/bild'
import { leseMetadaten } from '../import/import'
import { exportiereBand } from './export'
import { baueZip, crc32, leseZip, type ZipDatei, type ZipEintrag } from './zip'

export const SICHERUNG_VERSION = 1

interface Sicherungsfoto extends Foto { datei: string; teil: number }
export interface Sicherungsdatei {
  hinweis: string
  sicherungVersion: number
  erstellt: string
  teil: number
  teile: number
  band: Band
  fotos: Sicherungsfoto[]
  format: unknown
  design: unknown
}

export const dateiname = (s: string) => s.normalize('NFC').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-').replace(/^\.+/, '').trim().slice(0, 80) || 'Ohne Namen'
export const bandDateiname = (b: Band) => {
  const jahr = String(jahrVon(b))
  return dateiname(`Band ${b.nummer} ${b.titel}${b.titel.includes(jahr) ? '' : ' ' + jahr}`)
}

export async function sichere(bandId: string, s: Steuerung): Promise<Sicherungsteil[]> {
  let band = await holeBand(bandId)
  if (!band) throw new Error('Band nicht gefunden')
  if (band.buch?.length && (await holeExportstand(bandId))?.stand !== band.geaendert) {
    await exportiereBand(bandId, { abgebrochen: s.abgebrochen, melde: (f) => s.melde({ ...f, text: 'Seiten: ' + f.text }) })
    band = (await holeBand(bandId))!
  }
  const fotos = inBuchfolge(band, await holeFotos(bandId))
  const grenze = REGELN.sicherungTeilMb * 1024 * 1024
  const teile: ZipDatei[][] = [[]]
  let groesse = 0
  const lege = (d: ZipDatei) => {
    if (groesse && groesse + d.blob.size > grenze) { teile.push([]); groesse = 0 }
    teile.at(-1)!.push(d)
    groesse += d.blob.size
    return teile.length
  }
  if (band.buch?.length) for (const d of await holeExportdateien(bandId)) lege({ pfad: `Seiten/${d.ordner}/${d.name}`, blob: d.blob, crc: d.crc })
  const liste: Sicherungsfoto[] = []
  for (let i = 0; i < fotos.length; i++) {
    if (s.abgebrochen()) throw new Abgebrochen()
    const f = fotos[i]
    s.melde({ fertig: i, gesamt: fotos.length, text: 'Originale: ' + f.name })
    const blob = await holeBild('originale', f.id)
    if (!blob) throw new Error(`Das Original von „${f.name}“ fehlt.`)
    const crc = crc32([new Uint8Array(await blob.arrayBuffer())])
    const u = band.urlaube.findIndex((x) => x.id === f.urlaubId)
    const pfad = `Originale/${u + 1} ${dateiname(band.urlaube[u].name)}/${String(i + 1).padStart(4, '0')} ${dateiname(f.name)}`
    liste.push({ ...f, datei: pfad, teil: lege({ pfad, blob, crc, zeit: f.aufnahme ? new Date(f.aufnahme) : undefined }) })
  }
  const name = bandDateiname(band)
  return teile.map((dateien, i) => {
    const info: Sicherungsdatei = {
      hinweis: 'Sicherung eines Fotobuchs. "Originale" enthält die unveränderten Fotos, "Seiten" die fertigen Druckseiten. Diese Datei beschreibt Aufbau, Texte und Auswahl; Maße in Millimetern.',
      sicherungVersion: SICHERUNG_VERSION, erstellt: new Date().toISOString(), teil: i + 1, teile: teile.length,
      band: band!, fotos: liste, format: FORMATE[band!.formatId], design: designVon(band!.designVersion),
    }
    const json = new TextEncoder().encode(JSON.stringify(info, null, 2))
    const zip = baueZip([{ pfad: 'album.json', blob: new Blob([json]), crc: crc32([json]) }, ...dateien])
    return { name: `${name}${teile.length > 1 ? ` (Teil ${i + 1} von ${teile.length})` : ''}.zip`, blob: zip }
  })
}

/** Stellt einen Band als neuen Eintrag wieder her. Vorhandene Bände werden nie überschrieben. */
export async function stelleWiederHer(dateien: File[], s: Steuerung): Promise<{ bandId: string; titel: string; fotos: number }> {
  let info: Sicherungsdatei | null = null
  const eintraege = new Map<string, ZipEintrag>()
  const gefunden = new Set<number>()
  for (const d of dateien) {
    const liste = await leseZip(d)
    // Beim Neupacken kann ein Ordner davor stehen
    const j = liste.find((e) => /(^|\/)album\.json$/.test(e.pfad) && !e.pfad.startsWith('__MACOSX'))
    if (!j) throw new Error(`„${d.name}“ ist keine Fotobuch-Sicherung.`)
    const teil = JSON.parse(await (await j.lese()).text()) as Sicherungsdatei
    if (teil.sicherungVersion > SICHERUNG_VERSION) throw new Error('Die Sicherung stammt aus einer neueren App-Version. Bitte aktualisiere die App.')
    if (info && (info.band.id !== teil.band.id || info.band.geaendert !== teil.band.geaendert || info.teile !== teil.teile)) throw new Error('Die gewählten Dateien gehören nicht zur selben Sicherung.')
    info = teil
    gefunden.add(teil.teil)
    const vorsatz = j.pfad.slice(0, -'album.json'.length)
    for (const e of liste) if (e.pfad.startsWith(vorsatz)) eintraege.set(e.pfad.slice(vorsatz.length).normalize('NFC'), e)
  }
  if (!info) throw new Error('Keine Datei gewählt')
  const fehlend = Array.from({ length: info.teile }, (_, i) => i + 1).filter((t) => !gefunden.has(t))
  if (fehlend.length) throw new Error(`Es fehlt Teil ${fehlend.join(', ')} von ${info.teile}. Wähle alle Teile gemeinsam aus.`)
  designVon(info.band.designVersion)
  if (!FORMATE[info.band.formatId]) throw new Error('Das Buchformat kennt diese App-Version nicht.')

  const bandId = neueId()
  const ids = new Map(info.fotos.map((f) => [f.id, neueId()]))
  const neu = (id: string | null) => (id ? ids.get(id) ?? null : null)
  try {
    for (let i = 0; i < info.fotos.length; i++) {
      if (s.abgebrochen()) throw new Abgebrochen()
      const { datei, teil: _teil, ...f } = info.fotos[i]
      s.melde({ fertig: i, gesamt: info.fotos.length, text: f.name })
      const e = eintraege.get(datei.normalize('NFC'))
      if (!e) throw new Error(`In der Sicherung fehlt „${f.name}“.`)
      const daten = await (await e.lese()).arrayBuffer()
      if (crc32([new Uint8Array(daten)]) !== e.crc) throw new Error(`„${f.name}“ ist in der Sicherung beschädigt.`)
      const original = new Blob([daten], { type: f.typ })
      const bild = await ladeBild(original, (await leseMetadaten(daten)).drehung)
      try {
        await speichereNeuesFoto({ ...f, id: ids.get(f.id)!, bandId }, original,
          await verkleinere(bild, REGELN.vorschauPx, 0.85), await verkleinere(bild, REGELN.miniaturPx, 0.8))
      } finally { bild.frei() }
    }
    const b = ergaenze(info.band)
    await speichereBand({
      ...b, id: bandId, gesichert: info.erstellt,
      urlaube: b.urlaube.map((u) => ({
        ...u, titelFotoId: neu(u.titelFotoId),
        abschnitte: u.abschnitte.flatMap((a) => { const x = neu(a.abFotoId); return x ? [{ ...a, abFotoId: x }] : [] }),
      })),
      buch: b.buch?.map((x) => ({ ...x, plaetze: x.plaetze.map((p) => ({ ...p, fotoId: neu(p.fotoId) })) })) ?? null,
      cover: { ...b.cover, foto: { ...b.cover.foto, fotoId: neu(b.cover.foto.fotoId) } },
      auswahl: { ...b.auswahl, fotoId: neu(b.auswahl.fotoId) },
      beschriftenFotoId: neu(b.beschriftenFotoId),
    })
  } catch (e) {
    await loescheBand(bandId).catch(() => {})
    throw e
  }
  return { bandId, titel: info.band.titel, fotos: info.fotos.length }
}
