import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import vercel from '@astrojs/vercel';
import tailwindcss from '@tailwindcss/vite';

// Configuración híbrida SSG + 1 ruta serverless (/api/componer):
// Astro genera HTML estático por defecto para todas las páginas (SEO/LCP, 0 KB JS fuera de /crear)
// y solo el endpoint `/api/componer` (`export const prerender = false`) corre como Vercel Function.
export default defineConfig({
  output: 'static',
  adapter: vercel(),
  trailingSlash: 'never',
  integrations: [react()],
  vite: {
    plugins: [tailwindcss()],
  },
});
