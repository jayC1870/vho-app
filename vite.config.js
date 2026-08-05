import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // Auto-updates the service worker in the background and reloads
      // to the new version without the user needing to reinstall.
      registerType: 'autoUpdate',

      // Files in /public that should be precached alongside the build output.
      includeAssets: ['favicon.svg', 'icons.svg'],

      manifest: {
        name: 'Visual Habit Optimizer',
        short_name: 'VHO',
        description: 'AI-powered myopia behavioural intervention app',
        start_url: '/',
        display: 'standalone',
        background_color: '#ffffff',
        theme_color: '#ffffff',
        icons: [
          {
            src: 'favicon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any',
          },
        ],
      },

      workbox: {
        // Precache everything Vite builds (JS, CSS, HTML) so the whole
        // app shell works with zero network connection.
        globPatterns: ['**/*.{js,css,html,svg,png,jpg,jpeg,webp,onnx,json}'],

        // Raise the cap so larger bundles (e.g. an ONNX model, if you add
        // one to the build) still get precached instead of silently skipped.
        maximumFileSizeToCacheInBytes: 15 * 1024 * 1024, // 15 MB

        // The QR code image needs the internet (it's fetched from
        // api.qrserver.com), so let it hit the network first but fall back
        // to a cached copy if one exists and the network fails.
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.origin === 'https://api.qrserver.com',
            handler: 'NetworkFirst',
            options: {
              cacheName: 'qr-code-cache',
              networkTimeoutSeconds: 3,
              expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 30 },
            },
          },
        ],

        // Any unmatched navigation (deep link, refresh on a sub-route)
        // falls back to the cached index.html instead of failing offline.
        navigateFallback: '/index.html',
      },

      devOptions: {
        // Lets you test the service worker with `npm run dev` too, not
        // just the production build.
        enabled: true,
      },
    }),
  ],
})