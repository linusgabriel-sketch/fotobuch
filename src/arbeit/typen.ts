import type { FormatId } from '../konfig/formate'
import type { Bearbeitung } from '../modell/typen'

export type Auftrag =
  | { art: 'import'; bandId: string; urlaubId: string; dateien: File[] }
  | { art: 'bearbeiten'; fotoId: string; bearbeitung: Bearbeitung | null }
  | { art: 'export'; bandId: string }
  | { art: 'testseiten'; formatId: FormatId }
  | { art: 'sicherung'; bandId: string }
  | { art: 'wiederherstellen'; dateien: File[] }

export interface Fortschritt { fertig: number; gesamt: number; text: string }

export interface Steuerung {
  melde(f: Fortschritt): void
  abgebrochen(): boolean
}
export class Abgebrochen extends Error { name = 'Abgebrochen'; constructor() { super('Abgebrochen') } }

export interface Importbericht { neu: number; doppelt: number; ohneDatum: number; fehler: { name: string; grund: string }[]; speicherVoll: boolean }
export interface Exportbericht { auftrag: string; dateien: number; bytes: number }
export interface Sicherungsteil { name: string; blob: Blob }
export type Antwort =
  | { typ: 'fortschritt'; f: Fortschritt }
  | { typ: 'fertig'; ergebnis: unknown }
  | { typ: 'fehler'; name: string; text: string }

export const istVoll = (e: unknown) => {
  const n = e as { name?: string; inner?: { name?: string }; message?: string } | null
  return n?.name === 'QuotaExceededError' || n?.inner?.name === 'QuotaExceededError' || /quota/i.test(n?.message ?? '')
}
