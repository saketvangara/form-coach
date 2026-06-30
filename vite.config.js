import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { cpSync, mkdirSync } from 'fs'
import { resolve } from 'path'

// Copy WASM files from node_modules into public/wasm at dev/build start.
// This guarantees the served WASM always matches the installed npm package
// version — prevents the JS runtime / WASM binary version mismatch that
// breaks MediaPipe when npm upgrades the package.
function copyMediaPipeWasm() {
  return {
    name: 'copy-mediapipe-wasm',
    buildStart() {
      const src  = resolve('node_modules/@mediapipe/tasks-vision/wasm')
      const dest = resolve('public/wasm')
      mkdirSync(dest, { recursive: true })
      cpSync(src, dest, { recursive: true })
    },
  }
}

// COOP + COEP headers enable crossOriginIsolated = true, which allows
// SharedArrayBuffer — required for MediaPipe's multi-threaded WASM executor.
// 'credentialless' (vs 'require-corp') lets us still load the pose model
// from storage.googleapis.com without needing CORP headers on the CDN.
const isolationHeaders = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'credentialless',
}

export default defineConfig({
  base: '/form-coach/',
  plugins: [
    react(),
    copyMediaPipeWasm(),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.js',
      manifest: {
        name: 'Form Coach',
        short_name: 'FormCoach',
        description: 'Real-time AI pose coaching via your camera',
        theme_color: '#0f0f12',
        background_color: '#0f0f12',
        display: 'standalone',
        orientation: 'portrait',
        scope: '/form-coach/',
        start_url: '/form-coach/',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
      injectManifest: {
        // WASM files (~11 MB each) are excluded intentionally — too large
        // to precache and the app needs network for the pose model anyway.
        globPatterns: ['**/*.{js,css,html}'],
      },
    }),
  ],
  optimizeDeps: {
    // Don't pre-bundle: WASM must load at runtime from the local /wasm path
    exclude: ['@mediapipe/tasks-vision'],
  },
  server:  { headers: isolationHeaders },
  preview: { headers: isolationHeaders },
})
