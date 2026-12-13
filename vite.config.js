import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  build: {
    outDir: 'dist',
    target: 'es2020',
    sourcemap: true,
    // The app, plus the public step-by-step guide (guide.html).
    rollupOptions: { input: { main: 'index.html', guide: 'guide.html', agentGuide: 'agent-guide.html' } },
  },
  server: { port: 5173, strictPort: true },
  plugins: [
    VitePWA({
      // A new deploy never takes over silently: the app shows "Update" and
      // reloads only when the user taps it (never mid-sale).
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['frame-top.js', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'Kahera',
        short_name: 'Kahera',
        description: 'Sell, give sukli, restock and see your sales. A simple store system for sari-sari stores.',
        lang: 'fil',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'any',
        background_color: '#E6EBE8',
        theme_color: '#4A60E0',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,woff2}'],
        globIgnores: ['og-image.png'], // link-preview image, only for search and chat apps
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.origin === 'https://fonts.googleapis.com',
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'google-fonts-css' },
          },
          {
            urlPattern: ({ url }) => url.origin === 'https://fonts.gstatic.com',
            handler: 'CacheFirst',
            options: { cacheName: 'google-fonts', expiration: { maxEntries: 20, maxAgeSeconds: 31536000 }, cacheableResponse: { statuses: [0, 200] } },
          },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
});
