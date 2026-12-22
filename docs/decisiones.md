# Registro de decisiones (ADR)

Este documento recoge las decisiones técnicas relevantes del proyecto: el contexto, lo que se elige, las alternativas descartadas y las consecuencias.

---

## ADR-001 · Astro SSG + isla React solo en `/crear`

- **Estado:** Aceptada (Hito 0)
- **Contexto:** El producto combina páginas de captación/SEO (inicio, páginas temáticas, artículos) que deben cargar por debajo de 2,5 s LCP en móvil, con un editor visual interactivo en `/crear`.
- **Decisión:** Usar Astro en modo estático (`output: 'static'`) para todas las páginas y montar el editor como una isla React con `client:only="react"` exclusivamente en `/crear`.
- **Alternativas descartadas:**
  - *Next.js*: añade runtime JS y complejidad de servidor/hidratación que no aporta valor sin backend ni cuentas.
  - *SPA en Vite*: obliga a descargar React antes de pintar el contenido SEO y empeora LCP y rastreo inicial.
- **Consecuencias:**
  - Las páginas de contenido salen con 0 KB de JavaScript de React.
  - El editor evita errores de SSR al depender de APIs solo de navegador (`canvas`, `IndexedDB`, `Web Share`).
  - Hay que vigilar que ningún componente de `src/pages/` importe accidentalmente módulos de `src/editor/`.

---

## ADR-002 · Lógica pura separada del canvas y del DOM

- **Estado:** Aceptada (Hito 0)
- **Contexto:** La composición automática, los tamaños de exportación, la zona segura del reloj y la colocación de la marca de agua contienen reglas de negocio que deben probarse de forma determinista con TDD.
- **Decisión:** Mantener `src/editor/composicion/` y las reglas de `src/editor/exportacion/` como funciones puras de TypeScript sin dependencias de DOM ni de la librería de canvas, probadas con Vitest.
- **Alternativas descartadas:** Acoplar cálculos de layout y zona segura dentro de componentes React o nodos del canvas (dificulta el TDD y ata la lógica a la librería gráfica).
- **Consecuencias:** Tests rápidos (< 1 s) y posibilidad de cambiar de motor de canvas sin reescribir la lógica de dominio.

---

## ADR-003 · Procesamiento y almacenamiento 100 % local

- **Estado:** Aceptada (Hito 0)
- **Contexto:** Regla innegociable de privacidad: las fotos del usuario nunca salen de su dispositivo y no existen cuentas ni base de datos en la fase 1.
- **Decisión:** Procesar imágenes en el navegador (redimensionado + eliminación de EXIF al importar y exportar) y persistir estado en `IndexedDB` (imágenes) + `localStorage` (esquema versionado del tablero).
- **Alternativas descartadas:** Subida temporal a almacenamiento en la nube o cuentas de usuario.
- **Consecuencias:** Cero coste de servidor para medios, privacidad verificable por red y necesidad de gestionar migraciones de esquema local y botón visible de borrado total.

---

## ADR-004 · Planificador de 12 meses en DOM, no en canvas

- **Estado:** Aceptada (Hito 0)
- **Contexto:** El planificador (Hito 4b) requiere 12 meses con tarjetas reordenables, navegación fluida en móvil y accesibilidad completa por teclado y lector de pantalla.
- **Decisión:** Construir el planificador con elementos HTML semánticos en el DOM y una librería de arrastrar y soltar accesible (candidata: `dnd-kit`), compartiendo únicamente el modelo de datos con el canvas.
- **Alternativas descartadas:** Dibujar el planificador dentro del canvas del editor (reimplementar foco, lectores de pantalla y scroll móvil sería frágil y costoso).
- **Consecuencias:** Accesibilidad nativa y mejor UX táctil; la exportación a fondo de mes/año reutilizará el motor de exportación a partir de los datos del planificador.

---

## ADR-005 · Tailwind CSS v4 vía `@tailwindcss/vite` y TypeScript estricto

