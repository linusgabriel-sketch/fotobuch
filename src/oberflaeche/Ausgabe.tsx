import { useEffect, useState } from 'react'
import { holeExportdateien, holeExportstand, type Exportdatei, type Exportstand } from '../daten/db'
import { REGELN } from '../konfig/regeln'
import { baueZip } from '../export/zip'
import { Knopf, lade, mb, melde, teile } from './bausteine'

/** Fertige Dateien weitergeben: als ZIP oder in Paketen über das Teilen-Menü */
export function Ausgabe({ auftrag, name, stand, seiten, marke, nachher }: { auftrag: string; name: string; stand?: string; seiten?: number; marke: number; nachher?: () => void }) {
  const [da, setDa] = useState<{ dateien: Exportdatei[]; info: Exportstand } | null>(null)
  const [geteilt, setGeteilt] = useState<number[]>([])
  useEffect(() => {
    let aktiv = true
    void (async () => {
      const info = await holeExportstand(auftrag)
      const dateien = info ? await holeExportdateien(auftrag) : []
      if (aktiv) { setDa(info && dateien.length === info.dateien ? { dateien, info } : null); setGeteilt([]) }
    })()
    return () => { aktiv = false }
  }, [auftrag, marke])
  if (!da) return null
  if (seiten && da.info.seiten !== seiten) return <p className="hinweis rot"><b>Cover neu exportieren.</b> Das Buch hat jetzt {seiten} statt {da.info.seiten} Seiten. Damit ändert sich der Buchrücken, das alte Cover passt nicht mehr.</p>
  if (stand && da.info.stand !== stand) return <p className="hinweis warn">Seit dem letzten Export hat sich etwas geändert. Bitte exportiere noch einmal.</p>
  const alsZip = () => new File([baueZip(da.dateien.map((d) => ({ pfad: `${d.ordner}/${d.name}`, blob: d.blob, crc: d.crc })))], `${name}.zip`, { type: 'application/zip' })
  const pakete: Exportdatei[][] = []
  for (let i = 0; i < da.dateien.length; i += REGELN.teilenPaket) pakete.push(da.dateien.slice(i, i + REGELN.teilenPaket))
  return (
    <div className="stapel">
      <p className="hinweis gut">Fertig: {da.dateien.length} Bilder, {mb(da.info.bytes)}.</p>
      <h3>Als ZIP-Datei</h3>
      <div className="reihe">
        <Knopf art="haupt" onClick={async () => { const f = alsZip(); if (!(await teile([f]))) lade(f, f.name); nachher?.() }}>ZIP teilen oder sichern</Knopf>
        <Knopf onClick={() => { const f = alsZip(); lade(f, f.name); nachher?.() }}>ZIP laden</Knopf>
      </div>
      <h3>In die Fotos-App</h3>
      <p className="leise klein">Tippe die Pakete der Reihe nach an und wähle „Bilder sichern“.</p>
      <div className="reihe">
        {pakete.map((p, i) => (
          <Knopf key={i} art={geteilt.includes(i) ? 'an' : ''} onClick={async () => {
            if (await teile(p.map((d) => new File([d.blob], d.name, { type: 'image/jpeg' })))) setGeteilt((g) => [...g, i])
            else melde('Teilen geht auf diesem Gerät nicht. Nimm die ZIP-Datei.')
            nachher?.()
          }}>Paket {i + 1} von {pakete.length}{geteilt.includes(i) ? ' ✓' : ''}</Knopf>
        ))}
      </div>
    </div>
  )
}
