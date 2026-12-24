/** ZIP ohne Kompression (JPGs sind schon komprimiert). Setzt nur Blob-Verweise zusammen, lädt nichts in den Speicher. */
const TAB = new Uint32Array(256).map((_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1
  return n >>> 0
})
export function crc32(teile: Uint8Array[]): number {
  let c = 0xffffffff
  for (const t of teile) for (let i = 0; i < t.length; i++) c = TAB[(c ^ t[i]) & 255] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

export interface ZipDatei { pfad: string; blob: Blob; crc: number; zeit?: Date }

export function baueZip(dateien: ZipDatei[]): Blob {
  const teile: BlobPart[] = []
  const verzeichnis: Uint8Array<ArrayBuffer>[] = []
  let ort = 0
  for (const d of dateien) {
    const name = new TextEncoder().encode(d.pfad)
    const z = d.zeit ?? new Date()
    const zeit = (z.getHours() << 11) | (z.getMinutes() << 5) | (z.getSeconds() >> 1)
    const datum = ((z.getFullYear() - 1980) << 9) | ((z.getMonth() + 1) << 5) | z.getDate()
    const kopf = (zentral: boolean) => {
      const k = new Uint8Array((zentral ? 46 : 30) + name.length)
      const v = new DataView(k.buffer)
      let p = 0
      const a = (n: number) => { v.setUint16(p, n, true); p += 2 }
      const b = (n: number) => { v.setUint32(p, n, true); p += 4 }
      b(zentral ? 0x02014b50 : 0x04034b50)
      if (zentral) a(20)
      a(20); a(0x0800); a(0); a(zeit); a(datum); b(d.crc); b(d.blob.size); b(d.blob.size); a(name.length); a(0)
      if (zentral) { a(0); a(0); a(0); b(0); b(ort) }
      k.set(name, p)
      return k
    }
    const lokal = kopf(false)
    verzeichnis.push(kopf(true))
    teile.push(lokal, d.blob)
    ort += lokal.length + d.blob.size
  }
  const groesse = verzeichnis.reduce((s, v) => s + v.length, 0)
  if (ort + groesse > 0xfffffffe || dateien.length > 65534) throw new Error('ZIP-Datei zu groß')
  const ende = new DataView(new ArrayBuffer(22))
  ende.setUint32(0, 0x06054b50, true)
  ende.setUint16(8, dateien.length, true)
  ende.setUint16(10, dateien.length, true)
  ende.setUint32(12, groesse, true)
  ende.setUint32(16, ort, true)
  return new Blob([...teile, ...verzeichnis, ende.buffer as ArrayBuffer], { type: 'application/zip' })
}

export interface ZipEintrag { pfad: string; crc: number; lese(): Promise<Blob> }

export async function leseZip(zip: Blob): Promise<ZipEintrag[]> {
  const defekt = () => new Error('Das ist keine vollständige ZIP-Datei')
  const schluss = new DataView(await zip.slice(Math.max(0, zip.size - 66000)).arrayBuffer())
  let e = schluss.byteLength - 22
  while (e >= 0 && schluss.getUint32(e, true) !== 0x06054b50) e--
  if (e < 0) throw defekt()
  const anzahl = schluss.getUint16(e + 10, true), groesse = schluss.getUint32(e + 12, true), ort = schluss.getUint32(e + 16, true)
  const v = new DataView(await zip.slice(ort, ort + groesse).arrayBuffer())
  const aus: ZipEintrag[] = []
  for (let i = 0, p = 0; i < anzahl; i++) {
    if (p + 46 > v.byteLength || v.getUint32(p, true) !== 0x02014b50) throw defekt()
    const art = v.getUint16(p + 10, true), crc = v.getUint32(p + 16, true), gepackt = v.getUint32(p + 20, true)
    const nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), kl = v.getUint16(p + 32, true), kopf = v.getUint32(p + 42, true)
    const pfad = new TextDecoder().decode(new Uint8Array(v.buffer, p + 46, nl))
    p += 46 + nl + xl + kl
    aus.push({
      pfad, crc,
      async lese() {
        const l = new DataView(await zip.slice(kopf, kopf + 30).arrayBuffer())
        if (l.byteLength < 30 || l.getUint32(0, true) !== 0x04034b50) throw defekt()
        const start = kopf + 30 + l.getUint16(26, true) + l.getUint16(28, true)
        const roh = zip.slice(start, start + gepackt)
        if (roh.size !== gepackt) throw defekt()
        if (art === 0) return roh
        if (art === 8) return new Response(roh.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob()
        throw new Error('Unbekannte ZIP-Kompression')
      },
    })
  }
  return aus
}
