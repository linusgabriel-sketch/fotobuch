import { designVon } from '../buch/design'
import type { BuchDesign } from '../buch/design/typen'
import { vorlageVon, type Buchkontext } from '../buch/seite'
import type { Messer } from '../buch/text'
import { FORMATE } from '../konfig/formate'
import type { Band, Foto, Seite } from '../modell/typen'
import { ueberschriftenJeFoto } from './fotos'

/** Alles, was die Seitengestaltung braucht. Gemeinsam für Vorschau, Prüfliste und Export. */
export function buchkontext(band: Band, fotos: Foto[], messer: Messer): Buchkontext {
  const design = designVon(band.designVersion)
  return {
    band, format: FORMATE[band.formatId], design, fotos: new Map(fotos.map((f) => [f.id, f])),
    ...verteileBanner(band, fotos, design), messer,
  }
}

/** Legt fest, auf welcher Seite welches Ortsbanner liegt */
function verteileBanner(band: Band, fotos: Foto[], d: BuchDesign): Pick<Buchkontext, 'banner' | 'ortOhnePlatz'> {
  const banner = new Map<string, string>()
  const ortOhnePlatz = new Set<string>()
  const buch = band.buch ?? []
  // Fotos im Auftakt zählen nicht: das Banner liegt auf der ersten normalen Seite des Ortes
  const imBuch = new Set(buch.filter((s) => s.art === 'inhalt').flatMap((s) => s.plaetze.flatMap((p) => (p.fotoId ? [p.fotoId] : []))))
  /** Banner liegen nur auf normalen Fotoseiten, nicht über großem Text */
  const traegt = (s: Seite | undefined) => !!s && s.art === 'inhalt' && !!vorlageVon(d, s.vorlageId) && vorlageVon(d, s.vorlageId)!.text !== 'oben'
  /** Seite selbst, sonst die gegenüberliegende Seite der Doppelseite */
  const lege = (i: number, ort: string) => {
    const gegenueber = i % 2 ? i + 1 : i - 1 // Index 1 und 2 bilden Seite 2 und 3
    const ziel = [i, gegenueber].find((j) => traegt(buch[j]) && buch[j].urlaubId === buch[i].urlaubId && !banner.has(buch[j].id))
    if (ziel === undefined) return false
    banner.set(buch[ziel].id, ort)
    return true
  }
  const ortAb = new Map<number, string>()
  for (const u of band.urlaube) {
    if (!u.abschnitte.length) continue
    const jeFoto = ueberschriftenJeFoto(u, fotos.filter((f) => f.urlaubId === u.id), imBuch)
    buch.forEach((s, i) => {
      if (s.urlaubId !== u.id || s.art !== 'inhalt') return
      const hier = s.plaetze.flatMap((p) => (p.fotoId && jeFoto.has(p.fotoId) ? [jeFoto.get(p.fotoId)!] : []))
      if (!hier.length) return
      ortAb.set(i, hier.at(-1)!)
      if (hier.length > 1 || !lege(i, hier[0])) ortOhnePlatz.add(s.id)
    })
  }
  if (band.ortUeberall) {
    let ort = '', urlaub: string | null = null
    for (let i = 1; i < buch.length - 1; i += 2) {
      const paar = [i, i + 1].filter((j) => j < buch.length - 1)
      if (buch[i].urlaubId !== urlaub) { ort = ''; urlaub = buch[i].urlaubId }
      if (ort && !paar.some((j) => banner.has(buch[j].id))) lege(i, ort)
      for (const j of paar) ort = ortAb.get(j) ?? ort
    }
  }
  return { banner, ortOhnePlatz }
}
