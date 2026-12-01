# Vision board · Especificación

Web para crear tu vision board en pocos minutos, personalizarlo y descargarlo para el móvil, como fondo de pantalla o para compartir. Gratis, en español, sin registro y con las fotos solo en tu dispositivo. Proyecto de Carol bajo su marca personal Stibios (no es una empresa).

Nombre de trabajo: `vision-board`. Nombre y dominio sin decidir.

---

## 1. Reglas

Las reglas de privacidad, producto y explicación de decisiones viven en `AGENTS.md` y en `.agents/rules/`, que Antigravity carga solo; con Claude Code, `CLAUDE.md` las importa. Este documento es la especificación: qué se construye, cómo y en qué orden.

---

## 2. Propuesta y público

- **Para quién:** quien quiere ordenar sus metas del año de forma visual y tenerlas a la vista en el móvil. Picos de uso esperados: finales de diciembre y enero, y de forma más pequeña septiembre, cumpleaños y cambios de etapa.
- **Qué lo diferencia (hipótesis a validar):** en español, sin registro, con las fotos en tu dispositivo, guiado por áreas de la vida y pensado para que el resultado sea un **fondo de pantalla** que de verdad uses.
- **Qué no es:** una red social, un planificador completo ni una herramienta de diseño general.

### Calidad visual (criterio de producto)
El objetivo es que un tablero hecho aquí se vea mejor que el que sale de pedir una imagen a un generador de IA. No se compite generando imágenes: los generadores actuales dibujan texto legible y llegan a 4K, aunque según su propia documentación pueden fallar en ortografía y al mezclar varias imágenes. La ventaja está en lo que no resuelven bien:
- **Tus fotos reales, sin deformar**, y el texto exacto que tú escribes.
- **Edición pieza a pieza:** mover, cambiar y rehacer sin volver a empezar.
- **Formato exacto de pantalla**, con la zona del reloj y los iconos respetada.
- **Armonización de color:** un tratamiento opcional que unifica fotos dispares con la paleta de la plantilla (tono, contraste y grano suave), para que un conjunto de fotos de móvil se vea cohesionado.

Reglas de diseño:
- **Pocas plantillas, muy cuidadas.** 8 bien resueltas valen más que 40 mediocres.
- **Tipografía:** pares de fuentes elegidos a mano, jerarquía clara y márgenes constantes.
- **Composición:** rejillas con espaciado coherente, sombras suaves, marcos (papel, polaroid, recorte) y detalles con medida. Nada de pegatinas genéricas.
- **Paletas** cohesionadas, con contraste suficiente para texto sobre foto.
- **Fondo de pantalla** pensado para que se lea con el reloj y los iconos encima.

Método:
1. Se redacta un `DESIGN.md` con los tokens (paleta, tipografías, espaciado, sombras, tratamiento de fotos) antes de programar.
2. Se diseñan maquetas de 3 plantillas y Carol las aprueba antes de construir el editor.
3. Cada hito de interfaz se revisa visualmente con capturas reales en móvil.
4. Se comparan lado a lado con un tablero hecho por un generador de imágenes usando las mismas fotos y se anotan las diferencias.

---

## 3. Flujo de usuario

1. **Entrada:** la página de inicio o una página temática (por ejemplo "vision board 2027") con un botón único: "Crea tu tablero".
2. **Áreas:** el usuario elige entre 3 y 6 áreas (salud, dinero, viajes, carrera, hogar, relaciones, aprendizaje, ocio). Salta con "empezar en blanco".
3. **Estilo:** elige una plantilla (paleta, tipografía y composición). Todas son editables después.
4. **Contenido:** sube fotos (arrastrar, elegir o pegar), añade palabras y frases. Hay frases sugeridas por área que se pueden cambiar.
5. **Edición:** mover, redimensionar, rotar, ordenar capas, cambiar fondo, fuente y color. Hay una **composición automática** que reorganiza las piezas si el usuario no quiere colocarlas a mano.
6. **Exportar:** elige dispositivo y tamaño, ve la vista previa y descarga o comparte.
7. **Volver:** al reabrir la web, el tablero sigue ahí (guardado en el navegador). Se puede guardar y abrir como archivo.

El primer tablero completo debe poder hacerse en **menos de 3 minutos desde el móvil**.

---

## 4. Funcionalidad del MVP

