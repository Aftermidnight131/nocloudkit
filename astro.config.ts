import { defineConfig, passthroughImageService } from 'astro/config';
import AstroPWA from '@vite-pwa/astro';
import { SITE } from './src/config/site';
import da from './src/i18n/da.json';
import { fileURLToPath } from 'node:url';
import { writeHeaders } from './scripts/csp.mjs';

// Testbyggeri (npm run build:test): samme site med testkroge (fx Pro-krogen i src/lib/pro.ts) i dist-test/.
// Produktionsbyggeriet i dist/ har ingen testkroge; det sikrer e2e/dist.spec.ts.
const testHooks = process.env.NOCLOUDKIT_TEST_HOOKS === '1';

export default defineConfig({
  site: SITE.url,
  output: 'static',
  outDir: testHooks ? './dist-test' : './dist',
  trailingSlash: 'always',
  build: { format: 'directory' },
  // Ingen billedoptimering ved build: sharp (LGPL) må ikke tages i brug.
  image: { service: passthroughImageService() },
  vite: { define: { __NOCLOUDKIT_TEST_HOOKS__: JSON.stringify(testHooks) } },
  integrations: [
    // CSP og sikkerhedsheadere i dist/_headers (scripts/csp.mjs), beregnet af de færdige HTML-filer.
    {
      name: 'nocloudkit-csp',
      hooks: { 'astro:build:done': ({ dir }) => writeHeaders(fileURLToPath(dir)) },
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
        // Alle sider og filer precaches, så værktøjerne virker offline efter første besøg.
        globPatterns: ['**/*.{html,js,css,svg,png,ico,webmanifest}'],
        // Delingsbilledet bruges kun af sociale medier, ikke offline. 404.html ville blive til adressen "404/", som ingen
        // statisk server (heller ikke Cloudflare) svarer 200 på – så kunne service workeren slet ikke installeres.
        globIgnores: ['og/**', '404.html'],
        navigateFallback: null,
        directoryIndex: 'index.html',
        cleanupOutdatedCaches: true,
        // Ny version tager over med det samme; ellers hænger brugere fast på den gamle cache.
        skipWaiting: true,
        clientsClaim: true,
      },
    }),
  ],
});
