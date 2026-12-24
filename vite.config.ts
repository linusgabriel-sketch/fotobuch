import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/** Schreibt den Service Worker mit der Liste aller Dateien, damit die App komplett offline läuft. */
function offline(): Plugin {
  return {
    name: 'offline',
    apply: 'build',
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const oeffentlich = ['icon-180.png', 'icon-192.png', 'icon-512.png', 'manifest.webmanifest']
        const dateien = [...Object.keys(bundle).filter((d) => !d.endsWith('.map') && d !== 'index.html'), ...oeffentlich]
        const h = createHash('sha256')
        for (const [name, d] of Object.entries(bundle)) h.update(name).update(d.type === 'chunk' ? d.code : d.source)
        for (const d of oeffentlich) h.update(readFileSync('public/' + d))
        const vorlage = readFileSync('src/sw-vorlage.js', 'utf8')
        h.update(vorlage)
        this.emitFile({
          type: 'asset', fileName: 'sw.js',
          source: vorlage.replace('__VERSION__', h.digest('hex').slice(0, 12)).replace('__DATEIEN__', JSON.stringify(['./', ...dateien])),
        })
      },
    },
  }
}

export default defineConfig({
  // Relativ, damit dieselbe Ausgabe auf GitHub Pages (Unterordner) und Cloudflare Pages läuft
  base: './',
  plugins: [react(), offline()],
  worker: { format: 'es' },
  build: { target: 'safari16.4', assetsInlineLimit: 0 },
})
