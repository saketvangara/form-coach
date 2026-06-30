import { precacheAndRoute } from 'workbox-precaching'
import { clientsClaim } from 'workbox-core'

// Activate the new SW immediately so COOP/COEP headers kick in on the very
// next page load, without waiting for all tabs to close.
self.skipWaiting()
clientsClaim()

// GitHub Pages cannot set HTTP response headers, so we inject COOP + COEP
// on every navigation response from the service worker.  This enables
// crossOriginIsolated = true, which MediaPipe needs for SharedArrayBuffer.
self.addEventListener('fetch', (event) => {
  if (event.request.mode !== 'navigate') return

  event.respondWith(
    fetch(event.request).then((res) => {
      const headers = new Headers(res.headers)
      headers.set('Cross-Origin-Opener-Policy', 'same-origin')
      headers.set('Cross-Origin-Embedder-Policy', 'credentialless')
      return new Response(res.body, {
        status: res.status,
        statusText: res.statusText,
        headers,
      })
    })
  )
})

// Precache all JS / CSS / HTML assets so the app shell loads instantly
// after the first visit.  WASM files (~11 MB each) are intentionally
// excluded — the app requires a live camera feed regardless of network.
precacheAndRoute(self.__WB_MANIFEST)