- **Estado:** Aceptada (Hito 0)
- **Contexto:** `DESIGN.md` (Hito 0b) definirá los tokens visuales del proyecto y queremos iterar rápido manteniendo CSS mínimo y tipado estricto.
- **Decisión:** Integrar Tailwind v4 directamente mediante `@tailwindcss/vite` y extender `astro/tsconfigs/strict` añadiendo `noUncheckedIndexedAccess` y `exactOptionalPropertyTypes`.
- **Alternativas descartadas:** CSS Modules (más boilerplate para tokens) o CSS-in-JS (coste en runtime).
- **Consecuencias:** Cero JS adicional para estilos y detección temprana de accesos indefinidos en arrays/objetos de la lógica pura.

---

## ADR-006 · Dependencias iniciales del Hito 0

- **Estado:** Aceptada con OK de Carol (Hito 0)
- **Contexto:** La regla 4 exige justificar cada dependencia nueva (qué aporta, alternativa descartada y peso añadido al JS del editor) y contar con aprobación previa.
- **Decisión:** Instalar el conjunto mínimo para compilar el esqueleto Astro + React + Tailwind y ejecutar verificación automática en local y CI:

| Paquete | Tipo | Qué aporta | Alternativa descartada | Peso en JS del editor |
|---|---|---|---|---|
| `astro` | prod | SSG para páginas SEO y arquitectura de islas | Next.js / Vite SPA | 0 KB (solo build/estático) |
| `@astrojs/react`, `react`, `react-dom` | prod | Isla interactiva del editor en `/crear` | Preact / Svelte (menor ecosistema para canvas y dnd accesible) | ~67,1 KB gzip medidos en `dist/_astro/` (solo en `/crear`; 0 KB en el resto de páginas) |
| `tailwindcss`, `@tailwindcss/vite` | prod | Utilidades CSS alineadas con los tokens de `DESIGN.md` | CSS Modules / CSS-in-JS | 0 KB JS (~5,5 KB CSS sin comprimir en el esqueleto base) |
| `typescript`, `@astrojs/check`, `@types/react`, `@types/react-dom` | dev | Tipado estricto en `.ts`, `.tsx` y `.astro` | JSDoc | 0 KB (dev) |
| `vitest` | dev | Runner rápido de tests unitarios para TDD en lógica pura | Jest (más fricción con ESM/TS) | 0 KB (dev) |
| `eslint`, `typescript-eslint`, `eslint-plugin-astro` | dev | Análisis estático para TS y plantillas `.astro` | Biome (soporte parcial para `.astro`) | 0 KB (dev) |
| `prettier`, `prettier-plugin-astro` | dev | Formato automático consistente en código y `.astro` | Formateo manual / Biome | 0 KB (dev) |

- **Consecuencias:**
  - Las páginas de contenido salen con 0 KB de JavaScript (verificado automáticamente en CI con `scripts/verificar-salida.mjs`).
  - Playwright, la librería de canvas, `idb` y `dnd-kit` no se instalan todavía; cada una requerirá OK propio cuando toque su hito.
  - `engines.node` queda fijado en `>=22.13.0` (compatible con Node `22.14.0` local y los requisitos de Astro y ESLint 10; `undici` transitivo emite aviso `>=22.19.0`, a tener en cuenta al actualizar Node local).

---

## ADR-007 · Elección de librería de canvas: `konva` + `react-konva`

- **Estado:** Aceptada con OK de Carol (Hito 2)
- **Contexto:** El editor (`/crear`) necesita arrastrar, redimensionar, rotar, soportar gestos táctiles (pellizcar y rotar en móvil), encuadrar fotos sin deformarlas y exportar a alta resolución en el Hito 4, manteniendo nuestro `Tablero` serializable como única fuente de verdad.
- **Comparativa medida:**

| Opción | Peso paquete (unpacked) | Peso en `/crear` (gzip) | Táctil | Encaje con React 19 |
|---|---|---|---|---|
| **`konva@10.12.0` + `react-konva@19.3.2`** | `1,99 MB` + `100 KB` | **~110,4 KB gzip** sobre React (`177,5 KB` gzip totales medidos en `dist/_astro/`) | `Transformer` + eventos multi-touch | Peer `react@^19.3.0`; declarativo sobre nuestro reducer |
| `fabric@7.4.0` | `22,2 MB` | ~95–110 KB gzip estimados | Bueno | Estado imperativo paralelo que duplica el modelo |
| Canvas 2D propio | — | 0 KB | Manual (hit-testing rotado, handles, multi-touch) | Alto coste de mantenimiento |

