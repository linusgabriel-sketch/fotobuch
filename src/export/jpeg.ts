/**
 * Baseline-JPEG-Encoder (4:4:4), der Zeilenblock für Zeilenblock arbeitet.
 * Grund: Safari auf dem iPad erlaubt je nach Version nur 16,7 Megapixel große Canvas,
 * eine Doppelseite hat 17,1. So braucht es nie ein Canvas in voller Größe.
 */
const ZZ = [0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40, 48, 41, 34, 27, 20, 13, 6, 7, 14, 21, 28, 35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51, 58, 59, 52, 45, 38, 31, 39, 46, 53, 60, 61, 54, 47, 55, 62, 63]
const QY = [16, 11, 10, 16, 24, 40, 51, 61, 12, 12, 14, 19, 26, 58, 60, 55, 14, 13, 16, 24, 40, 57, 69, 56, 14, 17, 22, 29, 51, 87, 80, 62, 18, 22, 37, 56, 68, 109, 103, 77, 24, 35, 55, 64, 81, 104, 113, 92, 49, 64, 78, 87, 103, 121, 120, 101, 72, 92, 95, 98, 112, 100, 103, 99]
const QC = [17, 18, 24, 47, 99, 99, 99, 99, 18, 21, 26, 66, 99, 99, 99, 99, 24, 26, 56, 99, 99, 99, 99, 99, 47, 66, 99, 99, 99, 99, 99, 99, ...Array(32).fill(99)]
const DC_Y = { n: [0, 1, 5, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0], w: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] }
const DC_C = { n: [0, 3, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0], w: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] }
const hex = (s: string) => s.match(/../g)!.map((x) => parseInt(x, 16))
const AC_Y = {
  n: [0, 2, 1, 3, 3, 2, 4, 3, 5, 5, 4, 4, 0, 0, 1, 0x7d],
  w: hex('01020300041105122131410613516107227114328191a1082342b1c11552d1f02433627282090a161718191a25262728292a3435363738393a434445464748494a535455565758595a636465666768696a737475767778797a838485868788898a92939495969798999aa2a3a4a5a6a7a8a9aab2b3b4b5b6b7b8b9bac2c3c4c5c6c7c8c9cad2d3d4d5d6d7d8d9dae1e2e3e4e5e6e7e8e9eaf1f2f3f4f5f6f7f8f9fa'),
}
const AC_C = {
  n: [0, 2, 1, 2, 4, 4, 3, 4, 7, 5, 4, 4, 0, 1, 2, 0x77],
  w: hex('0001020311040521310612415107617113223281081442 91a1b1c109233352f0156272d10a162434e125f11718191a262728292a35363738393a434445464748494a535455565758595a636465666768696a737475767778797a82838485868788898a92939495969798999aa2a3a4a5a6a7a8a9aab2b3b4b5b6b7b8b9bac2c3c4c5c6c7c8c9cad2d3d4d5d6d7d8d9dae2e3e4e5e6e7e8e9eaf2f3f4f5f6f7f8f9fa'.replace(/ /g, '')),
}
type Huff = { n: number[]; w: number[] }

function codes(t: Huff) {
  const code = new Uint16Array(256), len = new Uint8Array(256)
  let c = 0, k = 0
  for (let l = 1; l <= 16; l++) {
    for (let i = 0; i < t.n[l - 1]; i++) { code[t.w[k]] = c++; len[t.w[k]] = l; k++ }
    c <<= 1
  }
  return { code, len }
}
const HUFF = [codes(DC_Y), codes(AC_Y), codes(DC_C), codes(AC_C)]
const AAN = [1, 1.387039845, 1.306562965, 1.175875602, 1, 0.785694958, 0.5411961, 0.275899379]

export class JpegSchreiber {
  private teile: Uint8Array<ArrayBuffer>[] = []
  private puffer = new Uint8Array(1 << 20)
  private pos = 0
  private bits = 0
  private anzahl = 0
  private dc = [0, 0, 0]
  private fy = new Float32Array(64)
  private fc = new Float32Array(64)
  private y = new Float32Array(64)
  private cb = new Float32Array(64)
  private cr = new Float32Array(64)
  private q = new Int32Array(64)
  private zeile = 0

  constructor(readonly breite: number, readonly hoehe: number, qualitaet: number, dpi: number, exif?: Uint8Array) {
    const s = qualitaet < 50 ? 5000 / qualitaet : 200 - qualitaet * 2
    const skaliert = (t: number[]) => t.map((v) => Math.min(255, Math.max(1, Math.floor((v * s + 50) / 100))))
    const qy = skaliert(QY), qc = skaliert(QC)
    for (let r = 0, i = 0; r < 8; r++) for (let c = 0; c < 8; c++, i++) {
      this.fy[i] = 1 / (qy[i] * AAN[r] * AAN[c] * 8)
      this.fc[i] = 1 / (qc[i] * AAN[r] * AAN[c] * 8)
    }
    this.w16(0xffd8)
    this.segment(0xe0, [0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 1, dpi >> 8, dpi & 255, dpi >> 8, dpi & 255, 0, 0])
    if (exif) this.segment(0xe1, exif)
    this.segment(0xdb, [0, ...ZZ.map((z) => qy[z])])
    this.segment(0xdb, [1, ...ZZ.map((z) => qc[z])])
    this.segment(0xc0, [8, hoehe >> 8, hoehe & 255, breite >> 8, breite & 255, 3, 1, 0x11, 0, 2, 0x11, 1, 3, 0x11, 1])
    this.segment(0xc4, [0x00, ...DC_Y.n, ...DC_Y.w])
    this.segment(0xc4, [0x10, ...AC_Y.n, ...AC_Y.w])
    this.segment(0xc4, [0x01, ...DC_C.n, ...DC_C.w])
    this.segment(0xc4, [0x11, ...AC_C.n, ...AC_C.w])
    this.segment(0xda, [3, 1, 0x00, 2, 0x11, 3, 0x11, 0, 63, 0])
  }

