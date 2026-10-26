import { defineConfig, passthroughImageService } from 'astro/config';
import AstroPWA from '@vite-pwa/astro';
import { SITE } from './src/config/site';
import da from './src/i18n/da.json';
import { fileURLToPath } from 'node:url';
import { writeHeaders } from './scripts/csp.mjs';
import { shellManifestTransform, writeOfflineMeta } from './scripts/pwa-shell.mjs';

// Testbyggeri (npm run build:test): samme site med testkroge (fx Pro-krogen i src/lib/pro.ts) i dist-test/.
// Produktionsbyggeriet i dist/ har ingen testkroge; det sikrer e2e/dist.spec.ts.
const testHooks = process.env.NOCLOUDKIT_TEST_HOOKS === '1';
const outDir = testHooks ? './dist-test' : './dist';

export default defineConfig({
  site: SITE.url,
  output: 'static',
  outDir,
  trailingSlash: 'always',
  build: { format: 'directory' },
  // Ingen billedoptimering ved build: sharp (LGPL) må ikke tages i brug.
  image: { service: passthroughImageService() },
  vite: { define: { __NOCLOUDKIT_TEST_HOOKS__: JSON.stringify(testHooks) } },
  integrations: [
    // Hver sides filliste til offline-cachen (scripts/pwa-shell.mjs) og derefter CSP og sikkerhedsheadere i
    // dist/_headers (scripts/csp.mjs), beregnet af de færdige HTML-filer. Kører før service workeren bygges.
    {
      name: 'nocloudkit-csp',
      hooks: {
        'astro:build:done': ({ dir }) => {
          writeOfflineMeta(fileURLToPath(dir));
          writeHeaders(fileURLToPath(dir));
        },
      },
    },
    AstroPWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      includeAssets: ['favicon.ico', 'icons/icon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: SITE.name,
        short_name: SITE.name,
        description: da.root.description,
        lang: 'da',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: SITE.colors.light.themeColor,
        theme_color: SITE.colors.light.accent,
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Kun skallen precaches: fælles CSS/JS, ikoner, manifest, forsiderne og offline-siderne (scripts/pwa-shell.mjs).
        // Et værktøj gemmes, første gang det åbnes (src/lib/offline-cache.ts), så første besøg ikke henter hele sitet.
        globPatterns: ['**/*.{html,js,css,svg,png,ico,webmanifest}'],
        globIgnores: ['og/**', '404.html'],
        manifestTransforms: [shellManifestTransform(fileURLToPath(new URL(outDir, import.meta.url)))],
        navigateFallback: null,
        directoryIndex: 'index.html',
        cleanupOutdatedCaches: true,
        // Ny version tager over med det samme; ellers hænger brugere fast på den gamle cache. Åbne sider genindlæses
        // (registerType autoUpdate), så ingen side kører med en blanding af gammel og ny kode.
        skipWaiting: true,
        clientsClaim: true,
        // Funktionerne kopieres som tekst ind i sw.js; de må ikke bruge variabler udefra.
        runtimeCaching: [
          {
            // Sider: nyeste version fra nettet; uden net den gemte, og findes den ikke, offline-siden.
            urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/da/') && url.pathname.length > 4 && url.pathname.endsWith('/'),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'nck-pages-da',
              networkTimeoutSeconds: 4,
              cacheableResponse: { statuses: [200] },
              expiration: { maxEntries: 150, purgeOnQuotaError: true },
              precacheFallback: { fallbackURL: '/da/offline/' },
            },
          },
          {
            urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/en/') && url.pathname.length > 4 && url.pathname.endsWith('/'),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'nck-pages-en',
              networkTimeoutSeconds: 4,
              cacheableResponse: { statuses: [200] },
              expiration: { maxEntries: 150, purgeOnQuotaError: true },
              precacheFallback: { fallbackURL: '/en/offline/' },
            },
          },
          {
            // Filer med hash i navnet ændrer sig aldrig. Loftet er højt nok til mange suiter; de mindst brugte ryger først.
            urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/_astro/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'nck-assets',
              cacheableResponse: { statuses: [200] },
              expiration: { maxEntries: 400, purgeOnQuotaError: true },
            },
          },
        ],
      },
    }),
  ],
});