### Editor
- Lienzo con piezas: imagen, texto, forma sencilla y fondo (color, degradado o imagen).
- 8 plantillas iniciales y 8 paletas. Composición automática por rejilla.
- Deshacer y rehacer, duplicar, eliminar, bloquear, traer al frente y enviar atrás.
- Edición con **gestos táctiles** (pellizcar, rotar) y con teclado.
- Imágenes: se reducen al importar (máximo razonable de lado largo), se descarta el EXIF y se guardan en IndexedDB.

### Exportación
Tamaños iniciales (valores de partida, a validar con dispositivos reales):

| Destino | Tamaño | Plan |
|---|---|---|
| Móvil, pantalla de bloqueo (iPhone) | 1170 × 2532 | Gratis |
| Móvil, Android habitual | 1080 × 2400 | Gratis |
| Móvil genérico | 1080 × 1920 | Gratis |
| Compartir en redes | 1080 × 1350 | Gratis |
| Escritorio | 1920 × 1080 | Gratis |
| Tablet | 1668 × 2388 | Pro |
| Escritorio alta resolución | 2560 × 1440 | Pro |
| Póster imprimible A3 (300 ppp) | 3508 × 4961 | Pro (PDF) |

- **Zona segura para pantalla de bloqueo:** la parte superior se reserva para el reloj. Opción "mantener zona del reloj despejada" activada por defecto en formatos de móvil. Los valores de la zona se ajustan probando en dispositivos reales.
- **Descargar o compartir:** en móvil se usa la hoja de compartir del sistema (Web Share con archivos) para guardar en Fotos, con descarga normal como alternativa.
- El archivo exportado no contiene EXIF ni metadatos de ubicación.

### Guardado
- Autoguardado en el navegador (IndexedDB para imágenes y localStorage para el diseño).
- Exportar e importar el proyecto como archivo, para cambiar de dispositivo.
- Botón visible para borrar todos los datos locales.
- Instalable como PWA, con el editor funcionando sin conexión.

### Planificador de 12 meses (interactivo)
- Un tablero de arrastrar y soltar con 12 columnas, una por mes. Las metas son tarjetas (texto corto, imagen opcional y etiqueta de área) que se arrastran a un mes.
- Las tarjetas se crean desde cero o se **generan a partir de las piezas del vision board** ("convertir en meta").
- **En móvil:** una pantalla estrecha no cabe 12 columnas, así que se ve un mes a la vez y se cambia deslizando. Para mover una tarjeta hay tres vías: arrastrarla con el dedo, tocarla y elegir "Mover a…" en un menú de meses, o arrastrarla sobre la vista del año.
- **Vista del año:** todos los meses a la vez. En escritorio son las 12 columnas; en móvil es una cuadrícula de 12 mosaicos con las metas resumidas. Se puede arrastrar una tarjeta directamente sobre el mosaico de un mes.
- Todo funciona con teclado: mover una tarjeta entre meses con atajos y anunciar el cambio a lectores de pantalla.
- Marcar metas como hechas y ver el progreso del año.
- **Fondos:** se puede exportar el fondo de **cualquier mes** (metas de ese mes y una imagen del tablero) o un **fondo del año** con los 12 meses de un vistazo. Es el gancho de retorno: un fondo nuevo cada mes.
- Mismo almacenamiento local que el tablero, sin cuenta.

---

## 5. Modelo gratis y Pro

| | Gratis | Pro (fase 2) |
|---|---|---|
| Crear, editar y guardar en el navegador | Sí | Sí |
| Descarga en tamaños básicos | Sí, con marca de agua discreta | Sin marca de agua |
| Resolución alta y tamaños extra | No | Sí |
| PDF imprimible A3/A4 | No | Sí |
| Todos los tamaños de una vez (pack de fondos) | No | Sí |
| Plantillas premium y packs temáticos | No | Sí |
| Planificador de 12 meses interactivo y vista del año | Sí | Sí |
| Fondo de cualquier mes o del año completo, de uno en uno | Sí, con marca de agua | Sin marca de agua |
| Los 12 fondos del año de una vez y PDF imprimible del año | No | Sí |

Decisiones de producto, a confirmar por Carol:
- **Pago único, no suscripción.** Encaja mejor con un producto que se usa en picos y que no requiere soporte continuo.
- **Precio:** es una hipótesis a probar, no un dato. Empezar con un precio bajo de lanzamiento hasta mediados de enero y revisar con datos.
- **Marca de agua** discreta, en la zona inferior segura, con una ruta corta que permita medir tráfico. Cada tablero compartido funciona como anuncio.
- **La creación nunca se limita.** Lo único que cambia con Pro es la marca de agua y las extras de exportación.
- **Anuncios:** no.

