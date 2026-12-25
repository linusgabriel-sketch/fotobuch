const teile = (iso: string) => iso.slice(0, 10).split('-').map(Number)
const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember']

export const datumText = (iso: string) => {
  const [j, m, t] = teile(iso)
  return `${t}. ${MONATE[m - 1]} ${j}`
}
export const zeitText = (iso: string) => `${datumText(iso)}, ${iso.slice(11, 16)} Uhr`

/** "3. bis 17. Juli 2026"; ohne Angaben aus den Aufnahmezeiten der Fotos */
export function zeitraumText(von: string | null, bis: string | null, aufnahmen: string[]): string {
  const sortiert = [...aufnahmen].sort()
  const a = von ?? sortiert[0]?.slice(0, 10) ?? bis
  const b = bis ?? sortiert.at(-1)?.slice(0, 10) ?? von
  if (!a || !b) return ''
  if (a === b) return datumText(a)
  const [j1, m1, t1] = teile(a)
  const [j2, m2] = teile(b)
  if (j1 !== j2) return `${datumText(a)} bis ${datumText(b)}`
  if (m1 !== m2) return `${t1}. ${MONATE[m1 - 1]} bis ${datumText(b)}`
  return `${t1}. bis ${datumText(b)}`
}

/** EXIF "2026:07:12 14:03:11" in "2026-07-12T14:03:11", ungültige Werte werden null */
export function exifZeit(wert: unknown): string | null {
  if (typeof wert !== 'string') return null
  const m = /^(\d{4})[:-](\d{2})[:-](\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/.exec(wert)
  if (!m) return null
  const [, j, mo, t, h, mi, s = '00'] = m
  const d = new Date(Date.UTC(+j, +mo - 1, +t, +h, +mi, +s))
  if (+j < 1900 || d.getUTCMonth() !== +mo - 1 || d.getUTCDate() !== +t || +h > 23 || +mi > 59) return null
  return `${j}-${mo}-${t}T${h}:${mi}:${s}`
}

/** Sekunden seit 1970, als wäre die Ortszeit UTC. Nur für Abstände. */
export const sekunden = (iso: string) => Date.parse(iso + 'Z') / 1000

/** Dieselbe Ortszeit, um Sekunden verschoben */
export const verschiebeZeit = (iso: string, um: number) => new Date((sekunden(iso) + um) * 1000).toISOString().slice(0, 19)

/** Für den Innenteil: "3. bis 7. Juni". Das Jahr steht nur dabei, wenn der Zeitraum über Silvester geht. */
export function zeitraumImBuch(von: string | null, bis: string | null, aufnahmen: string[]): string {
  const t = zeitraumText(von, bis, aufnahmen)
  const jahre = t.match(/\d{4}/g) ?? []
  return new Set(jahre).size > 1 ? t : t.replace(/ \d{4}/g, '')
}
