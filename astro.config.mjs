import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';

// Configuración base SSG: Astro genera HTML estático por defecto para SEO/LCP
// y React solo se hidrata en la isla del editor (/crear).
// `trailingSlash: 'never'` alinea URLs locales, canonical, sitemap.xml y Vercel.
export default defineConfig({
  output: 'static',
  trailingSlash: 'never',
  integrations: [react()],
  vite: {
    plugins: [tailwindcss()],
  },
});
