import { fuehreAuftragAus } from './ausfuehren'
import { istVoll, type Antwort, type Auftrag } from './typen'

let abbruch = false
const sende = (a: Antwort) => (self as unknown as Worker).postMessage(a)

self.onmessage = async (e: MessageEvent<Auftrag | 'abbrechen'>) => {
  if (e.data === 'abbrechen') { abbruch = true; return }
  try {
    const ergebnis = await fuehreAuftragAus(e.data, { melde: (f) => sende({ typ: 'fortschritt', f }), abgebrochen: () => abbruch })
    sende({ typ: 'fertig', ergebnis })
  } catch (x) {
    const f = x as Error
    sende({ typ: 'fehler', name: istVoll(x) ? 'Voll' : f?.name ?? 'Error', text: f?.message ?? String(x) })
  }
}