- **Decisión:** Adoptar `konva` + `react-konva` exclusivamente dentro de la isla `/crear`, y añadir `eslint-plugin-react-hooks` en desarrollo (`0 KB` en producción), ambos aprobados por Carol en el plan del Hito 2. *Nota:* `eslint-plugin-jsx-a11y@6.10.2` aún declara `peer eslint <= 9` (incompatible sin `--legacy-peer-deps` con nuestro `eslint@10.16.0`); queda pendiente hasta que publique soporte para ESLint 10.
- **Validaciones pendientes en dispositivo real:** los gestos táctiles (pellizco/rotación) y los límites reales de tamaño de canvas en iOS Safari y Chrome Android se validarán en dispositivos reales antes de cerrar exportación (Hito 4), y el flujo E2E de eliminación de EXIF con Playwright se incorporará al aprobar Playwright en los Hitos 3–4.
- **Consecuencias:**
  - Las páginas fuera de `/crear` mantienen **0 KB de JavaScript** (verificado por `scripts/verificar-salida.mjs`).
  - Toda acción del lienzo (mover, redimensionar, rotar, bloquear, capas, duplicar, eliminar, deshacer/rehacer) tiene equivalente accesible en DOM por teclado (`estadoEditor.ts`), evitando depender únicamente del canvas.

---

## ADR-008 · Persistencia local (`idb` + `localStorage`), archivo `.visionboard.json` y PWA ligera

- **Estado:** Aceptada con OK de Carol (Hito 3)
- **Contexto:** El tablero y sus fotos deben sobrevivir a recargas sin cuentas ni servidor, permitir mover un proyecto entre dispositivos, ofrecer un borrado total visible y funcionar sin conexión como PWA sin añadir JavaScript a las páginas SEO.
- **Decisión:**
  1. **`idb@8.0.4` (~1,2 KB gzip, 0 dependencias transitivas)** para guardar los `Blob` de imágenes en `IndexedDB` (`vision-board-db`) y `localStorage` para el JSON versionado (`vision-board:tablero:v1`) con validación estricta en `esquemaLocal.ts`. *Alternativa descartada:* guardar imágenes en `localStorage` (límite de ~5 MB y bloqueo síncrono).
  2. **Archivo portátil `.visionboard.json`:** JSON autocontenido con las imágenes raster ya reducidas (`<= 1600 px`, sin EXIF) en base64, rechazando cualquier SVG o URL remota al importar e importando de forma atómica en una transacción IDB. *Alternativa descartada:* `.zip` con `jszip`/`fflate` para evitar dependencias extra.
  3. **PWA sin Workbox:** `public/manifest.webmanifest`, iconos SVG propios y `public/sw.js` registrado únicamente desde `EditorApp.tsx` (así `/` y las futuras páginas SEO conservan **0 KB de JS**). *Alternativa descartada:* Workbox (añade complejidad de build y peso innecesario para 1 ruta offline).
- **Consecuencias:**
  - Cero datos personales en servidor y borrado total garantizado en un botón con confirmación (cancelando cualquier autoguardado pendiente).
  - Limitaciones conocidas: Safari puede desalojar almacenamiento local tras 7 días sin uso (por eso se ofrece "Guardar copia" visible); la sincronización entre múltiples pestañas abiertas a la vez y los iconos PNG `apple-touch-icon` se pulirán antes del lanzamiento (Hitos 5–6).

---

## ADR-009 · Motor de exportación offscreen Canvas 2D y Playwright E2E

