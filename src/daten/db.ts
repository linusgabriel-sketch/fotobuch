import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { Band, Foto } from '../modell/typen'
import { ergaenze } from './altbestand'

export type Bildart = 'originale' | 'vorschauen' | 'miniaturen'

/** Fertig gerendertes JPG des letzten Exports */
export interface Exportdatei {
  schluessel: string
  auftrag: string
  reihe: number
  ordner: string
  name: string
  blob: Blob
  crc: number
}
/** Merkt sich, zu welchem Stand die fertigen Dateien gehören */
export interface Exportstand { id: string; auftrag: string; stand: string; seiten: number; dateien: number; bytes: number; fertigAm: string }

interface Schema extends DBSchema {
  baende: { key: string; value: Band }
  fotos: { key: string; value: Foto; indexes: { band: string } }
  originale: { key: string; value: Blob }
  vorschauen: { key: string; value: Blob }
  miniaturen: { key: string; value: Blob }
  exporte: { key: string; value: Exportdatei; indexes: { auftrag: string } }
  merker: { key: string; value: unknown }
}

let verbindung: Promise<IDBPDatabase<Schema>> | null = null

export function db() {
  verbindung ??= openDB<Schema>('fotobuch', 1, {
    upgrade(d) {
      d.createObjectStore('baende', { keyPath: 'id' })
      d.createObjectStore('fotos', { keyPath: 'id' }).createIndex('band', 'bandId')
      d.createObjectStore('originale')
      d.createObjectStore('vorschauen')
      d.createObjectStore('miniaturen')
      d.createObjectStore('exporte', { keyPath: 'schluessel' }).createIndex('auftrag', 'auftrag')
      d.createObjectStore('merker')
    },
    // Safari beendet Verbindungen im Hintergrund manchmal: dann neu öffnen
    terminated() { verbindung = null },
  }).catch((e) => { verbindung = null; throw e })
  return verbindung
}

export const holeBaende = async () => (await (await db()).getAll('baende')).map(ergaenze).sort((a, b) => a.nummer - b.nummer || a.angelegt.localeCompare(b.angelegt))
export const holeBand = async (id: string) => { const b = await (await db()).get('baende', id); return b && ergaenze(b) }
export const speichereBand = async (b: Band) => { await (await db()).put('baende', b) }
export const holeFotos = async (bandId: string) => (await db()).getAllFromIndex('fotos', 'band', bandId)
export const holeFoto = async (id: string) => (await db()).get('fotos', id)
export const speichereFoto = async (f: Foto) => { await (await db()).put('fotos', f) }
export const speichereFotos = async (liste: Foto[]) => {
  const tx = (await db()).transaction('fotos', 'readwrite')
  for (const f of liste) void tx.store.put(f)
  await tx.done
}
export const holeBild = async (art: Bildart, id: string) => (await db()).get(art, id)

/** Foto und seine drei Bilder landen gemeinsam oder gar nicht in der Datenbank */
export async function speichereNeuesFoto(f: Foto, original: Blob, vorschau: Blob, miniatur: Blob) {
  const tx = (await db()).transaction(['fotos', 'originale', 'vorschauen', 'miniaturen'], 'readwrite')
  void tx.objectStore('fotos').put(f)
  void tx.objectStore('originale').put(original, f.id)
  void tx.objectStore('vorschauen').put(vorschau, f.id)
  void tx.objectStore('miniaturen').put(miniatur, f.id)
  await tx.done
}

/** Bearbeitetes Foto mit neuer Vorschau und Miniatur, gemeinsam oder gar nicht */
export async function speichereBearbeitung(f: Foto, vorschau: Blob, miniatur: Blob) {
  const tx = (await db()).transaction(['fotos', 'vorschauen', 'miniaturen'], 'readwrite')
  void tx.objectStore('fotos').put(f)
  void tx.objectStore('vorschauen').put(vorschau, f.id)
  void tx.objectStore('miniaturen').put(miniatur, f.id)
  await tx.done
}

export async function loescheFotos(ids: string[]) {
  const tx = (await db()).transaction(['fotos', 'originale', 'vorschauen', 'miniaturen'], 'readwrite')
  for (const id of ids) for (const s of ['fotos', 'originale', 'vorschauen', 'miniaturen'] as const) void tx.objectStore(s).delete(id)
  await tx.done
}

export async function loescheBand(id: string) {
  const ids = await (await db()).getAllKeysFromIndex('fotos', 'band', id)
  await loescheFotos(ids)
  if (await holeExportstand(id)) await loescheExport()
  await (await db()).delete('baende', id)
}

/** Es gibt immer nur einen gespeicherten Export, sonst liefe der Speicher voll */
export async function loescheExport() {
  const tx = (await db()).transaction(['exporte', 'merker'], 'readwrite')
  void tx.objectStore('exporte').clear()
  for (const k of await tx.objectStore('merker').getAllKeys()) if (String(k).startsWith('export:')) void tx.objectStore('merker').delete(k)
  await tx.done
}
export const speichereExportdatei = async (e: Exportdatei) => { await (await db()).put('exporte', e) }
export const holeExportdateien = async (auftrag: string) =>
  (await (await db()).getAllFromIndex('exporte', 'auftrag', auftrag)).sort((a, b) => a.reihe - b.reihe)
export const holeExportstand = (auftrag: string) => holeMerker<Exportstand>('export:' + auftrag)
export const holeMerker = async <T,>(k: string) => (await (await db()).get('merker', k)) as T | undefined
export const setzeMerker = async (k: string, v: unknown) => { await (await db()).put('merker', v, k) }
