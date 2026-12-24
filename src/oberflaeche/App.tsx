import { useEffect, useState } from 'react'
import { holeMerker, setzeMerker } from '../daten/db'
import { WIDMUNG } from '../konfig/widmung'
import { BandSeite, type Reiter } from './BandSeite'
import { BandRahmen } from './BandKontext'
import { Ebenen, fehlertext, Knopf, sage } from './bausteine'
import { Regal } from './Regal'

/** Läuft die App vom Home-Bildschirm? */
export const vomHomeBildschirm = () =>
  matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

const ORT = 'fotobuch-ort'
interface Ort { bandId: string; reiter: Reiter }
const leseOrt = (): Ort | null => { try { return JSON.parse(localStorage.getItem(ORT) ?? 'null') } catch { return null } }

export function App() {
  const [ort, setOrt] = useState<Ort | null>(leseOrt)
  const [begruessung, setBegruessung] = useState<'laden' | 'widmung' | 'home' | null>('laden')
  const geh = (o: Ort | null) => {
    setOrt(o)
    try { localStorage.setItem(ORT, JSON.stringify(o)) } catch { /* nur Komfort */ }
  }
  useEffect(() => {
    void (async () => {
      try {
        const gesehen = await holeMerker<boolean>('widmungGesehen')
        setBegruessung(gesehen ? (vomHomeBildschirm() || (await holeMerker<boolean>('homeHinweisGesehen')) ? null : 'home') : 'widmung')
      } catch (e) {
        setBegruessung(null)
        void sage('Der Speicher ist nicht erreichbar', `Die App braucht den Speicher von Safari. Im privaten Modus geht das nicht. (${fehlertext(e)})`)
      }
      void navigator.storage?.persist?.().catch(() => {})
    })()
  }, [])
  if (begruessung === 'laden') return null
  return (
    <>
      {begruessung === 'widmung' ? (
        <Widmung zu={() => { void setzeMerker('widmungGesehen', true); setBegruessung(vomHomeBildschirm() ? null : 'home') }} />
      ) : begruessung === 'home' ? (
        <HomeHinweis zu={() => { void setzeMerker('homeHinweisGesehen', true); setBegruessung(null) }} />
      ) : ort ? (
        <BandRahmen key={ort.bandId} id={ort.bandId} zurueck={() => geh(null)}>
          <BandSeite reiter={ort.reiter} setReiter={(reiter) => geh({ ...ort, reiter })} zurueck={() => geh(null)} />
        </BandRahmen>
      ) : (
        <Regal oeffne={(bandId, neu) => geh({ bandId, reiter: neu ? 'fotos' : (leseReiter(bandId) ?? 'fotos') })} widmung={() => setBegruessung('widmung')} />
      )}
      <Ebenen />
    </>
  )
}

const REITER = 'fotobuch-reiter'
const leseReiter = (id: string): Reiter | null => { try { return JSON.parse(localStorage.getItem(REITER) ?? '{}')[id] ?? null } catch { return null } }
export const merkeReiter = (id: string, r: Reiter) => {
  try { localStorage.setItem(REITER, JSON.stringify({ ...JSON.parse(localStorage.getItem(REITER) ?? '{}'), [id]: r })) } catch { /* nur Komfort */ }
}

function Widmung({ zu }: { zu: () => void }) {
  return (
    <main className="start">
      <h1>{WIDMUNG.titel}</h1>
      {WIDMUNG.absaetze.map((a) => <p key={a}>{a}</p>)}
      <p className="leise">{WIDMUNG.gruss}</p>
      <Knopf art="haupt" onClick={zu}>{WIDMUNG.knopf}</Knopf>
    </main>
  )
}

function HomeHinweis({ zu }: { zu: () => void }) {
  return (
    <main className="start">
      <h1>Leg die App auf den Home-Bildschirm</h1>
      <p>Tippe in Safari auf das Teilen-Symbol und dann auf „Zum Home-Bildschirm“. Öffne die App danach von dort und lade erst dort Fotos.</p>
      <p className="leise">Fotos, die du hier in Safari lädst, tauchen in der App auf dem Home-Bildschirm nicht auf. Safari kann sie außerdem nach einiger Zeit löschen.</p>
      <Knopf onClick={zu}>Trotzdem hier weiter</Knopf>
    </main>
  )
}