- **Estado:** Aceptada con OK de Carol (Hito 4)
- **Contexto:** La exportación debe producir imágenes limpias (sin guías del editor ni reloj simulado), en cualquiera de los 5 formatos gratuitos aunque se haya editado en otro tamaño, con marca de agua obligatoria en zona inferior segura, sin metadatos EXIF y sin añadir dependencias de producción.
- **Decisión:**
  1. **Canvas 2D offscreen desacoplado de Konva (`renderExportacion.ts`, `0 KB` en deps):** reescala piezas proporcionalmente al `areaUtil` del formato destino (`adaptarPiezasAFormato`), aplica una guarda contra el límite de ~16,7 MP en Safari iOS (`calcularEscalaSeguraCanvas`), dibuja siempre la marca de agua vía `calcularMarcaAgua` y exporta a `Blob` PNG/JPEG sin EXIF. *Alternativa descartada:* `stage.toDataURL()` sobre el `Stage` visible (obligaría a ocultar guías/Transformer, mutar el tamaño del editor para cambiar de formato y acoplaría exportación a Konva).
  2. **Compartir nativo en móvil (`Web Share API` con archivos):** usa `navigator.share({ files })` cuando `navigator.canShare` lo soporta para guardar directo en Fotos, con descarga directa `<a download>` como respaldo.
  3. **`@playwright/test` en desarrollo (`0 KB` en producción):** añadido para verificar de extremo a extremo la persistencia tras recarga, las dimensiones exactas del archivo exportado y la ausencia de marcadores EXIF.
- **Consecuencias:**
  - Cero dependencias de producción añadidas en el Hito 4.
  - La fidelidad visual entre lienzo Konva y exportación offscreen depende de mantener sincronizados los estilos de marco y tipografía (compartidos mediante los tokens de `DESIGN.md` y `plantillas.ts`).

---

## ADR-010 · Planificador de 12 meses en DOM con `@dnd-kit/core`

- **Estado:** Aceptada con OK de Carol (Hito 4b)
- **Contexto:** El planificador anual necesita 12 meses con tarjetas reordenables en escritorio y móvil, accesibilidad por teclado y lector de pantalla, conversión desde piezas del vision board y exportación a fondos de mes y de año.
- **Decisión:** Instalar `@dnd-kit/core@6.3.1` (~12 KB gzip, compatible con React 19, sensores de ratón, táctil con delay corto y teclado) exclusivamente en `/crear`, persistir en `localStorage` (`vision-board:planificador:v1`) y renderizar fondos de mes y año en Canvas 2D offscreen (`1170 × 2532` con zona del reloj y marca de agua). *Alternativa descartada:* HTML5 Drag & Drop nativo (soporte táctil deficiente en iOS Safari y sin sensor de teclado integrado).
- **Consecuencias:**
  - Cero JS añadido fuera de `/crear`.
  - Borrar todos los datos locales limpia simultáneamente tablero, IndexedDB y planificador.

---

## ADR-011 · Interfaz de medición sin cookies desacoplada del proveedor

- **Estado:** Aceptada con OK de Carol (Hito 6)
- **Contexto:** `docs/spec.md` §11 define eventos clave de producto (tableros iniciados, exportados, clics en Pro, metas creadas y fondos mensuales descargados) que deben medirse sin cookies ni datos personales, pero la elección definitiva de proveedor de analítica se pospone hasta el lanzamiento (Hito 8).
- **Decisión:** Crear un contrato tipado (`src/editor/analitica/medicion.ts`) con tipos cerrados sin PII y un `ADAPTADOR_MEDICION_NULO` activo por defecto (`0 KB` de dependencias externas y `0` peticiones de red). *Alternativa descartada:* instalar `@vercel/analytics` o un script externo desde ahora, lo que introduciría tráfico de terceros antes de decidir proveedor y obligaría a abrir excepciones prematuras en `verificar-salida.mjs`.
- **Consecuencias:**
  - Todos los puntos de instrumentación quedan probados y listos; enchufar Plausible, Umami o Vercel Web Analytics en el Hito 8 requiere únicamente implementar `AdaptadorMedicion` y actualizar `/privacidad`.
  - Limitación conocida sin cookies: los parámetros UTM se leen en `/crear`; si una visita aterriza en `/` o en una guía y luego navega al editor, los UTM no se propagan entre páginas salvo en enlaces directos (como `/m` o los enlaces profundos de bio/Stories previstos en P1.7).
  - Cero impacto en privacidad, rendimiento y funcionamiento offline.

---

## ADR-012 · Marca de agua temporal con `stibios · @caroldev3` (sin dominios ajenos)

