/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import path from 'node:path'

// Base '/Viagens/' para GitHub Pages (override com VITE_BASE).
const base = process.env.VITE_BASE ?? '/Viagens/'

export default defineConfig({
  base,
  resolve: { alias: { '@': path.resolve(__dirname, 'src') } },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: "Rabbelo's Travel — Consultor de Viagens Pessoal",
        short_name: "Rabbelo's",
        description: 'Planeador de viagens pessoal: itinerários, hotéis, transportes e orçamento.',
        lang: 'pt-PT',
        start_url: base,
        scope: base,
        display: 'standalone',
        background_color: '#f5eee0',
        theme_color: '#8c6a2e',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,jpg}'],
        // Bibliotecas de exportação (Excel/PDF/ZIP) e o mapa-mundo decorativo não entram na instalação inicial:
        // ficam em cache na primeira vez que forem usadas.
        globIgnores: ['**/land-50m*.js', '**/exceljs*.js', '**/jspdf*.js', '**/html2canvas*.js', '**/jszip*.js', '**/purify*.js', '**/index.es-*.js'],
        runtimeCaching: [{ urlPattern: ({ url }) => url.pathname.includes('/assets/') && url.pathname.endsWith('.js'), handler: 'CacheFirst', options: { cacheName: 'modulos-exportacao', expiration: { maxEntries: 40 } } }],
        navigateFallback: 'index.html',
      },
    }),
  ],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
  },
})
