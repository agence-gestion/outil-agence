import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const contentSecurityPolicy = (supabaseUrl = '') =>
  [
    "default-src 'self'",
    `connect-src 'self' ${supabaseUrl}`.trim(),
    "img-src 'self' data:",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ');

/** Seulement dans la version finale : le serveur de développement a besoin de scripts en ligne. */
const securityPlugin = (supabaseUrl?: string): Plugin => ({
  name: 'content-security-policy',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      attrs: {
        'http-equiv': 'Content-Security-Policy',
        content: contentSecurityPolicy(supabaseUrl),
      },
      injectTo: 'head-prepend',
    },
  ],
});

export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    securityPlugin(loadEnv(mode, import.meta.dirname).VITE_SUPABASE_URL),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Agence',
        short_name: 'Agence',
        description: 'Loyers, reversements et contrats de l’agence.',
        lang: 'fr',
        display: 'standalone',
        background_color: '#ffffff',
        theme_color: '#0c1f42',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png}', '**/inter-latin-wght-*.woff2'] },
    }),
  ],
}));
