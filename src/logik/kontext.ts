import { designVon } from '../buch/design'
import type { BuchDesign } from '../buch/design/typen'
import type { Buchkontext } from '../buch/seite'
import type { Messer } from '../buch/text'
import { FORMATE } from '../konfig/formate'
import type { Band, Foto } from '../modell/typen'
import { ueberschriftenJeFoto } from './fotos'

/** Alles, was die Seitengestaltung braucht. Gemeinsam für Vorschau, Prüfliste und Export. */
export function buchkontext(band: Band, fotos: Foto[], messer: Messer, design?: BuchDesign): Buchkontext {
  const ueberschriften = new Map<string, string>()
  const buch = band.buch ?? []
  const imBuch = new Set(buch.flatMap((s) => s.plaetze.flatMap((p) => (p.fotoId ? [p.fotoId] : []))))
  for (const u of band.urlaube) {
    if (!u.abschnitte.length) continue
    const jeFoto = ueberschriftenJeFoto(u, fotos.filter((f) => f.urlaubId === u.id), imBuch)
    let offen: string[] = []
    for (const s of buch.filter((x) => x.urlaubId === u.id)) {
      const hier = s.plaetze.flatMap((p) => (p.fotoId && jeFoto.has(p.fotoId) ? [jeFoto.get(p.fotoId)!] : []))
      // Beginnt der Ort mit dem Eröffnungsfoto, steht die Überschrift auf der ersten Fotoseite danach
      if (s.art === 'kapitel') { offen = hier; continue }
      if (!s.plaetze.some((p) => p.fotoId)) continue
      const alle = [...(hier.length ? [] : offen), ...hier]
      offen = []
      if (alle.length) ueberschriften.set(s.id, alle.join(' · '))
    }
  }
  return {
    band, format: FORMATE[band.formatId], design: design ?? designVon(band.designVersion),
    fotos: new Map(fotos.map((f) => [f.id, f])), ueberschriften, messer,
  }
}
