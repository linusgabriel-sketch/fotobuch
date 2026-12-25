// Erzeugt die App-Symbole: node tools/icons.mjs
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')
const b = await chromium.launch()
for (const g of [180, 192, 512]) {
  const p = await b.newPage({ viewport: { width: g, height: g } })
  // Blick aus dem Flugzeugfenster: Sonne über dem Meer
  await p.setContent(`<body style="margin:0"><svg width="${g}" height="${g}" viewBox="0 0 100 100" style="display:block"><clipPath id="f"><rect x="28" y="16" width="44" height="68" rx="22"/></clipPath>
    <rect width="100" height="100" fill="#000"/><rect x="22" y="10" width="56" height="80" rx="28" fill="#fff"/>
    <g clip-path="url(#f)"><rect width="100" height="100" fill="#0d8193"/><circle cx="50" cy="58" r="16" fill="#ff7a3d"/><rect y="58" width="100" height="42" fill="#0a5a68"/></g></svg>`)
  await p.screenshot({ path: `public/icon-${g}.png` })
}
await b.close()