### Cobro (fase 2, no activo)
- Interfaz `PasarelaPago` independiente del proveedor. Primer proveedor en modo de pruebas.
- Sin cuentas ni base de datos: tras el pago se emite una **clave de licencia firmada** que el navegador guarda y una función serverless verifica. La clave se envía por email.
- Hasta que Carol decida activar cobros, el botón Pro solo registra interés. Antes de cobrar de verdad conviene consultar con una gestoría las obligaciones fiscales.

---

## 6. SEO y captación (parte del producto)

- **Páginas temáticas** que abren el editor con una plantilla y frases precargadas: vision board 2027, de viajes, de dinero, de salud, de pareja, de nuevo hogar, de estudios, de carrera. Cada una con contenido propio, ejemplos y preguntas frecuentes.
- **Contenido de apoyo:** cómo hacer un vision board, ideas por áreas, frases para tu tablero, cómo ponerlo de fondo en el móvil.
- **Técnico:** metadatos y Open Graph por página, Schema.org, sitemap, `robots.txt` y `llms.txt`. Imágenes optimizadas. El editor no se carga en las páginas de contenido.
- **Palabras clave:** validar volumen y competencia con herramientas gratuitas antes de fijar las páginas definitivas. No hay datos medidos todavía.
- **Canales:** Pinterest (formato vertical), vídeos cortos mostrando cómo se hace un tablero en 30 segundos, y la marca de agua de cada tablero compartido.
- **Cronología:** publicar antes de Navidad para que Google tenga tiempo de indexar antes del pico de enero. El SEO tarda semanas, así que parte del primer año puede quedar fuera.

---

## 7. Arquitectura

```
vision-board/
├── src/
│   ├── pages/              (Astro: inicio, temáticas, blog, legales)
│   ├── editor/             (isla React, solo en /crear)
│   │   ├── lienzo/         canvas, piezas, selección, gestos
│   │   ├── composicion/    composición automática y plantillas (lógica pura)
│   │   ├── exportacion/    tamaños, zona segura, marca de agua, EXIF
│   │   ├── planificador/   tablero de 12 meses (arrastrar y soltar, DOM)
│   │   ├── almacen/        IndexedDB, localStorage, archivo de proyecto
│   │   └── pro/            licencia y pasarela (detrás de un flag)
│   ├── contenido/          páginas temáticas y artículos
│   └── componentes/
├── public/                 fuentes, iconos, manifest PWA
├── fixtures/               imágenes sintéticas de prueba
├── docs/
│   ├── spec.md
│   ├── decisiones.md
│   └── licencias.md
├── AGENTS.md
└── .agents/rules/
```

### Decisiones de diseño (cada una se explica a Carol al implementarla)
- **Astro + isla React.** Las páginas de contenido son HTML estático rápido, y el editor se carga solo donde hace falta.
- **Lógica pura separada del canvas.** Composición, tamaños de exportación, zona segura y colocación de la marca de agua son funciones sin dependencia del DOM, para probarlas con Vitest.
- **Librería de canvas:** elegir con una comparación medida (peso, soporte táctil, calidad de exportación a gran tamaño, accesibilidad). Candidata: Konva. Se documenta en `docs/decisiones.md`.
- **Planificador en DOM, no en canvas.** Las tarjetas y las columnas son elementos HTML reales, lo que da teclado, lectores de pantalla y desplazamiento táctil sin esfuerzo. El vision board sí va en canvas porque necesita posición libre, rotación y exportación a imagen. Comparten datos: una pieza del tablero puede convertirse en tarjeta.
- **Exportación a gran tamaño en móvil:** los navegadores móviles limitan el tamaño del canvas. Hay que comprobar el límite real y tener un plan (renderizar por partes o reducir) para los formatos Pro.
- **Marca de agua y EXIF en la exportación**, no en el editor, para que se aplique siempre y no se pueda olvidar.
- **Persistencia local** con versión de esquema, para poder migrar tableros guardados cuando cambie el formato.
- **Sin base de datos.** La licencia firmada evita tener cuentas y datos personales que proteger.

### Dependencias previstas (justificar cada una)
Astro, React, TypeScript, Tailwind, una librería de canvas, una librería pequeña para IndexedDB, una librería de arrastrar y soltar con soporte de teclado (candidata: dnd-kit), Vitest, Playwright. Nada más sin consultar.

---

## 8. Imágenes y licencias

