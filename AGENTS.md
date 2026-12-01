# Vision board · reglas del proyecto

Web gratuita para crear un vision board (tablero de visión) en minutos, personalizarlo y descargarlo para el móvil, como fondo de pantalla o para compartir. En español, sin registro, y las fotos nunca salen del dispositivo. Proyecto de Carol bajo su marca personal Stibios (no es una empresa). Especificación completa en `docs/spec.md`.

## Stack
- Astro para las páginas (SEO) y una isla React para el editor, que se carga solo en `/crear`.
- Editor sobre canvas (decisión a justificar en `docs/decisiones.md` antes de elegir librería; candidata: Konva).
- Planificador de 12 meses en DOM con arrastrar y soltar accesible, no en canvas.
- TypeScript estricto, npm, Tailwind. Despliegue en Vercel (plan gratuito; revisar si permite cobrar antes de activar Pro, ver `docs/spec.md`).
- Sin base de datos ni cuentas en la fase 1. Todo el estado vive en el navegador (IndexedDB y localStorage).
- Tests: Vitest para la lógica pura y Playwright para los flujos.

## Reglas que no se rompen
1. **Las imágenes del usuario no se suben a ningún servidor.** Se procesan y se guardan solo en el navegador. Se quita el EXIF (ubicación incluida) al exportar.
2. Sin registro, sin cuentas y sin cookies de seguimiento. Si se mide uso, que sea analítica sin cookies y se documenta en la política de privacidad.
3. Sin promesas de resultados. El producto es visualización de objetivos y planificación: nunca prometer que atrae dinero, salud o pareja.
4. Ninguna dependencia nueva sin explicar por qué y esperar el OK de Carol. Fuentes autoalojadas, sin CDNs de terceros en producción.
5. Las imágenes de biblioteca solo de fuentes con licencia verificada y documentada en `docs/licencias.md`. Sin hotlinking.
6. El cobro (fase 2) va detrás de una interfaz independiente del proveedor y **no se activa** sin decisión expresa de Carol. Hasta entonces, el botón Pro solo mide interés.
7. Accesibilidad: todo lo que se hace con el ratón se puede hacer con teclado, contraste suficiente, textos alternativos y respeto a `prefers-reduced-motion`.
8. Rendimiento: las páginas de contenido no cargan el editor. Objetivo: LCP por debajo de 2,5 s en móvil.
9. **La calidad visual es criterio de aceptación.** Ningún hito de interfaz se da por terminado sin que Carol revise capturas reales en móvil. El diseño parte de `DESIGN.md`; no se inventan estilos fuera de sus tokens.

## Forma de trabajar
- SDD y TDD: primero la especificación y el test, después el código.
- Ramas hacia `develop`. A `main` solo con OK de Carol.
- Commits y ramas en español.
- Antes de cada hito, usa `/plan`, resume en pocas líneas y espera el OK de Carol.
- No ejecutes comandos destructivos ni fuera de la carpeta del proyecto.

## Cómo explicar
Carol tiene nivel avanzado: no expliques el lenguaje, explica las decisiones. Detalles en `.agents/rules/explicar-decisiones.md`.
