import { defineConfig, passthroughImageService } from 'astro/config';
import AstroPWA from '@vite-pwa/astro';
import { SITE } from './src/config/site';
import da from './src/i18n/da.json';

export default defineConfig({
  site: SITE.url,
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
  // Ingen billedoptimering ved build: sharp (LGPL) må ikke tages i brug.
  image: { service: passthroughImageService() },
  integrations: [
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
        // Delingsbilledet bruges kun af sociale medier, ikke offline.
        globIgnores: ['og/**'],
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