- **Fotos del usuario:** subidas por él. En los términos de uso, el usuario declara que tiene derecho a usarlas.
- **Biblioteca incluida (opcional):** solo si hay una fuente con licencia clara. Hay que **leer y documentar las condiciones** (atribución, uso en una herramienta, límites de la API, hotlinking) antes de usar ninguna. No están verificadas.
- **Alternativa para el MVP:** sin biblioteca, con un pequeño pack propio o de dominio público y subida de fotos del usuario.
- Fuentes tipográficas con licencia abierta, alojadas en el proyecto.

---

## 9. Calidad
- TDD en la lógica pura: composición, tamaños, zona segura, marca de agua y licencias.
- Playwright: crear un tablero, recargar y comprobar que persiste, exportar y comprobar dimensiones del archivo, y que el archivo no lleva EXIF.
- Pruebas en dispositivos reales: iPhone y Android, además del navegador de escritorio.
- Accesibilidad: teclado completo en el editor, foco visible, contraste, textos alternativos y movimiento reducido.
- Rendimiento: LCP bajo 2,5 s en móvil en las páginas de contenido; el editor carga bajo demanda.
- `eslint`, `prettier` y `tsc --noEmit` limpios.

---

## 10. Hitos

Cada hito termina con tests en verde, resumen de decisiones y OK de Carol.

| Hito | Contenido | Resultado |
|---|---|---|
| 0 | Repo, Astro, reglas, `.gitignore`, CI básico, `docs/decisiones.md` | Esqueleto que compila |
| 0b | `DESIGN.md` (paleta, tipografías, espaciado, tratamiento de fotos) y 3 plantillas en maqueta aprobadas por Carol | Dirección visual validada antes de programar el editor |
| 1 | Lógica pura: composición, plantillas, tamaños y zona segura, con tests | Módulos probados sin interfaz |
| 2 | Editor: lienzo, imágenes, texto, fondo, deshacer/rehacer, táctil y teclado | Se puede componer un tablero |
| 3 | Guardado local, archivo de proyecto, borrado de datos y PWA | El tablero persiste y funciona sin conexión |
| 4 | Exportación: tamaños, vista previa, marca de agua, sin EXIF, compartir | Fondo de pantalla descargable en móvil |
| 4b | Planificador de 12 meses: tarjetas, vista del año, arrastrar y soltar (táctil y teclado), progreso y fondos de mes y de año | Plan del año interactivo |
| 5 | Inicio, páginas temáticas, SEO técnico, política de privacidad y términos | Web lista para publicar |
| 6 | Contenido de apoyo, medición sin cookies, Open Graph y revisión de accesibilidad | Lista de comprobación de lanzamiento |
| 7 (fase 2) | Botón Pro, interés medido, licencia firmada y pasarela en modo de pruebas | Pro listo pero desactivado |
| 8 | Lanzamiento: dominio, Search Console, Pinterest, primeras piezas de contenido | Web pública |

Objetivo: tener los hitos 0 a 5 antes de Navidad. El 4b entra si el tiempo lo permite; si no, se publica en enero como novedad. Es un objetivo, no una promesa; se ajusta según el avance.

---

## 11. Medición
- Tableros iniciados, tableros exportados y porcentaje que llega a exportar.
- Proporción de visitas desde móvil.
- Clics en Pro (interés).
- Metas colocadas en meses y fondos del mes descargados.
- Visitas desde la ruta corta de la marca de agua.
- Páginas temáticas que atraen tráfico.

Todo con analítica sin cookies. Qué herramienta concreta usar se decide en el hito 6.

---

## 12. Pendiente de Carol
1. **Nombre y dominio.** Todavía no comprobados.
2. **Pro:** confirmar qué entra y qué precio de salida probar.
3. **Cobro:** cuándo activarlo y consulta con gestoría.
4. **Imágenes:** pack propio o biblioteca con licencia.
5. **Analítica:** si se mide el uso o no, y con qué herramienta.
6. **Hosting:** confirmar en los términos de Vercel si el plan gratuito permite cobrar. No he podido confirmarlo en la documentación actual. Alternativa: otro hosting estático gratuito.
7. Comprobar el espacio libre del Mac: `node_modules` y las pruebas con Playwright ocupan bastante.

## 13. Primer mensaje para el agente
> Lee `AGENTS.md`, las reglas de `.agents/rules/` y `docs/spec.md`. Usa `/plan` y empieza por el hito 0: antes de escribir código, resúmeme en pocas líneas cómo vas a montar el proyecto y por qué, y espera mi OK. Las fotos del usuario nunca salen del dispositivo, y explícame las decisiones, no el lenguaje.