- **Estado:** Aceptada por decisión explícita de Carol (plan de acción P0.1)
- **Contexto:** `producto.md` preveía incluir `<dominio>/m` en la firma inferior de cada exportación, pero el dominio provisional `visionboard.app` no pertenece al proyecto (está en venta) y no debe aparecer en ninguna imagen compartida.
- **Decisión:** Fijar `DOMINIO_MARCA_AGUA = 'stibios · @caroldev3'` y `RUTA_CORTA_MARCA_AGUA = ''` en `src/editor/exportacion/constantes.ts` como desviación temporal documentada hasta registrar un dominio propio. Se mantiene la página `/m` lista (y con `noindex`) para activarla en cuanto exista dominio definitivo, momento en que bastará actualizar ambas constantes.
- **Consecuencias:**
  - Ninguna exportación ni página pública muestra dominios ajenos que no controlemos.
  - Atribución directa al perfil `@caroldev3` en tráfico de Instagram/Stories mientras se elige dominio propio.

---

## ADR-013 · Activación de Vercel Web Analytics sin cookies solo en `/crear`

- **Estado:** Aceptada con OK de Carol (Hito 8)
- **Contexto:** Hace falta medir el embudo real del editor (inicio → exportación → compartido → interés Pro) con atribución UTM sin introducir cookies ni scripts en las páginas estáticas de SEO.
- **Decisión:** Instalar `@vercel/analytics` (~1 KB gzip, 0 dependencias transitivas) y activarlo únicamente dentro de `EditorApp.tsx` vía `activarAnaliticaVercelSiCorresponde()`, deshabilitado en `localhost`/`127.0.0.1` para mantener el entorno local y las pruebas E2E con 0 tráfico externo. *Alternativa descartada:* inyectar el script globalmente en `BaseLayout.astro` (rompería el invariante de 0 KB JS fuera de `/crear`).
- **Consecuencias:**
  - Las páginas de contenido (`/`, `/vision-board/*`, `/guias/*`, `/privacidad`, `/terminos`) mantienen 0 KB de JS ejecutable.
  - Todos los eventos se serializan mediante listas cerradas (`serializarEventoParaVercel`), garantizando que nunca salen textos ni fotos del usuario.
  - `/privacidad` documenta explícitamente el uso de Vercel Web Analytics sin cookies.

---

## ADR-014 · Asistente de composición híbrido (Gemini solo texto + fallback local + Redis efímero)

- **Fecha:** 2026-12-22
- **Contexto:** Queremos ofrecer un asistente «Montar con tus fotos» donde la usuaria sube sus fotos y escribe en 1–2 líneas qué quiere para el año, sin romper la promesa core de privacidad («las fotos nunca salen del dispositivo») ni arriesgar factura si un Reel se viraliza.
- **Decisión:**
  1. **Arquitectura híbrida:** instalar `@google/genai` (0 KB en cliente) y `@astrojs/vercel` para exponer una única ruta serverless `POST /api/componer` (`export const prerender = false`), manteniendo las 19 páginas HTML estáticas y con 0 KB JS fuera de `/crear`.
  2. **Solo texto a Gemini:** las fotos se procesan y componen 100 % en el navegador (`compositorInteligente.ts`). Al servidor solo viaja el resumen breve opcional (≤ 280 chars) y el conteo anónimo de orientaciones. Se usa `gemini-3.5-flash-lite` con `store: false`, `maxRetries: 0` y `timeout: 5000 ms`.
  3. **Fallback silencioso y alertas sin spam:** contador efímero diario + techo silencioso anti-bot por IP hasheada en Upstash Redis vía `fetch` REST (0 dependencias extra, sin base de datos de usuarios). Al cruzar 70 %, 90 %, límite diario o `429`, envía alerta deduplicada (memoria + Redis `SET NX`) a Telegram y al webhook opcional `STIBIOS_ALERT_WEBHOOK_URL` (`stibios-agents`), degradando en silencio al compositor local.
- **Consecuencias:**
  - Las imágenes del usuario nunca salen del dispositivo y el editor sigue funcionando 100 % offline.
  - `/privacidad` y `public/llms.txt` matizan explícitamente el envío opcional del resumen de texto.
  - **Nota legal EEE/Europa:** antes de activar `GEMINI_API_KEY` en producción para usuarias en la UE/EEE, revisar en Google AI Studio si las condiciones vigentes exigen capa de pago (billing activo) para tráfico del EEE; hasta entonces o ante cualquier límite, la web degrada de forma transparente al compositor local.

