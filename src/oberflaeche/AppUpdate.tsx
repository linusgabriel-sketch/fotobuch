import { useEffect, useState } from 'react'
import { Knopf } from './bausteine'

let wartend: ServiceWorker | null = null
const hoerer = new Set<() => void>()
const gefunden = (w: ServiceWorker) => { wartend = w; hoerer.forEach((h) => h()) }

/** Meldet den Service Worker an. Neue Versionen übernehmen nie mitten in der Arbeit. */
export function meldeOfflineAn() {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return
  const hatte = !!navigator.serviceWorker.controller
  let neu = false
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hatte && wartend && !neu) { neu = true; location.reload() } })
  addEventListener('load', async () => {
    try {
      const r = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
      if (r.waiting && navigator.serviceWorker.controller) gefunden(r.waiting)
      r.addEventListener('updatefound', () => {
        const w = r.installing
        w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) gefunden(w) })
      })
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void r.update().catch(() => {}) })
    } catch { /* ohne Service Worker läuft die App online weiter */ }
  })
}

export function AppUpdate() {
  const [, stupse] = useState(0)
  useEffect(() => { const h = () => stupse((n) => n + 1); hoerer.add(h); return () => { hoerer.delete(h) } }, [])
  if (!wartend) return null
  return <div className="hinweis reihe weit"><span>Eine neue Version der App ist bereit.</span><Knopf onClick={() => wartend?.postMessage('uebernehmen')}>Jetzt aktualisieren</Knopf></div>
}
