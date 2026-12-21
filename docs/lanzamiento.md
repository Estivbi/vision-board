# Lista de comprobación de lanzamiento (`docs/lanzamiento.md`)

Checklist operativo antes de publicar en producción (`main`) y llevar tráfico real desde Instagram, Pinterest o Google.

## 1. Dominio, marca de agua y variables de entorno
- [x] Configurar `PUBLIC_CONTACT_EMAIL` con correo real (`carolinarodriguezdev@gmail.com` ya fijado como valor por defecto en `sitio.ts`).
- [ ] Elegir y conectar dominio definitivo en Vercel; configurar `PUBLIC_SITE_URL`, `PUBLIC_WATERMARK_DOMAIN=<dominio>` y `PUBLIC_WATERMARK_PATH=/m`.
- [ ] Al activar el enlace externo a formulario de lista de espera Pro (Tally / Notion / Google Forms), documentarlo previamente en `/privacidad`.
- [ ] Confirmar que `sitemap.xml`, `robots.txt` y `og:image` resuelven con el dominio definitivo y sin barras finales sobrantes (`trailingSlash: 'never'`).

## 2. Bloque P0 + P1 antes de traer tráfico de Instagram
- [ ] Hero móvil con visión board terminado visible sin scroll.
- [ ] Previews completas de las 3 plantillas y miniaturas visuales en las 8 temáticas.
- [ ] Editor precargado con tablero editable de ejemplo + onboarding de 3 pasos + confirmación explícita al cambiar plantilla si ya hay trabajo guardado.
- [ ] Formato `1080×1920` renombrado a «Stories / Reel 9:16» + bucle de compartido (Web Share, copiar enlace, pantalla de cierre con `@caroldev3` y hashtags).
- [ ] Enlace externo a formulario de lista de espera Pro (Tally / Notion / Google Forms) para los formatos Pro.

## 3. Medición sin cookies
- [x] Elegir proveedor de analítica sin cookies: **Vercel Web Analytics** habilitado en el proyecto de Vercel.
- [x] Implementar `AdaptadorMedicion` en [adaptadorVercel.ts](../src/editor/analitica/adaptadorVercel.ts) (solo en `/crear`, desactivado en localhost/E2E) y documentarlo en `/privacidad` y `ADR-013`.
- [ ] Comprobar en el panel de Vercel Analytics que llegan los eventos (`tablero_iniciado`, `tablero_exportado`, `compartido_copiado`, `clic_pro`) con los UTM de [lanzamiento-canales.md](./lanzamiento-canales.md).

## 4. Verificación técnica y legal antes de producción
- [ ] `npm run check` (`typecheck`, `lint`, `format:check`, `vitest`, `astro build`, `verify:dist`) en verde.
- [ ] `npm run test:e2e` (incluyendo `e2e/accesibilidad.spec.ts`) en verde.
- [ ] Prueba real en iPhone (iOS Safari) y Android (Chrome): carga de fotos, exportación sin EXIF, hoja de compartir nativa, zona segura del reloj e instalación PWA.
- [ ] Revisar los términos de Vercel Hobby antes de activar cobros Pro en la fase 2 (Hito 7) y confirmar con gestoría si procede.
- [ ] Alta en Google Search Console y envío de `sitemap.xml`.
