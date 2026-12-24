import { useEffect, useState } from 'react'
import { holeBaende, loescheBand } from '../daten/db'
import type { Ziel } from '../logik/pruefen'
import { ampel, begrenze, vorschlagSeiten } from '../logik/seitenzahl'
import { preisText } from '../logik/preis'
import { jahrVon } from '../modell/typen'
import { merkeReiter } from './App'
import { Auswaehlen } from './Auswaehlen'
import { useBand } from './BandKontext'
import { Dialog, Feld, frage, Knopf, Text } from './bausteine'
import { Fotos } from './Fotos'

const Spaeter = (_: object) => <p className="leise">Kommt in der nächsten Etappe.</p>
const Gliedern = Spaeter, CoverReiter = Spaeter
const Buch = Spaeter as (p: { sprung: unknown }) => React.JSX.Element
const Beschriften = Spaeter as (p: { zumBuch: (s: string, f?: string) => void }) => React.JSX.Element
const Abschluss = Spaeter as (p: { springe: (z: Ziel) => void }) => React.JSX.Element

export type Reiter = 'fotos' | 'auswahl' | 'gliedern' | 'buch' | 'beschriften' | 'cover' | 'abschluss'
const REITER: [Reiter, string][] = [['fotos', 'Fotos'], ['auswahl', 'Auswählen'], ['gliedern', 'Gliedern'], ['buch', 'Buch'], ['beschriften', 'Beschriften'], ['cover', 'Cover'], ['abschluss', 'Prüfen & Export']]

export function BandSeite({ reiter, setReiter, zurueck }: { reiter: Reiter; setReiter: (r: Reiter) => void; zurueck: () => void }) {
  const { band } = useBand()
  const [angaben, setAngaben] = useState(false)
  const [sprung, setSprung] = useState<{ seiteId: string; fotoId?: string } | null>(null)
  useEffect(() => { merkeReiter(band.id, reiter) }, [band.id, reiter])
  const springe = (z: Ziel) => {
    if (z.zu === 'seite') { setSprung({ seiteId: z.seiteId, fotoId: z.fotoId }); setReiter('buch') } else setReiter(z.zu)
  }
  const fest = reiter === 'auswahl' || reiter === 'buch'
  return (
    <div className="schirm">
      <header className="kopf">
        <Knopf art="blank" onClick={zurueck}>‹ Regal</Knopf>
        <h1>Band {band.nummer} · {band.titel}</h1>
        <Knopf onClick={() => setAngaben(true)}>Angaben</Knopf>
      </header>
      <nav className="reiter">{REITER.map(([k, n]) => <button type="button" key={k} className={k === reiter ? 'an' : ''} aria-current={k === reiter ? 'page' : undefined} onClick={() => { setSprung(null); setReiter(k) }}>{n}</button>)}</nav>
      <main className={`inhalt ${fest ? 'fest' : ''}`} key={reiter}>
        {reiter === 'fotos' && <Fotos weiter={() => setReiter('auswahl')} />}
        {reiter === 'auswahl' && <Auswaehlen zuFotos={() => setReiter('fotos')} />}
        {reiter === 'gliedern' && <Gliedern />}
        {reiter === 'buch' && <Buch sprung={sprung} />}
        {reiter === 'beschriften' && <Beschriften zumBuch={(seiteId, fotoId) => springe({ zu: 'seite', seiteId, fotoId })} />}
        {reiter === 'cover' && <CoverReiter />}
        {reiter === 'abschluss' && <Abschluss springe={springe} />}
      </main>
      <Bilderrahmen />
      {angaben && <Angaben zu={() => setAngaben(false)} geloescht={zurueck} />}
    </div>
  )
}

