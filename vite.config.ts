import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { brandConfig as brand } from './src/config/brand.config.ts';

const htmlTokens: Record<string, string> = {
  '%BRAND_NAME%': brand.appName,
  '%BRAND_TITLE%': `${brand.appName} | ${brand.tagline}`,
  '%BRAND_DESCRIPTION%': brand.description,
  '%BRAND_THEME%': brand.colors.primary,
};

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'brand-html',
      transformIndexHtml: {
        order: 'pre' as const,
        handler: (html: string) =>
          Object.entries(htmlTokens).reduce((out, [key, value]) => out.replaceAll(key, value), html),
      },
    },
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'logo.svg', 'apple-touch-icon.png'],
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,woff2}'],
        cleanupOutdatedCaches: true,
        importScripts: ['notify-sw.js'],
      },
      manifest: {
        id: '/',
        name: brand.appName,
        short_name: brand.shortName,
        description: brand.description,
        theme_color: brand.colors.primary,
        background_color: brand.colors.canvas,
        display: 'standalone',
        start_url: '/',
        scope: '/',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
});
