# Lista de comprobación de lanzamiento (`docs/lanzamiento.md`)

Checklist operativo antes de publicar en producción (`main`) y llevar tráfico real desde Instagram, Pinterest o Google.

## 1. Dominio, marca de agua y variables de entorno
- [ ] Fijar dominio definitivo y configurar `PUBLIC_SITE_URL` en Vercel (actualmente apunta al dominio propio de Vercel `https://vision-board-psi-nine.vercel.app`, nunca a dominios ajenos).
- [ ] Verificar `DOMINIO_MARCA_AGUA` en [constantes.ts](../src/editor/exportacion/constantes.ts) (actualmente `@caroldev3`).
- [ ] Configurar `PUBLIC_CONTACT_EMAIL` con un correo real antes del lanzamiento público (LSSI art. 10: medio de contacto directo y efectivo además de `@caroldev3`).
- [ ] Al activar el enlace externo a formulario de lista de espera Pro (Tally / Notion / Google Forms), documentarlo previamente en `/privacidad`.
- [ ] Confirmar que `sitemap.xml`, `robots.txt` y `og:image` resuelven con el dominio definitivo y sin barras finales sobrantes (`trailingSlash: 'never'`).

## 2. Bloque P0 + P1 antes de traer tráfico de Instagram
- [ ] Hero móvil con visión board terminado visible sin scroll.
- [ ] Previews completas de las 3 plantillas y miniaturas visuales en las 8 temáticas.
- [ ] Editor precargado con tablero editable de ejemplo + onboarding de 3 pasos + confirmación explícita al cambiar plantilla si ya hay trabajo guardado.
- [ ] Formato `1080×1920` renombrado a «Stories / Reel 9:16» + bucle de compartido (Web Share, copiar enlace, pantalla de cierre con `@caroldev3` y hashtags).
- [ ] Enlace externo a formulario de lista de espera Pro (Tally / Notion / Google Forms) para los formatos Pro.

## 3. Medición sin cookies
- [ ] Elegir proveedor de analítica sin cookies (Plausible, Umami o Vercel Web Analytics).
- [ ] Implementar `AdaptadorMedicion` en [medicion.ts](../src/editor/analitica/medicion.ts) y documentarlo en `/privacidad` antes de activarlo.
- [ ] Comprobar que los UTM (`utm_source`, `utm_medium`, `utm_campaign`) llegan limpios desde bio de Instagram y Pines de Pinterest.

## 4. Verificación técnica y legal antes de producción
- [ ] `npm run check` (`typecheck`, `lint`, `format:check`, `vitest`, `astro build`, `verify:dist`) en verde.
- [ ] `npm run test:e2e` (incluyendo `e2e/accesibilidad.spec.ts`) en verde.
- [ ] Prueba real en iPhone (iOS Safari) y Android (Chrome): carga de fotos, exportación sin EXIF, hoja de compartir nativa, zona segura del reloj e instalación PWA.
- [ ] Revisar los términos de Vercel Hobby antes de activar cobros Pro en la fase 2 (Hito 7) y confirmar con gestoría si procede.
- [ ] Alta en Google Search Console y envío de `sitemap.xml`.
