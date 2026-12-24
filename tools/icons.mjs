// Erzeugt die App-Symbole: node tools/icons.mjs
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')
const b = await chromium.launch()
for (const g of [180, 192, 512]) {
  const p = await b.newPage({ viewport: { width: g, height: g } })
  const s = g / 100
  const r = (x, y, w, h, f) => `<rect x="${x * s}" y="${y * s}" width="${w * s}" height="${h * s}" fill="${f}"/>`
  await p.setContent(`<body style="margin:0"><svg width="${g}" height="${g}"><rect width="100%" height="100%" fill="#000"/>${r(20, 22, 14, 52, '#c2185b')}${r(35, 22, 14, 52, '#1d4fd7')}${r(50, 22, 14, 52, '#006b7a')}${r(65, 22, 14, 52, '#e07a1f')}${r(14, 74, 72, 4, '#2a2a2e')}</svg>`)
  await p.screenshot({ path: `public/icon-${g}.png` })
}
await b.close()
