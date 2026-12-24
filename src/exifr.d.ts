declare module 'exifr/dist/full.esm.mjs' {
  const exifr: { parse(d: ArrayBuffer, o: object): Promise<Record<string, any> | undefined> }
  export default exifr
}
