// Erzeugt die App-Symbole: node tools/icons.mjs
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')
const b = await chromium.launch()
for (const g of [180, 192, 512]) {
  const p = await b.newPage({ viewport: { width: g, height: g } })
  const flugzeug = 'M17 0 C17 -2 14 -2.6 11 -2.6 L5 -2.6 L-4 -15 L-8 -15 L-3.5 -2.6 L-10 -2.6 L-13 -6.5 L-16 -6.5 L-14 0 L-16 6.5 L-13 6.5 L-10 2.6 L-3.5 2.6 L-8 15 L-4 15 L5 2.6 L11 2.6 C14 2.6 17 2 17 0Z'
  await p.setContent(`<body style="margin:0"><svg width="${g}" height="${g}" viewBox="0 0 100 100" style="display:block"><rect width="100" height="100" fill="#000"/><circle cx="50" cy="50" r="31" fill="#ff7a3d"/>
    <path d="M8 80 C27 80 37 71 44 61" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-dasharray=".01 6.4"/>
    <path d="${flugzeug}" fill="#fff" transform="translate(57 41) rotate(-52) scale(1.55)"/></svg>`)
  await p.screenshot({ path: `public/icon-${g}.png` })
}
await b.close()
