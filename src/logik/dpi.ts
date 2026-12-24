import { REGELN } from '../konfig/regeln'
import type { Ausschnitt } from '../modell/typen'

export interface Quellbereich { sx: number; sy: number; sb: number; sh: number }

/** Welcher Teil des Originals landet im Platz? In Originalpixeln. */
export function quellbereich(fotoB: number, fotoH: number, platzFormat: number, a: Ausschnitt): Quellbereich {
  const zoom = Math.max(1, a.zoom)
  const sb = Math.min(fotoB, fotoH * platzFormat) / zoom
  const sh = sb / platzFormat
  const klemm = (m: number, teil: number, ganz: number) => Math.min(Math.max(m * ganz - teil / 2, 0), Math.max(0, ganz - teil))
  return { sx: klemm(a.x, sb, fotoB), sy: klemm(a.y, sh, fotoH), sb, sh }
}

/** Effektive Auflösung im Druck */
export function effektiveDpi(fotoB: number, fotoH: number, platzMm: { b: number; h: number }, a: Ausschnitt): number {
  return quellbereich(fotoB, fotoH, platzMm.b / platzMm.h, a).sb / (platzMm.b / 25.4)
}

export type DpiStufe = 'gut' | 'gelb' | 'rot'
export const dpiStufe = (dpi: number): DpiStufe =>
  dpi < REGELN.dpi.rot ? 'rot' : dpi < REGELN.dpi.gelb ? 'gelb' : 'gut'
