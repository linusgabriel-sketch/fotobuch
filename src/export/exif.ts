/** Kleiner EXIF-Block: Aufnahmezeit, 300 dpi, sRGB. Drehung und Ort nur für Testbilder. */
export interface ExifAngaben { zeit?: string; dpi: number; drehung?: number; lat?: number; lon?: number }

export function exifBlock(e: ExifAngaben): Uint8Array {
  type Eintrag = [tag: number, typ: number, anzahl: number, daten: number[]]
  const u16 = (v: number) => [v >> 8, v & 255]
  const u32 = (v: number) => [(v >>> 24) & 255, (v >> 16) & 255, (v >> 8) & 255, v & 255]
  const text = (t: number, s: string): Eintrag => { const b = [...s].map((c) => c.charCodeAt(0)); b.push(0); return [t, 2, b.length, b] }
  const kurz = (t: number, v: number): Eintrag => [t, 3, 1, u16(v)]
  const lang = (t: number, v: number): Eintrag => [t, 4, 1, u32(v)]
  const bruch = (t: number, ...w: [number, number][]): Eintrag => [t, 5, w.length, w.flatMap(([a, b]) => [...u32(a), ...u32(b)])]
  const ifd = (liste: Eintrag[], start: number) => {
    liste.sort((a, b) => a[0] - b[0])
    const kopf: number[] = [...u16(liste.length)]
    const daten: number[] = []
    const datenStart = start + 2 + liste.length * 12 + 4
    for (const [tag, typ, n, d] of liste) {
      kopf.push(...u16(tag), ...u16(typ), ...u32(n))
      if (d.length <= 4) kopf.push(...d, ...Array(4 - d.length).fill(0))
      else {
        kopf.push(...u32(datenStart + daten.length))
        daten.push(...d)
        if (daten.length % 2) daten.push(0)
      }
    }
    return [...kopf, 0, 0, 0, 0, ...daten]
  }
  const exif: Eintrag[] = [kurz(0xa001, 1)]
  const haupt: Eintrag[] = [bruch(0x11a, [e.dpi, 1]), bruch(0x11b, [e.dpi, 1]), kurz(0x128, 2)]
  if (e.drehung) haupt.push(kurz(0x112, e.drehung))
  if (e.zeit) {
    const z = e.zeit.replace('T', ' ').replace(/-/g, ':')
    haupt.push(text(0x132, z))
    exif.push(text(0x9003, z), text(0x9004, z))
  }
  const gps: Eintrag[] = []
  if (e.lat !== undefined && e.lon !== undefined) {
    const grad = (v: number): [number, number][] => {
      const a = Math.abs(v), g = Math.floor(a), m = Math.floor((a - g) * 60)
      return [[g, 1], [m, 1], [Math.round(((a - g) * 60 - m) * 6000), 100]]
    }
    gps.push(text(1, e.lat < 0 ? 'S' : 'N'), bruch(2, ...grad(e.lat)), text(3, e.lon < 0 ? 'W' : 'E'), bruch(4, ...grad(e.lon)))
  }
  // Zeiger auf Unterverzeichnisse: erst Länge bestimmen, dann einsetzen
  const mitZeigern = (a: number, b: number) => [...haupt, lang(0x8769, a), ...(gps.length ? [lang(0x8825, b)] : [])]
  const l0 = ifd(mitZeigern(0, 0), 8).length
  const l1 = ifd(exif, 0).length
  const tiff = [
    0x4d, 0x4d, 0, 42, 0, 0, 0, 8,
    ...ifd(mitZeigern(8 + l0, 8 + l0 + l1), 8), ...ifd(exif, 8 + l0),
    ...(gps.length ? ifd(gps, 8 + l0 + l1) : []),
  ]
  return new Uint8Array([0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff])
}
