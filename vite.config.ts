import tailwindcss from '@tailwindcss/vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  // "@/features/..." → src/features/... (keep in sync with tsconfig.app.json "paths")
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  plugins: [
    tanstackRouter({ target: 'react', autoCodeSplitting: true }),
    react(),
    tailwindcss(),
    VitePWA({
      includeManifestIcons: false, // icons already matched by workbox.globPatterns (avoids duplicate precache entries)
      registerType: 'prompt',
      pwaAssets: { config: true, overrideManifestIcons: true },
      manifest: {
        name: 'Bean English',
        short_name: 'Bean',
        description: 'Mẫu câu tiếng Anh cho ba mẹ nói cùng bé',
        lang: 'vi',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        scope: '/',
        background_color: '#f3faf2',
        theme_color: '#f3faf2',
        id: '/',
        dir: 'ltr',
        categories: ['education', 'kids', 'lifestyle'],
        display_override: ['standalone', 'minimal-ui'],
        launch_handler: { client_mode: ['navigate-existing', 'auto'] },
        handle_links: 'preferred',
        prefer_related_applications: false,
        icons: [
          { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: '/logo.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        ],
        shortcuts: [
          { name: 'Thẻ từ vựng', short_name: 'Thẻ từ', url: '/cards', icons: [{ src: '/pwa-192x192.png', sizes: '192x192' }] },
          { name: 'Tìm mẫu câu', short_name: 'Tìm', url: '/search', icons: [{ src: '/pwa-192x192.png', sizes: '192x192' }] },
          { name: 'Câu yêu thích', short_name: 'Yêu thích', url: '/favorites', icons: [{ src: '/pwa-192x192.png', sizes: '192x192' }] },
        ],
        // screenshots: add narrow (1080x1920) + wide shots to public/screenshots/ for the richer install UI
      },
      workbox: {
        // Precache the app shell + all content JSON (small) + the reward badge pack (~350 KB, badges/*.bin).
        // Audio packs (audio-packs/*.bin) are NOT precached: the user picks which topics to keep offline and
        // src/features/offline/offline.ts stores those packs in its own cache.
        globPatterns: ['**/*.{js,css,html,json,svg,png,ico,woff2}', 'badges/*.bin'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        navigateFallback: 'index.html',
        // never answer the reminder API with the SPA shell
        navigateFallbackDenylist: [/^\/api\//],
        cleanupOutdatedCaches: true,
        // daily reminder notifications (Web Push) — see public/push-sw.js + worker/
        importScripts: ['push-sw.js'],
      },
      devOptions: { enabled: false },
    }),
  ],
})
