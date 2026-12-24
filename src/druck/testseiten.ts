import type { BuchDesign } from '../buch/design/typen'
import { lageVon } from '../buch/seite'
import type { Ctx } from '../buch/zeichne'
import { PX_PRO_MM as P } from '../export/masse'
import { DRUCK, type Format } from '../konfig/formate'

const FARBE = { grund: '#ffffff', beschnitt: '#d5d8dd', schnitt: '#c8102e', skala: '#1d2025', sicher: '#1f6fb2', text: '#1d2025' }

/** Messseite: Seitenzahl, Millimeterskala ab der Schnittkante an allen vier Rändern, Schnittlinie, Sicherheitsbereich. */
export function testseite(ctx: Ctx, format: Format, nummer: number, gesamt: number, d: BuchDesign) {
  const z = DRUCK.zugabeMm
  const { breite: B, hoehe: H } = format.innen
  const lage = lageVon(nummer)
  const einzel = nummer === 1 || nummer === gesamt
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.fillStyle = FARBE.beschnitt
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height)
  ctx.save()
  ctx.scale(P, P)
  ctx.translate(z, z)
  ctx.fillStyle = FARBE.grund
  ctx.fillRect(0, 0, B, H)
  const linie = (x1: number, y1: number, x2: number, y2: number, dick: number, farbe: string) => {
    ctx.strokeStyle = farbe
    ctx.lineWidth = dick
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke()
  }
  const schreib = (t: string, x: number, y: number, mm: number, farbe: string = FARBE.text, fett = false) => {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(mm / 100, mm / 100)
    ctx.font = fett ? `800 100px "${d.schriften.titel.familie}", sans-serif` : `500 100px "${d.schriften.text.familie}", sans-serif`
    ctx.fillStyle = farbe
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(t, 0, 0)
    ctx.restore()
  }
  // Tiefenskala je Kante: wie viele Millimeter fehlen nach dem Schnitt? Von -3 bis 20
  const TIEFE = 20
  const strich = (mm: number) => (mm % 10 === 0 ? 12 : mm % 5 === 0 ? 9 : 5)
  const zahl = (mm: number) => (mm % 5 === 0 ? String(mm) : '')
  for (let mm = -z; mm <= TIEFE; mm++) {
    const l = strich(mm), dick = mm === 0 ? 0.4 : 0.15, f = mm === 0 ? FARBE.schnitt : FARBE.skala
    for (const m of [0.3, 0.7]) {
      linie(mm, H * m, mm, H * m + l, dick, f)
      linie(B - mm, H * m, B - mm, H * m + l, dick, f)
      linie(B * m, mm, B * m + l, mm, dick, f)
      linie(B * m, H - mm, B * m + l, H - mm, dick, f)
      if (zahl(mm) && mm > 0) {
        schreib(zahl(mm), mm, H * m - 2.5, 3); schreib(zahl(mm), B - mm, H * m - 2.5, 3)
        schreib(zahl(mm), B * m - 3, mm, 3); schreib(zahl(mm), B * m - 3, H - mm, 3)
      }
    }
  }
  // Längsskala entlang aller vier Kanten
  for (let mm = 0; mm <= B; mm++) { const l = mm % 10 === 0 ? 4 : mm % 5 === 0 ? 3 : 2; linie(mm, 0, mm, l, 0.12, FARBE.skala); linie(mm, H, mm, H - l, 0.12, FARBE.skala) }
  for (let mm = 0; mm <= H; mm++) { const l = mm % 10 === 0 ? 4 : mm % 5 === 0 ? 3 : 2; linie(0, mm, l, mm, 0.12, FARBE.skala); linie(B, mm, B - l, mm, 0.12, FARBE.skala) }
  ctx.strokeStyle = FARBE.schnitt
  ctx.lineWidth = 0.3
  ctx.strokeRect(0, 0, B, H)
  const s = DRUCK.sicherheitMm, f = DRUCK.sicherheitFalzMm
  const links = lage === 'links' ? s : f
  ctx.strokeStyle = FARBE.sicher
  ctx.lineWidth = 0.2
  ctx.strokeRect(links, s, B - s - f, H - 2 * s)
  schreib(String(nummer), B / 2, H / 2 - 12, 44, FARBE.text, true)
  schreib(`${format.name} · ${B} x ${H} mm · ${lage === 'links' ? 'linke' : 'rechte'} Seite`, B / 2, H / 2 + 18, 5)
  schreib(einzel ? 'Einzelseite' : `Falz ${lage === 'links' ? 'rechts' : 'links'}`, B / 2, H / 2 + 26, 5)
  schreib('Rot: Schnittkante · Blau: Sicherheitsbereich', B / 2, H / 2 + 34, 4)
  ctx.restore()
}
