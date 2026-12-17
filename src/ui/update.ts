import { useSyncExternalStore } from 'react'

let waiting: ServiceWorker | null = null
let asked = false
const listeners = new Set<() => void>()
const found = (w: ServiceWorker | null) => { waiting = w; listeners.forEach((l) => l()) }

export const useUpdateReady = () =>
  useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => waiting !== null)

/** Only runs from the "Update ready" button. Nothing else ever reloads the app. */
export function applyUpdate() {
  asked = true
  waiting?.postMessage('update')
}

export async function registerWorker() {
  if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (asked) location.reload() })
  try {
    const reg = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
    if (reg.waiting && navigator.serviceWorker.controller) found(reg.waiting)
    reg.addEventListener('updatefound', () => {
      const w = reg.installing
      w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) found(w) })
    })
    const check = () => {
      if (document.visibilityState !== 'visible' || !navigator.onLine) return
      reg.update().catch(() => {})
      reg.active?.postMessage('heal')
    }
    document.addEventListener('visibilitychange', check)
    check()
  } catch { /* offline support is not available here */ }
}
