# Vision board · Sistema de diseño (`DESIGN.md`)

Dirección visual, tokens y reglas de composición para el producto y las plantillas. Ningún estilo de interfaz ni plantilla se inventa fuera de estos tokens.

---

## 1. Principios visuales

1. **Estética editorial, no pegatinas genéricas:** jerarquía tipográfica clara, márgenes constantes, aire alrededor de las fotos y detalles medidos.
2. **Pensado para pantalla de bloqueo real:** la zona superior del reloj y la zona inferior de accesos rápidos siempre respiran.
3. **Cohesión entre fotos dispares:** cada plantilla define una receta opcional de armonización de color (tono, contraste, saturación y grano sutil) para que fotos tomadas con distintos móviles parezcan de la misma serie.
4. **Contraste y accesibilidad:** mínimo `4.5:1` en texto normal y `3:1` en titulares grandes; respeto estricto a `prefers-reduced-motion`.

---

## 2. Tokens de interfaz (web y editor)

| Token | Valor | Uso |
|---|---|---|
| `--color-fondo` | `#FAF8F5` | Fondo principal de página |
| `--color-superficie` | `#FFFFFF` | Tarjetas, paneles y barra de herramientas |
| `--color-superficie-alt` | `#F2EDE4` | Fondos secundarios y chips |
| `--color-borde` | `#E4DDD2` | Divisores y bordes `1px` |
| `--color-tinta` | `#1E1B18` | Texto principal (contraste > 15:1 sobre `#FAF8F5`) |
| `--color-tinta-suave` | `#625A51` | Texto secundario y ayudas (contraste > 6:1) |
| `--color-acento` | `#A84A2E` | Acción principal ("Crea tu tablero") (contraste > 5.3:1 con blanco) |
| `--color-acento-hover` | `#8F3D25` | Estado hover/activo |
| `--color-foco` | `#1E1B18` | Anillo de foco visible por teclado (`2px solid`, `offset 2px`) |

### Escala de espaciado y radios
- **Unidad base:** `4px`. Escala: `4, 8, 12, 16, 24, 32, 48, 64`.
- **Radios de interfaz:** `6px` (controles), `12px` (tarjetas), `999px` (etiquetas/pills).
- **Sombras de interfaz:** `0 1px 2px rgb(30 27 24 / 0.06)`, `0 12px 32px rgb(30 27 24 / 0.08)`.

---

## 3. Tipografía (sin CDNs externos)

En el Hito 0b usamos pilas editoriales nativas para cero peticiones externas. Antes del Hito 2 se autoalojarán en `public/fonts/` pares `.woff2` con licencia SIL OFL verificada en `docs/licencias.md`:

| Rol | Pila editorial Hito 0b | Candidata OFL autoalojada (Hito 2) |
|---|---|---|
| Serif editorial (títulos y citas) | `'Iowan Old Style', 'Palatino Linotype', 'Book Antiqua', Georgia, serif` | Cormorant Garamond / Instrument Serif |
| Sans limpia (interfaz y etiquetas) | `ui-sans-serif, -apple-system, BlinkMacSystemFont, 'Helvetica Neue', sans-serif` | Plus Jakarta Sans / Inter |
| Mono sutil (numeración y firma) | `ui-monospace, 'SFMono-Regular', Menlo, monospace` | IBM Plex Mono |

---

## 4. Zona segura de pantalla de bloqueo y marca de agua

Valores de partida para formato móvil `1170 × 2532` (relación `9:19.48`), a afinar en dispositivos reales:

- **Zona del reloj (superior):** `27 %` superior (`0 %` a `27 %` de altura). Se mantiene despejada con fondo limpio o degradado sutil; ninguna foto ni frase clave invade esta franja cuando la opción *"Mantener zona del reloj despejada"* está activa (activada por defecto).
- **Área útil de composición:** del `27 %` al `91 %` de altura, con margen lateral constante del `6 %`.
- **Zona inferior segura y marca de agua:** del `91 %` al `100 %`. La firma se sitúa centrada en el borde seguro inferior (`bottom: 4.5 %`), tamaño discreto (`~10 px` en vista previa / `~28 px` a `1170px`), `letter-spacing: 0.14em`, opacidad `60 %`, con ruta corta de medición (ej. `visionboard.app/m` como marcador hasta elegir dominio definitivo).

---

## 5. Las 3 plantillas iniciales (Hito 0b)

### Plantilla 1 · Editorial Papel
- **Sensación:** revista independiente, calma, orden y luz natural.
- **Paleta:** fondo `#F5F0E8`, tinta `#1F1C18`, tinta suave `#6B6258`, acento `#B85D3B`, filete `#DDD4C6`.
- **Composición:** rejilla asimétrica de 2 columnas con `gap: 10px`, esquinas rectas (`2px`), pequeños encabezados numerados en mono (`01 · VIAJES`, `02 · RITMO`) y tarjeta de intención en serif con filete superior.
- **Tratamiento de fotos (armonización):** `sepia(0.12) saturate(0.88) contrast(1.03) brightness(0.99)` + velo cálido `rgba(184, 93, 59, 0.04)` + grano sutil (`opacity: 0.05`).

### Plantilla 2 · Polaroid & Diario
- **Sensación:** cuaderno personal táctil, recuerdos en papel fotográfico.
- **Paleta:** fondo lino `#EAE3D7`, papel marco `#FFFDF9`, tinta `#26211C`, tinta suave `#6F655B`, acento salvia `#5E715C`.
- **Composición:** collage medido con marcos Polaroid (`padding: 7px 7px 22px`), rotaciones contenidas (`-2.5deg` a `+2deg`), sombras suaves multicapa y cinta washi translúcida discreta (`rgba(226, 214, 192, 0.72)`).
- **Tratamiento de fotos (armonización):** acabado película mate `contrast(0.94) saturate(0.86) sepia(0.14) brightness(1.02)` + grano suave (`opacity: 0.06`).

### Plantilla 3 · Nocturno OLED
- **Sensación:** enfoque nocturno sofisticado, ideal para pantallas OLED y lectura nítida del reloj blanco.
- **Paleta:** fondo `#131211`, superficie `#1E1C1A`, borde `#2F2B27`, tinta `#F4EFE6`, tinta suave `#A89F92`, acento dorado apagado `#C8A96A`.
- **Composición:** rejilla geométrica limpia con `radius: 8px`, tarjeta de enfoque central en serif sobre superficie elevada y fotos con leve viñeta inferior para integrar pies discretos.
- **Tratamiento de fotos (armonización):** cinematográfico contenido `contrast(1.06) saturate(0.80) brightness(0.90)` + viñeta suave `rgba(19, 18, 17, 0.25)`.

---

## 6. Criterio de aceptación visual

Antes de pasar al Hito 1, Carol revisa estas 3 plantillas con las mismas fotos de muestra en formato móvil (con y sin simulación de reloj, y con armonización activada/desactivada) para decidir si la calidad visual cumple el listón del producto.
