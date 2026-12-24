import type { BuchDesign } from './typen'
import { v1 } from './v1'

/** Alle Designs, die es je gab. Alte Versionen nie löschen oder ändern. */
export const DESIGNS: Record<number, BuchDesign> = { 1: v1 }

/** Neue Bände bekommen dieses Design. */
export const AKTUELLES_DESIGN = 1

export function designVon(version: number, designs = DESIGNS): BuchDesign {
  const d = designs[version]
  if (!d) throw new Error(`Buchdesign ${version} fehlt in dieser App-Version. Bitte die App aktualisieren.`)
  return d
}