/** Dauerhaft sichtbar: gewählte Fotos, Seiten, Preis, Ampel */
function Bilderrahmen() {
  const { band, format, gewaehlt, ordneNeu, aendere } = useBand()
  const vorschlag = vorschlagSeiten(gewaehlt.length, format)
  const seiten = band.buch?.length ?? begrenze(band.seitenWunsch ?? vorschlag, format)
  const a = ampel(gewaehlt.length, seiten, format)
  const setze = (n: number | null) => (band.buch ? ordneNeu(n) : aendere({ seitenWunsch: n }))
  const { min, max, schritt } = format.seiten
  return (
    <footer className="rahmen" aria-label="Bilderrahmen">
      <span><b>{gewaehlt.length}</b> {gewaehlt.length === 1 ? 'Foto' : 'Fotos'}</span>
      <span className="reihe">
        <Knopf aria-label="Weniger Seiten" disabled={seiten <= min} onClick={() => setze(begrenze(seiten - schritt, format))}>−</Knopf>
        <span><b>{seiten}</b> Seiten</span>
        <Knopf aria-label="Mehr Seiten" disabled={seiten >= max} onClick={() => setze(begrenze(seiten + schritt, format))}>+</Knopf>
        {band.seitenWunsch !== null && vorschlag !== seiten && <Knopf art="blank" onClick={() => setze(null)}>Vorschlag: {vorschlag}</Knopf>}
      </span>
      <span title={format.preis ? `Stand ${format.preis.stand}, ohne Versand` : undefined}><b>{preisText(seiten, format)}</b>{format.preis && <span className="leise"> ohne Versand</span>}</span>
      <span className="rat"><i className={`ampel ${a.farbe}`} aria-hidden />{a.rat}</span>
    </footer>
  )
}

function Angaben({ zu, geloescht }: { zu: () => void; geloescht: () => void }) {
  const { band, format, aendere } = useBand()
  const [doppelt, setDoppelt] = useState(false)
  useEffect(() => { void holeBaende().then((b) => setDoppelt(b.some((x) => x.id !== band.id && x.nummer === band.nummer))) }, [band.id, band.nummer])
  const zahl = (s: string) => (/^\d+$/.test(s) ? Number(s) : null)
  return (
    <Dialog titel="Angaben zum Band" zu={zu}>
      <Feld name="Titel"><Text wert={band.titel} aendere={(titel) => aendere({ titel })} /></Feld>
      <Feld name="Untertitel"><Text wert={band.untertitel} aendere={(untertitel) => aendere({ untertitel })} /></Feld>
      <div className="reihe">
        <div style={{ flex: 1 }}><Feld name="Bandnummer"><Text wert={String(band.nummer)} aendere={(s) => { const n = zahl(s); if (n) aendere({ nummer: n }) }} /></Feld></div>
        <div style={{ flex: 1 }}><Feld name="Jahr"><Text wert={String(jahrVon(band))} aendere={(s) => { if (/^\d{4}$/.test(s)) aendere({ jahr: Number(s) }); else if (!s) aendere({ jahr: null }) }} /></Feld></div>
      </div>
      {doppelt && <p className="hinweis warn">Band {band.nummer} gibt es schon einmal im Regal.</p>}
      <p className="leise klein">{format.name}, {format.einband} · Buchdesign {band.designVersion}{format.geprueft ? '' : ' · Format noch nicht am dm-Editor geprüft'}</p>
      <div className="reihe weit">
        <Knopf art="haupt" onClick={zu}>Fertig</Knopf>
        <Knopf art="gefahr" onClick={async () => {
          const text = band.gesichert ? 'Alle Fotos und Seiten dieses Bandes verschwinden aus der App. Deine Sicherungsdatei bleibt.' : 'Von diesem Band gibt es noch keine Sicherung. Alle Seiten, Texte und Entscheidungen gehen verloren.'
          if (await frage({ titel: `Band ${band.nummer} „${band.titel}“ löschen?`, text, ja: 'Endgültig löschen', nein: 'Behalten', gefahr: true })) { await loescheBand(band.id); geloescht() }
        }}>Band löschen</Knopf>
      </div>
    </Dialog>
  )
}
