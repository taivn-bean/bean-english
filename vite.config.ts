import tailwindcss from '@tailwindcss/vite'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

/**
 * Inline the app's stylesheet into index.html (≈10 KB gzipped): first paint no longer waits for a
 * render-blocking CSS request, and the .css file is dropped from the output. Needs `cssCodeSplit: false`
 * (one stylesheet, linked only from the HTML): otherwise lazy chunks list the CSS as a preload dependency
 * and Vite would re-inject a <link> to the dropped file at runtime.
 * A tiny custom plugin instead of beasties/critters: there is no pre-rendered markup to extract
 * "critical" CSS from — we simply want the whole sheet inline.
 */
const inlineCss = (): Plugin => ({
  name: 'bean:inline-css',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler(html, { bundle }) {
      for (const [file, asset] of Object.entries(bundle ?? {})) {
        if (asset.type !== 'asset' || !file.endsWith('.css')) continue
        const link = new RegExp(`<link rel="stylesheet"[^>]*href="/${file}"[^>]*>`)
        if (!link.test(html)) throw new Error(`inline-css: ${file} is not linked from index.html`)
        html = html.replace(link, () => `<style>${asset.source}</style>`)
        delete bundle![file]
      }
      return html
    },
  },
})

/**
 * Paint the splash (index.html) before the app's JS is fetched and run: the entry <script type=module> and its
 * modulepreload links are replaced by a tiny inline loader that adds them right after the first frame.
 * On a slow phone the splash shows at once instead of after ~300 KB of JS is downloaded and parsed, and
 * Lighthouse no longer counts the (deferred) JS as render-blocking for FCP. The setTimeout fallback boots
 * the app even when no frame is produced (page opened in a background tab).
 */
const bootAfterPaint = (): Plugin => ({
  name: 'bean:boot-after-paint',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler(html) {
      const preloads: string[] = []
      html = html.replace(/\s*<link rel="modulepreload" crossorigin href="([^"]+)">/g, (_, href: string) => (preloads.push(href), ''))
      const entry = /<script type="module" crossorigin src="([^"]+)"><\/script>/
      const src = html.match(entry)?.[1]
      if (!src) throw new Error('boot-after-paint: entry module script not found in index.html')
      const loader = `(function(){var d=document,done;function add(t,a){var e=d.createElement(t);for(var k in a)e[k]=a[k];d.head.appendChild(e)}function boot(){if(done)return;done=1;${JSON.stringify(preloads)}.forEach(function(h){add('link',{rel:'modulepreload',href:h})});add('script',{type:'module',src:${JSON.stringify(src)}})}requestAnimationFrame(function(){setTimeout(boot)});setTimeout(boot,300)})()`
      return html.replace(entry, () => `<script>${loader}</script>`)
    },
  },
})

export default defineConfig({
  // the app has a single stylesheet anyway; one file is what inlineCss() expects
  build: { cssCodeSplit: false },
  // "@/features/..." → src/features/... (keep in sync with tsconfig.app.json "paths")
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  plugins: [
    tanstackRouter({ target: 'react', autoCodeSplitting: true }),
    react(),
    tailwindcss(),
    inlineCss(),
    bootAfterPaint(),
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
        // install-UI screenshots (webp: not precached). Regenerate from a running preview when the UI changes.
        screenshots: [
          { src: '/screenshots/narrow-1-home.webp', sizes: '780x1688', type: 'image/webp', form_factor: 'narrow', label: 'Trang chủ: học tiếp, gợi ý theo giờ, nhóm chủ đề' },
          { src: '/screenshots/narrow-2-category.webp', sizes: '780x1688', type: 'image/webp', form_factor: 'narrow', label: 'Chủ đề theo nhóm' },
          { src: '/screenshots/narrow-3-topic.webp', sizes: '780x1688', type: 'image/webp', form_factor: 'narrow', label: 'Mẫu câu có audio và phiên âm' },
          { src: '/screenshots/narrow-4-cards.webp', sizes: '780x1688', type: 'image/webp', form_factor: 'narrow', label: 'Thẻ từ vựng' },
          { src: '/screenshots/wide-1-home.webp', sizes: '2560x1600', type: 'image/webp', form_factor: 'wide', label: 'Bean English trên máy tính' },
        ],
      },
      workbox: {
        // Precache the app shell + all content JSON (small) + the reward badge pack (~350 KB, badges/*.bin).
        // Audio packs (audio-packs/*.bin) are NOT precached: the user picks which topics to keep offline and
        // src/features/offline/offline.ts stores those packs in its own cache. Same for the per-deck word picture
        // packs (sticker-packs/*.bin, ~0.7 MB each): fetched when a deck is opened, kept in that cache.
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
