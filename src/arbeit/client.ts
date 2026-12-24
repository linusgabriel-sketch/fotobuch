import { Abgebrochen, istVoll, type Antwort, type Auftrag, type Fortschritt } from './typen'

export class SpeicherVoll extends Error {
  name = 'SpeicherVoll'
  constructor() { super('Der Speicher auf dem iPad ist voll. Sichere fertige Bände, lösche sie hier oder schaffe in den iPad-Einstellungen Platz. Versuche es danach noch einmal.') }
}

export interface Laufend<T> { fertig: Promise<T>; abbrechen(): void }

/** Fehler, nach denen sich ein zweiter Versuch im Hauptprogramm lohnt */
const imHauptprogramm = (name: string, text: string) =>
  name === 'Ungeeignet' || name === 'WorkerFehler' || /Schrift/.test(text)

export function starte<T>(auftrag: Auftrag, melde: (f: Fortschritt) => void): Laufend<T> {
  let abbruch = false
  let w: Worker | null = null
  const wach = haltWach()
  const direkt = async () => {
    const { fuehreAuftragAus } = await import('./ausfuehren')
    try {
      return (await fuehreAuftragAus(auftrag, { melde, abgebrochen: () => abbruch })) as T
    } catch (e) { throw istVoll(e) ? new SpeicherVoll() : e }
  }
  const imWorker = () => new Promise<T>((ja, nein) => {
    try { w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }) } catch { nein({ name: 'WorkerFehler', message: '' }); return }
    w.onerror = () => nein({ name: 'WorkerFehler', message: '' })
    w.onmessage = (e: MessageEvent<Antwort>) => {
      const a = e.data
      if (a.typ === 'fortschritt') melde(a.f)
      else if (a.typ === 'fertig') ja(a.ergebnis as T)
      else nein({ name: a.name, message: a.text })
    }
    w.postMessage(auftrag)
  })
  const fertig = imWorker().catch((e: Error) => {
    w?.terminate()
    if (e.name === 'Abgebrochen' || abbruch) throw new Abgebrochen()
    if (e.name === 'Voll') throw new SpeicherVoll()
    if (imHauptprogramm(e.name, e.message)) return direkt()
    throw new Error(e.message)
  }).finally(() => { w?.terminate(); void wach.then((f) => f()) })
  return { fertig, abbrechen: () => { abbruch = true; w?.postMessage('abbrechen') } }
}

/** Hält den Bildschirm an, sonst friert iPadOS lange Arbeiten ein */
async function haltWach(): Promise<() => void> {
  try {
    const s = await navigator.wakeLock.request('screen')
    return () => void s.release().catch(() => {})
  } catch { return () => {} }
}
