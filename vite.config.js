import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

const coopCoepPlugin = {
  name: 'coop-coep-headers',
  configureServer(server) {
    server.middlewares.use((_req, res, next) => {
      res.setHeader('Cross-Origin-Opener-Policy', 'same-origin')
      res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp')
      next()
    })
  },
}

export default defineConfig({
  plugins: [
    react(),
    coopCoepPlugin,
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'icons/*.png'],
      manifest: {
        name: 'QuickDocs',
        short_name: 'QuickDocs',
        description: 'Browser-based PDF toolkit',
        theme_color: '#0066ff',
        background_color: '#0a0a0a',
        display: 'standalone',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
          { src: 'icons/icon-180.png', sizes: '180x180', type: 'image/png' },
        ],
      },
    }),
  ],
  build: {
    rollupOptions: {
      external: ['mupdf', 'node:fs', 'node:module', 'fs', 'module'],
      output: {
        globals: {
          mupdf: 'mupdf',
        },
      },
    },
    commonjsOptions: {
      include: [/node_modules/],
      transformMixedEsModules: true,
    },
  },
  worker: {
    format: 'es',
    rollupOptions: {
      external: ['mupdf', 'node:fs', 'node:module', 'fs', 'module'],
    },
  },
  optimizeDeps: {
    exclude: ['mupdf'],
    include: [],
  },
  resolve: {
    alias: {
      'node:fs': false,
      'node:module': false,
      'fs': false,
      'module': false,
    },
  },
  define: {
    'process.env': {},
    'global': 'globalThis',
  },
})
