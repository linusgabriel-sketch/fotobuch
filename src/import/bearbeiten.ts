import { holeBild, holeFoto, speichereBearbeitung } from '../daten/db'
import { REGELN } from '../konfig/regeln'
import { ergebnismasse, rohmasse } from '../logik/bearbeitung'
import type { Bearbeitung, Foto } from '../modell/typen'
import { ladeBild, verkleinere, wendeAn } from './bild'
import { leseMetadaten } from './import'

/** Dreht und schneidet ein Foto. Neu entstehen nur Vorschau und Miniatur, das Original bleibt. null = zurück zum Original. */
export async function bearbeiteFoto(id: string, bearbeitung: Bearbeitung | null): Promise<Partial<Foto>> {
  const foto = await holeFoto(id), original = await holeBild('originale', id)
  if (!foto || !original) throw new Error('Das Original dieses Fotos fehlt.')
  const roh = rohmasse(foto)
  const p: Partial<Foto> = { ...(bearbeitung ? ergebnismasse(roh, bearbeitung) : roh), roh: bearbeitung ? roh : null, bearbeitung }
  const bild = wendeAn(await ladeBild(original, (await leseMetadaten(await original.arrayBuffer())).drehung), bearbeitung)
  try {
    await speichereBearbeitung({ ...foto, ...p }, await verkleinere(bild, REGELN.vorschauPx, 0.85), await verkleinere(bild, REGELN.miniaturPx, 0.8))
  } finally { bild.frei() }
  return p
}
