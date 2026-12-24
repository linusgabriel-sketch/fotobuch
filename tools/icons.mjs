// Erzeugt die App-Symbole: node tools/icons.mjs
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')
const b = await chromium.launch()
for (const g of [180, 192, 512]) {
  const p = await b.newPage({ viewport: { width: g, height: g } })
  const s = g / 100
  const r = (x, y, w, h, f) => `<rect x="${x * s}" y="${y * s}" width="${w * s}" height="${h * s}" rx="${s}" fill="${f}"/>`
  await p.setContent(`<body style="margin:0"><svg width="${g}" height="${g}"><rect width="100%" height="100%" fill="#eceae5"/>${r(22, 24, 13, 50, '#3c5a6b')}${r(37, 24, 13, 50, '#3c5a6b')}${r(52, 24, 13, 50, '#3c5a6b')}${r(67, 24, 13, 50, '#c9c6bf')}${r(16, 74, 70, 3, '#22252a')}</svg>`)
  await p.screenshot({ path: `public/icon-${g}.png` })
}
await b.close()
