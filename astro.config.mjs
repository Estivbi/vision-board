import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';

// Configuración base SSG: Astro genera HTML estático por defecto para SEO/LCP
// y React solo se hidrata en la isla del editor (/crear).
// Tailwind v4 se integra vía plugin de Vite para evitar wrappers intermedios.
export default defineConfig({
  output: 'static',
  integrations: [react()],
  vite: {
    plugins: [tailwindcss()],
  },
});
