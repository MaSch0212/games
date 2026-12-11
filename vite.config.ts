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
        globPatterns: ['**/*.{js,css,html,svg,png,webp,json,txt}'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
      },
    }),
  ],
  build: { outDir: '../dist', emptyOutDir: true },
  worker: { format: 'es' },
  server: { proxy: { '/api': 'http://localhost:8080' } },
  test: { environment: 'jsdom', include: ['src/**/*.test.{ts,tsx}'], restoreMocks: true, setupFiles: ['src/test/setup.ts'] },
});
