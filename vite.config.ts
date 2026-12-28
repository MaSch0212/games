import { defineConfig } from 'vitest/config';
import solid from 'vite-plugin-solid';
import { VitePWA } from 'vite-plugin-pwa';
import pkg from './package.json' with { type: 'json' };

export default defineConfig({
  root: 'web',
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  plugins: [
    solid(),
    VitePWA({
      // src/shared/pwa.ts registers the worker: a new version waits for the next start
      registerType: 'prompt',
      injectRegister: false,
      manifest: {
        name: 'Games',
        short_name: 'Games',
        description: 'Browser games that also work offline.',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#14171f',
        theme_color: '#14171f',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // the effects and jingles (small) come with the app; the music (about 3 MB a track) is kept once it played.
        // A changed music file needs a new name: the kept copy is never checked again.
        globPatterns: ['**/*.{js,css,html,svg,png,webp,json,txt}', 'audio/sfx/*.mp3'],
        runtimeCaching: [{
          urlPattern: ({ url }) => url.pathname.startsWith('/audio/music/'),
          handler: 'CacheFirst',
          options: { cacheName: 'music', expiration: { maxEntries: 12 }, cacheableResponse: { statuses: [200] } },
        }],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
      },
    }),
  ],
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    // the campaigns bundled with the app (Bubbles' alone is about a megabyte) in files of their own: one file for all
    // would outgrow what the service worker keeps for offline play (2 MiB a file)
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'levels-bubbles', test: /catalog[\\/]data[\\/]bubbles\.json/ },
            { name: 'levels-hive', test: /catalog[\\/]data[\\/]hive\.json/ },
            { name: 'levels-jewels', test: /catalog[\\/]data[\\/]jewels\.json/ },
            { name: 'levels-escape', test: /catalog[\\/]data[\\/]escape\.json/ },
            { name: 'levels-marbles', test: /catalog[\\/]data[\\/]marbles\.json/ },
          ],
        },
      },
    },
  },
  worker: { format: 'es' },
  server: { proxy: { '/api': 'http://localhost:8080' }, allowedHosts: ['marc-pc'] },
  test: { environment: 'jsdom', include: ['src/**/*.test.{ts,tsx}'], restoreMocks: true, setupFiles: ['src/test/setup.ts'], css: { include: [/\.css\?raw/] } }, // css: tests that read a sheet get its text
});
