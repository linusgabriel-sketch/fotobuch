// Erzeugt die App-Symbole: node tools/icons.mjs
// Motiv: Blick aus dem Flugzeugfenster auf Abendsonne, Wolken und Tragfläche
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')
const verlauf = (id, x2, y2, ...s) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${s.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`
/** Senkrechter Verlauf mit festen Höhen, damit eine Wolke aus vielen Kreisen wie eine Fläche wirkt */
const flach = (id, y1, y2, ...s) => verlauf(id, 0, 0, ...s).replace('x1="0" y1="0" x2="0" y2="0"', `gradientUnits="userSpaceOnUse" x1="0" y1="${y1}" x2="0" y2="${y2}"`)
/** Wolkenband aus Kreisen, unten geschlossen */
const wolken = (farbe, y, kreise) => `<g fill="${farbe}">${kreise.map(([x, dy, r]) => `<circle cx="${x}" cy="${y + dy}" r="${r}"/>`).join('')}<rect x="0" y="${y + 2}" width="100" height="60"/></g>`
const fenster = (d, f) => `<rect x="${25 - d}" y="${12 - d}" width="${50 + 2 * d}" height="${76 + 2 * d}" rx="${25 + d}" fill="${f}"/>`
const svg = `<svg width="100%" height="100%" viewBox="0 0 100 100" style="display:block">
<defs>
${verlauf('wand', 0.6, 1, [0, '#2b2c33'], [1, '#060608'])}
${verlauf('rahmen', 0.5, 1, [0, '#ffffff'], [0.5, '#e3e5ec'], [1, '#a3a7b5'])}
${verlauf('kante', 0.3, 1, [0, '#83879a'], [1, '#f7f8fb'])}
${verlauf('himmel', 0, 1, [0.08, '#1a1553'], [0.34, '#6b2a86'], [0.54, '#e5546e'], [0.7, '#ffa45a'])}
${flach('fern', 60, 82, [0, '#ffc592'], [0.45, '#ee7a7c'], [1, '#a23c84'])}
${flach('nah', 70, 90, [0, '#c94f84'], [0.45, '#7a2f84'], [1, '#2a1a5e'])}
${verlauf('fluegel', 1, 0.3, [0, '#4a3a86'], [1, '#120c30'])}
<radialGradient id="schein"><stop offset="0" stop-color="#fff1c4"/><stop offset=".3" stop-color="#ffd07a" stop-opacity=".7"/><stop offset="1" stop-color="#ff9a4d" stop-opacity="0"/></radialGradient>
<filter id="weich" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.4"/></filter>
<clipPath id="glas">${fenster(0, '#000')}</clipPath>
</defs>
<rect width="100" height="100" fill="url(#wand)"/>
<g transform="translate(0 2)" opacity=".65" filter="url(#weich)">${fenster(5.5, '#000')}</g>
${fenster(5.5, 'url(#rahmen)')}${fenster(1.5, 'url(#kante)')}
<g clip-path="url(#glas)">
<rect width="100" height="100" fill="url(#himmel)"/>
<circle cx="40" cy="47" r="29" fill="url(#schein)"/><circle cx="40" cy="47" r="8" fill="#fff8e2"/>
${wolken('url(#fern)', 66, [[24, 0, 6], [33, -1, 5], [41, 1, 5], [50, 0, 6], [59, -2, 7], [68, -1, 6], [77, 0, 6]])}
<g transform="translate(4.5 1)"><path d="M80 71.5 L50 61.2 L47.2 50.6 Q46.9 49.4 48.1 49.4 L49.6 49.4 Q50.5 49.4 50.9 50.2 L55 58 L80 58.6Z" fill="url(#fluegel)"/>
<path d="M55 58 L80 58.6 L80 59.5 L55.5 58.9Z" fill="#ffcf9a" opacity=".85"/></g>
${wolken('url(#nah)', 78, [[25, 1, 7], [36, -1, 8], [47, 2, 6], [56, 1, 6], [66, 0, 8], [77, 0, 6]])}
<path d="M62 8 L80 8 L80 24 L20 76 L20 46Z" fill="#fff" opacity=".07"/>
</g></svg>`
const b = await chromium.launch()
for (const g of [180, 192, 512]) {
  const p = await b.newPage({ viewport: { width: g, height: g } })
  await p.setContent(`<body style="margin:0;width:${g}px;height:${g}px">${svg}`)
  await p.screenshot({ path: `public/icon-${g}.png` })
}
await b.close()
