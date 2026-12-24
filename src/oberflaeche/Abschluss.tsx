import { useMemo, useState } from 'react'
import type { Exportbericht, Sicherungsteil } from '../arbeit/typen'
import { rueckentext } from '../buch/seite'
import { ANBIETER } from '../druck'
import { bandDateiname } from '../export/sicherung'
import { DRUCK } from '../konfig/formate'
import { pruefe, type Ziel } from '../logik/pruefen'
import { datumText } from '../logik/zeit'
import { Ausgabe } from './Ausgabe'
import { useBand } from './BandKontext'
import { arbeite, frage, Knopf, kopiere, lade, mb, melde, teile } from './bausteine'

export function Abschluss({ springe }: { springe: (z: Ziel) => void }) {
  const { band, kontext, format, aendere } = useBand()
  const befunde = useMemo(() => pruefe(kontext), [kontext])
  const rot = befunde.filter((b) => b.stufe === 'rot').length
  const [marke, setMarke] = useState(0)
  const [sicherung, setSicherung] = useState<Sicherungsteil[] | null>(null)
  const seiten = band.buch?.length ?? 0
  const ruecken = rueckentext(band, kontext.design)
  const innen = ANBIETER.planeInnenseiten(seiten).length
  const hilfe = ANBIETER.bestellhilfe({ format, seitenzahl: seiten, rueckentext: ruecken, dateien: innen })
  const ungesichert = !band.gesichert || band.gesichert < band.geaendert
  const [hinweis, setHinweis] = useState(false)

  const exportiere = async () => {
    if (rot && !(await frage({ titel: 'Trotzdem exportieren?', text: `Die Prüfliste zeigt noch ${rot === 1 ? 'einen roten Punkt' : `${rot} rote Punkte`}. Im gedruckten Buch wäre das zu sehen.`, ja: 'Trotzdem exportieren', nein: 'Erst ansehen', gefahr: true }))) return
    const r = await arbeite<Exportbericht>('Seiten werden gerendert', { art: 'export', bandId: band.id })
    setMarke((m) => m + 1)
    if (r) setHinweis(true)
  }
  const sichere = async () => {
    const teileListe = await arbeite<Sicherungsteil[]>('Band wird gesichert', { art: 'sicherung', bandId: band.id })
    setMarke((m) => m + 1)
    if (teileListe) setSicherung(teileListe)
  }
  const gibWeiter = async (t: Sicherungsteil, i: number) => {
    const f = new File([t.blob], t.name, { type: 'application/zip' })
    if (!(await teile([f]))) lade(f, t.name)
    if (i === sicherung!.length - 1 && await frage({ titel: 'Ist die Sicherung angekommen?', text: 'Sieh kurz in der Dateien-App nach, ob alle Teile da sind. Erst dann merkt sich die App den Band als gesichert.', ja: 'Ja, alles da', nein: 'Noch nicht' })) {
      aendere({ gesichert: new Date().toISOString() }, true)
      setHinweis(false)
      melde('Der Band ist gesichert')
    }
  }
  return (
    <div className="mitte stapel">
      <section className="karte">
        <h2>1. Prüfen</h2>
        {!befunde.length && <p className="hinweis gut">Alles in Ordnung. Das Buch ist bereit für den Export.</p>}
        {befunde.map((b, i) => (
          <button type="button" className="befund" key={i} onClick={() => springe(b.ziel)}>
            <i className={`ampel ${b.stufe}`} aria-label={b.stufe === 'rot' ? 'Fehler' : 'Hinweis'} /><span><b>{b.titel}</b><br /><span className="leise klein">{b.text}</span></span><span aria-hidden>›</span>
          </button>
        ))}
      </section>
      <section className="karte">
        <h2>2. Exportieren</h2>
        {!format.geprueft && <p className="hinweis warn">Das Format {format.name} ist noch nicht am dm-Editor geprüft. Teste es zuerst mit den Testseiten.</p>}
        <p className="leise">{innen} Bilder für innen und 2 für das Cover, {DRUCK.dpi} dpi. Das dauert ein paar Minuten. Lass die App dabei geöffnet.</p>
        <Knopf art="haupt" disabled={!seiten} onClick={exportiere}>Seiten exportieren</Knopf>
        <Ausgabe auftrag={band.id} name={`${bandDateiname(band)} Druck`} stand={band.geaendert} marke={marke} nachher={() => setHinweis(true)} />
      </section>
      {seiten > 0 && (
        <section className="karte">
          <h2>3. Bei dm bestellen</h2>
          <dl className="angaben">{hilfe.angaben.map(([k, v]) => [<dt key={k}>{k}</dt>, <dd key={k + 'v'}>{v}</dd>])}</dl>
          <Knopf onClick={() => kopiere(ruecken)}>Rückentext kopieren</Knopf>
          <Checkliste key={band.id} punkte={hilfe.schritte} />
        </section>
      )}
      <section className="karte">
        <h2>4. Sichern</h2>
        {ungesichert
          ? <p className={`hinweis ${hinweis ? 'rot' : 'warn'}`}>{band.gesichert ? 'Seit der letzten Sicherung hat sich der Band geändert.' : 'Von diesem Band gibt es noch keine Sicherung.'} {hinweis && 'Der Export enthält nur die Druckseiten. Sichere jetzt auch den Band, damit Originale und Texte nicht verloren gehen.'}</p>
          : <p className="hinweis gut">Gesichert am {datumText(band.gesichert!)}.</p>}
        <p className="leise">Die Sicherung enthält alle Originalfotos, die fertigen Seiten als JPG und eine lesbare Beschreibung. Damit lässt sich der Band auch in vielen Jahren wiederherstellen.</p>
        <Knopf art={ungesichert ? 'haupt' : ''} onClick={sichere}>Sicherung erstellen</Knopf>
        {sicherung && <div className="reihe">{sicherung.map((t, i) => <Knopf key={t.name} onClick={() => gibWeiter(t, i)}>{sicherung.length > 1 ? `Teil ${i + 1} von ${sicherung.length}` : 'Sicherung speichern'} ({mb(t.blob.size)})</Knopf>)}</div>}
      </section>
    </div>
  )
}

function Checkliste({ punkte }: { punkte: { titel: string; text: string }[] }) {
  const [ab, setAb] = useState<number[]>([])
  return <div>{punkte.map((p, i) => (
    <label className="haken" key={p.titel} style={{ padding: 'var(--a2) 0' }}>
      <input type="checkbox" checked={ab.includes(i)} onChange={() => setAb((a) => (a.includes(i) ? a.filter((x) => x !== i) : [...a, i]))} />
      <span><b>{p.titel}</b><br /><span className="leise">{p.text}</span></span>
    </label>
  ))}</div>
}
