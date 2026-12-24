export type Rgb = [number, number, number]
export const ausHex = (h: string): Rgb => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb
export const nachHex = (c: Rgb) => '#' + c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')

const linear = (v: number) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4 }
export const helligkeit = ([r, g, b]: Rgb) => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b)
/** Kontrast von weißer Schrift auf dieser Farbe */
export const kontrastZuWeiss = (c: Rgb) => 1.05 / (helligkeit(c) + 0.05)

/** Dunkelt so wenig wie möglich ab, bis weiße Schrift gut lesbar ist */
export function abdunkeln(hex: string, kontrast = 4.5): string {
  const c = ausHex(hex)
  for (let f = 1; f > 0; f -= 0.01) {
    const d = nachHex(c.map((v) => v * f) as Rgb)
    if (kontrastZuWeiss(ausHex(d)) >= kontrast) return d
  }
  return '#000000'
}

/** Wie stark muss Schwarz darüberliegen (0..1), damit weiße Schrift den Kontrast erreicht? */
export function noetigesSchwarz(c: Rgb, kontrast: number): number {
  for (let a = 0; a < 1; a += 0.01) if (kontrastZuWeiss(c.map((v) => v * (1 - a)) as Rgb) >= kontrast) return a
  return 1
}

function hsl([r, g, b]: Rgb): [number, number, number] {
  r /= 255; g /= 255; b /= 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min
  if (!d) return [0, 0, l]
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h * 60, d / (1 - Math.abs(2 * l - 1)), l]
}
export function ausHsl(h: number, s: number, l: number): string {
  const f = (n: number) => { const k = (n + h / 30) % 12; return 255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))) }
  return nachHex([f(0), f(8), f(4)])
}
const abstand = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b))

/** Kräftige Reserve, falls das Foto selbst zu grau ist */
const RESERVE = [188, 18, 268, 340, 130, 222]

/** Drei satte, deutlich verschiedene Farben aus RGBA-Pixeln. Graue und blasse Töne zählen nicht. */
export function bandfarben(rgba: ArrayLike<number>): string[] {
  const faecher = Array.from({ length: 24 }, () => ({ gewicht: 0, x: 0, y: 0, s: 0, l: 0 }))
  let pixel = 0
  for (let i = 0; i < rgba.length; i += 4) {
    pixel++
    const [h, s, l] = hsl([rgba[i], rgba[i + 1], rgba[i + 2]])
    const satt = s * (1 - Math.abs(2 * l - 1))
    if (satt < 0.2 || l < 0.1 || l > 0.9) continue
    const f = faecher[Math.floor(h / 15) % 24], g = satt * satt
    f.gewicht += g; f.x += g * Math.cos((h * Math.PI) / 180); f.y += g * Math.sin((h * Math.PI) / 180); f.s += g * s; f.l += g * l
  }
  const toene: { h: number; s: number; l: number }[] = []
  for (const f of [...faecher].sort((a, b) => b.gewicht - a.gewicht)) {
    if (toene.length === 3 || f.gewicht < pixel * 0.0008) break
    const h = ((Math.atan2(f.y, f.x) * 180) / Math.PI + 360) % 360
    if (toene.every((t) => abstand(t.h, h) >= 28)) toene.push({ h, s: f.s / f.gewicht, l: f.l / f.gewicht })
  }
  for (const h of RESERVE) if (toene.length < 3 && toene.every((t) => abstand(t.h, h) >= 40)) toene.push({ h, s: 0.85, l: 0.35 })
  return toene.map((t) => abdunkeln(ausHsl(t.h, Math.max(0.72, t.s), Math.min(0.46, Math.max(0.26, t.l)))))
}
