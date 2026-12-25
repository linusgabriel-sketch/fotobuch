import exifr from 'exifr/dist/full.esm.mjs'
import { holeFotos, speichereNeuesFoto } from '../daten/db'
import { REGELN } from '../konfig/regeln'
import { rohmasse } from '../logik/bearbeitung'
import { exifZeit } from '../logik/zeit'
import { neueId, type Foto } from '../modell/typen'
import { Abgebrochen, istVoll, type Importbericht, type Steuerung } from '../arbeit/typen'
import { Bildfehler, ladeBild, Ungeeignet, verkleinere } from './bild'

export interface Metadaten { aufnahme: string | null; subsek: string; lat: number | null; lon: number | null; drehung: number }

/** Liest EXIF aus den unveränderten Originaldaten. Das Dateidatum wird bewusst nie benutzt. */
export async function leseMetadaten(daten: ArrayBuffer): Promise<Metadaten> {
  const aus: Metadaten = { aufnahme: null, subsek: '', lat: null, lon: null, drehung: 1 }
  try {
    const e = await exifr.parse(daten, { tiff: true, exif: true, gps: true, xmp: false, icc: false, iptc: false, reviveValues: false, translateValues: false })
    if (!e) return aus
    aus.aufnahme = exifZeit(e.DateTimeOriginal) ?? exifZeit(e.CreateDate)
    aus.subsek = String(e.SubSecTimeOriginal ?? '').replace(/\D/g, '')
    if (Number.isFinite(e.latitude) && Number.isFinite(e.longitude) && (e.latitude || e.longitude)) { aus.lat = e.latitude; aus.lon = e.longitude }
    if (e.Orientation >= 1 && e.Orientation <= 8) aus.drehung = e.Orientation
  } catch { /* kein lesbares EXIF: Foto wird als "ohne Datum" markiert */ }
  return aus
}

export async function hashVon(daten: ArrayBuffer): Promise<string> {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', daten))
  return Array.from(h, (b) => b.toString(16).padStart(2, '0')).join('')
}

export async function importiere(bandId: string, urlaubId: string, dateien: File[], s: Steuerung): Promise<Importbericht> {
  const bericht: Importbericht = { neu: 0, doppelt: 0, ohneDatum: 0, fehler: [], speicherVoll: false }
  const vorhanden = await holeFotos(bandId)
  const hashes = new Set(vorhanden.map((f) => f.hash))
  // iPadOS wandelt HEIC bei jedem Laden neu um: gleiche Aufnahme auch an Zeit mit Sekundenbruchteil und Name erkennen
  const kennung = (f: Pick<Foto, 'aufnahme' | 'subsek' | 'name' | 'breite' | 'hoehe'>) =>
    f.aufnahme && f.subsek ? [f.aufnahme, f.subsek, f.name, f.breite, f.hoehe].join('|') : null
  const kennungen = new Set(vorhanden.map((f) => kennung({ ...f, ...rohmasse(f) })))
  for (let i = 0; i < dateien.length; i++) {
    if (s.abgebrochen()) break
    const datei = dateien[i]
    s.melde({ fertig: i, gesamt: dateien.length, text: datei.name })
    try {
      const daten = await datei.arrayBuffer()
      const hash = await hashVon(daten)
      if (hashes.has(hash)) { bericht.doppelt++; continue }
      const meta = await leseMetadaten(daten)
      const typ = datei.type || 'image/jpeg'
      const original = new Blob([daten], { type: typ })
      const bild = await ladeBild(original, meta.drehung)
      try {
        const foto: Foto = {
          id: neueId(), bandId, urlaubId, name: datei.name, typ, groesse: daten.byteLength,
          breite: bild.breite, hoehe: bild.hoehe, aufnahme: meta.aufnahme, subsek: meta.subsek,
          zeitQuelle: meta.aufnahme ? 'exif' : null, lat: meta.lat, lon: meta.lon, hash, entscheidung: 'offen', beschriftung: '',
        }
        const k = kennung(foto)
        if (k && kennungen.has(k)) { bericht.doppelt++; continue }
        const vorschau = await verkleinere(bild, REGELN.vorschauPx, 0.85)
        const miniatur = await verkleinere(bild, REGELN.miniaturPx, 0.8)
        await speichereNeuesFoto(foto, original, vorschau, miniatur)
        hashes.add(hash)
        if (k) kennungen.add(k)
        bericht.neu++
        if (!foto.aufnahme) bericht.ohneDatum++
      } finally { bild.frei() }
    } catch (e) {
      if (e instanceof Ungeeignet) throw e
      if (istVoll(e)) { bericht.speicherVoll = true; break }
      if (e instanceof Abgebrochen) break
      bericht.fehler.push({ name: datei.name, grund: e instanceof Bildfehler ? e.message : 'Datei konnte nicht gelesen werden' })
    }
  }
  return bericht
}