  private byte(b: number) {
    if (this.pos === this.puffer.length) {
      this.teile.push(this.puffer)
      this.puffer = new Uint8Array(1 << 20)
      this.pos = 0
    }
    this.puffer[this.pos++] = b
  }
  private w16(v: number) { this.byte(v >> 8); this.byte(v & 255) }
  private segment(marke: number, daten: ArrayLike<number>) {
    this.w16(0xff00 | marke)
    this.w16(daten.length + 2)
    for (let i = 0; i < daten.length; i++) this.byte(daten[i])
  }
  private schreibe(code: number, laenge: number) {
    this.bits = (this.bits << laenge) | code
    this.anzahl += laenge
    while (this.anzahl >= 8) {
      const b = (this.bits >>> (this.anzahl - 8)) & 255
      this.byte(b)
      if (b === 255) this.byte(0)
      this.anzahl -= 8
    }
    this.bits &= (1 << this.anzahl) - 1
  }

  /** Nimmt 8 Zeilen RGBA in voller Breite entgegen; am unteren Rand dürfen es weniger sein. */
  blockzeile(rgba: Uint8ClampedArray, versatz = 0) {
    const { breite, y, cb, cr } = this
    const n = Math.min(8, this.hoehe - this.zeile)
    for (let bx = 0; bx < breite; bx += 8) {
      let i = 0
      for (let r = 0; r < 8; r++) {
        const start = versatz + (r < n ? r : n - 1) * breite * 4
        for (let c = 0; c < 8; c++, i++) {
          const x = bx + c
          const p = start + (x < breite ? x : breite - 1) * 4
          const R = rgba[p], G = rgba[p + 1], B = rgba[p + 2]
          y[i] = 0.299 * R + 0.587 * G + 0.114 * B - 128
          cb[i] = -0.168736 * R - 0.331264 * G + 0.5 * B
          cr[i] = 0.5 * R - 0.418688 * G - 0.081312 * B
        }
      }
      this.block(y, this.fy, 0, 0)
      this.block(cb, this.fc, 1, 2)
      this.block(cr, this.fc, 2, 2)
    }
    this.zeile += 8
  }

  private block(d: Float32Array, f: Float32Array, komp: number, h: number) {
    dct(d)
    const q = this.q
    for (let i = 0; i < 64; i++) {
      const v = d[i] * f[i]
      q[i] = v < 0 ? v - 0.5 : v + 0.5
    }
    const D = HUFF[h], A = HUFF[h + 1]
    const diff = q[0] - this.dc[komp]
    this.dc[komp] = q[0]
    let kat = 32 - Math.clz32(diff < 0 ? -diff : diff)
    this.schreibe(D.code[kat], D.len[kat])
    if (kat) this.schreibe(diff < 0 ? diff + (1 << kat) - 1 : diff, kat)
    let null_ = 0
    for (let k = 1; k < 64; k++) {
      const v = q[ZZ[k]]
      if (v === 0) { null_++; continue }
      while (null_ > 15) { this.schreibe(A.code[0xf0], A.len[0xf0]); null_ -= 16 }
      kat = 32 - Math.clz32(v < 0 ? -v : v)
      const s = (null_ << 4) | kat
      this.schreibe(A.code[s], A.len[s])
      this.schreibe(v < 0 ? v + (1 << kat) - 1 : v, kat)
      null_ = 0
    }
    if (null_) this.schreibe(A.code[0], A.len[0])
  }

  fertig(): Uint8Array<ArrayBuffer>[] {
    if (this.zeile < this.hoehe) throw new Error('JPEG unvollständig')
    if (this.anzahl) this.schreibe((1 << (8 - this.anzahl)) - 1, 8 - this.anzahl)
    this.w16(0xffd9)
    return [...this.teile, this.puffer.subarray(0, this.pos)]
  }
}

/** Schnelle DCT nach Arai, Agui, Nakajima; Skalierung steckt in der Quantisierung */
function dct(d: Float32Array) {
  for (let durchgang = 0; durchgang < 2; durchgang++) {
    const s = durchgang ? 8 : 1, w = durchgang ? 1 : 8
    for (let o = 0, n = 0; n < 8; n++, o += w) {
      const a0 = d[o], a1 = d[o + s], a2 = d[o + 2 * s], a3 = d[o + 3 * s], a4 = d[o + 4 * s], a5 = d[o + 5 * s], a6 = d[o + 6 * s], a7 = d[o + 7 * s]
      const t0 = a0 + a7, t7 = a0 - a7, t1 = a1 + a6, t6 = a1 - a6, t2 = a2 + a5, t5 = a2 - a5, t3 = a3 + a4, t4 = a3 - a4
      const e0 = t0 + t3, e3 = t0 - t3, e1 = t1 + t2, e2 = t1 - t2
      d[o] = e0 + e1
      d[o + 4 * s] = e0 - e1
      const z1 = (e2 + e3) * 0.707106781
      d[o + 2 * s] = e3 + z1
      d[o + 6 * s] = e3 - z1
      const u0 = t4 + t5, u1 = t5 + t6, u2 = t6 + t7
      const z5 = (u0 - u2) * 0.382683433
      const z2 = 0.5411961 * u0 + z5, z4 = 1.306562965 * u2 + z5, z3 = u1 * 0.707106781
      const z11 = t7 + z3, z13 = t7 - z3
      d[o + 5 * s] = z13 + z2
      d[o + 3 * s] = z13 - z2
      d[o + s] = z11 + z4
      d[o + 7 * s] = z11 - z4
    }
  }
}
