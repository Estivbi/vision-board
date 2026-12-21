/**
 * Catálogo tipado de las 4 guías prácticas de apoyo SEO definidas en docs/spec.md.
 *
 * Todas se renderizan como HTML estático (0 KB de JS) en `/guias/[slug]`, mantienen
 * tono cercano en español de España sin promesas de resultados y enlazan tanto al
 * editor `/crear` como a las páginas temáticas relacionadas.
 */

export interface SeccionGuia {
  readonly titulo: string;
  readonly parrafos: readonly string[];
  readonly lista?: readonly string[];
}

export interface GuiaContenido {
  readonly slug: string;
  readonly titulo: string;
  readonly metaDescription: string;
  readonly h1: string;
  readonly resumen: string;
  readonly tiempoLecturaMin: number;
  readonly fechaPublicacion: string;
  readonly fechaActualizacion: string;
  readonly intro: string;
  readonly secciones: readonly SeccionGuia[];
  readonly tematicasRelacionadas: readonly string[];
  readonly ctaTexto: string;
  readonly ctaUrl: string;
}

export const GUIAS: readonly GuiaContenido[] = [
  {
    slug: 'como-hacer-un-vision-board',
    titulo: 'Cómo hacer un vision board paso a paso · Guía práctica',
    metaDescription:
      'Guía paso a paso para crear un vision board claro y útil para tu móvil u ordenador. Selección de fotos, frases concretas y orden visual.',
    h1: 'Cómo hacer un vision board paso a paso sin complicarte',
    resumen: 'De elegir 3 prioridades claras a exportar un fondo limpio para tu pantalla.',
    tiempoLecturaMin: 4,
    fechaPublicacion: '2026-12-13',
    fechaActualizacion: '2026-12-21',
    intro:
      'Un vision board es un collage visual donde reúnes las metas, hábitos o proyectos que quieres tener presentes durante los próximos meses. No hace falta diseñar nada complejo: con pocas imágenes bien elegidas se lee mucho mejor.',
    secciones: [
      {
        titulo: '1. Empieza eligiendo 3 o 4 prioridades concretas',
        parrafos: [
          'El error más habitual al montar un tablero es meter treinta deseos distintos en la misma pantalla. Cuando todo compite por tu atención, acabas sin mirar ninguno.',
          'Antes de buscar fotos, anota tres o cuatro bloques claros para el año: por ejemplo, un viaje pendiente, una rutina de descanso, un proyecto personal y una meta de ahorro.',
        ],
      },
      {
        titulo: '2. Selecciona entre 5 y 9 fotos con intención',
        parrafos: [
          'En una pantalla de móvil, entre cinco y nueve imágenes dejan aire suficiente alrededor de cada pieza y evitan que el resultado parezca un mosaico saturado.',
        ],
        lista: [
          'Combina planos abiertos (paisajes, espacios, luz) con algún detalle concreto (un cuaderno, una receta, una ruta).',
          'Si mezclas fotos hechas con distintos móviles, activa la opción «Armonizar color de fotos» dentro de Estilo para darles cohesión visual.',
          'Respeta la franja superior de la pantalla de bloqueo para que el reloj no tape tu foto favorita.',
        ],
      },
      {
        titulo: '3. Añade frases cortas de acción, no eslóganes vacíos',
        parrafos: [
          'Una frase breve como «Caminar tres mañanas por semana» o «Reservar fechas antes de abril» dice mucho más que una cita genérica.',
          'Si además quieres bajar el tablero a tierra, pasa cada prioridad al planificador de 12 meses para asignar un mes concreto a cada paso.',
        ],
      },
    ],
    tematicasRelacionadas: ['2027', 'viajes', 'salud', 'carrera'],
    ctaTexto: 'Crear mi vision board ahora',
    ctaUrl: '/crear',
  },
  {
    slug: 'ideas-por-areas',
    titulo: 'Ideas para tu vision board por áreas de vida · Ejemplos',
    metaDescription:
      'Ideas concretas por áreas para montar tu vision board: salud, dinero, viajes, carrera, hogar, relaciones, estudios y ocio.',
    h1: 'Ideas para tu vision board organizadas por áreas de vida',
    resumen: 'Ejemplos visuales concretos para las 8 áreas principales sin caer en clichés.',
    tiempoLecturaMin: 4,
    fechaPublicacion: '2026-12-13',
    fechaActualizacion: '2026-12-21',
    intro:
      'Si abres el lienzo en blanco y no sabes qué imágenes elegir, dividir tus metas por áreas de vida te da una estructura inmediata. No tienes que cubrir las ocho: elige solo las dos o tres que te importan este año.',
    secciones: [
      {
        titulo: 'Salud, descanso y ocio',
        parrafos: [
          'Piensa en cómo se ve una buena semana real, no una postal imposible. Fotos luminosas de cosas que disfrutas sostener en el tiempo funcionan mucho mejor.',
        ],
        lista: [
          'Salud: paseos al aire libre, cocina casera sencilla, dormir sin pantallas cerca.',
          'Ocio: un domingo al mes sin agenda, retomar la fotografía, leer en una cafetería tranquila.',
        ],
      },
      {
        titulo: 'Carrera, estudios y dinero',
        parrafos: [
          'Para metas profesionales o de ahorro, conviene representar el resultado práctico o el entorno de trabajo en el que quieres estar.',
        ],
        lista: [
          'Carrera: un escritorio despejado, el proyecto personal que quieres publicar o un cambio de ritmo laboral.',
          'Estudios: libros pendientes, apuntes a mano, un idioma o una certificación concreta.',
          'Dinero: el motivo real del ahorro (un colchón de tranquilidad, una mudanza o un viaje específico).',
        ],
      },
      {
        titulo: 'Viajes, hogar y relaciones',
        parrafos: [
          'Son las áreas más agradecidas visualmente porque admiten fotografías propias mezcladas con referencias de lugares o interiores.',
        ],
        lista: [
          'Viajes: estaciones del año, rutas de tren, mapas o escapadas de fin de semana.',
          'Hogar: luz natural, materiales cálidos, orden por estancias o un rincón cómodo de lectura.',
          'Relaciones: cenas sin móviles, excursiones en pareja o tiempo sin prisas con familia y amistades.',
        ],
      },
    ],
    tematicasRelacionadas: ['viajes', 'dinero', 'nuevo-hogar', 'estudios'],
    ctaTexto: 'Abrir editor y elegir mi área',
    ctaUrl: '/crear',
  },
  {
    slug: 'frases-para-tu-tablero',
    titulo: 'Frases para tu vision board · Ejemplos cortos y realistas',
    metaDescription:
      'Colección de frases breves y realistas en español para acompañar las fotos de tu vision board sin lenguaje exagerado.',
    h1: 'Frases cortas y realistas para tu vision board',
    resumen: 'Textos breves centrados en hábitos y decisiones cotidianas para tus tarjetas.',
    tiempoLecturaMin: 3,
    fechaPublicacion: '2026-12-13',
    fechaActualizacion: '2026-12-21',
    intro:
      'Las mejores frases para un tablero de visión caben en una o dos líneas y describen una decisión concreta que depende de ti. Aquí tienes ejemplos escritos a mano para usar tal cual o adaptar a tu momento.',
    secciones: [
      {
        titulo: 'Para foco y trabajo',
        parrafos: ['Pensadas para recordar qué entra en tu agenda y qué queda fuera.'],
        lista: [
          'Elegir menos tareas y acabarlas bien.',
          'Terminar y publicar mi proyecto personal.',
          'Aprender a decir que no a lo que no suma.',
          'Reservar bloques sin reuniones para trabajo profundo.',
        ],
      },
      {
        titulo: 'Para hábitos diarios y calma',
        parrafos: ['En lugar de grandes propósitos de enero, recordatorios pequeños y repetibles.'],
        lista: [
          'Mover el cuerpo tres mañanas por semana.',
          'Dejar las pantallas media hora antes de dormir.',
          'Cocinar en casa con calma entre semana.',
          'Guardar un domingo al mes sin planes.',
        ],
      },
      {
        titulo: 'Para viajes, hogar y finanzas personales',
        parrafos: [
          'Anclajes sencillos para recordar a qué quieres dedicar tu tiempo y tu presupuesto.',
        ],
        lista: [
          'Ahorrar una parte fija al principio de mes.',
          'Viajar ligero y guardar tardes para pasear.',
          'Menos cosas, mejor elegidas.',
          'Una cena sin móviles cada semana.',
        ],
      },
    ],
    tematicasRelacionadas: ['salud', 'pareja', 'dinero', '2027'],
    ctaTexto: 'Añadir frases en el editor',
    ctaUrl: '/crear',
  },
  {
    slug: 'como-ponerlo-de-fondo-en-el-movil',
    titulo: 'Cómo poner tu vision board de fondo de pantalla en el móvil',
    metaDescription:
      'Guía rápida para exportar y colocar tu vision board como fondo de bloqueo en iPhone y Android sin que el reloj tape tus fotos.',
    h1: 'Cómo poner tu vision board de fondo en iPhone y Android',
    resumen: 'Tamaños recomendados, zona segura del reloj y pasos para guardarlo sin recortes.',
    tiempoLecturaMin: 3,
    fechaPublicacion: '2026-12-13',
    fechaActualizacion: '2026-12-21',
    intro:
      'Un vision board suele verse más veces en la pantalla de bloqueo del móvil que en un corcho en la pared. Para que quede nítido y el reloj no corte tus fotos, solo hay que exportar en el tamaño adecuado y evitar el zoom automático al colocarlo.',
    secciones: [
      {
        titulo: '1. Elige el formato correcto al exportar',
        parrafos: [
          'Dentro del modal Exportar encontrarás tres tamaños gratuitos específicos para móvil; además, en Estilo la opción «Zona del reloj despejada» viene activada por defecto y en la vista previa puedes marcar «Simular reloj»:',
        ],
        lista: [
          'iPhone (1170 × 2532): proporción exacta de pantalla completa moderna.',
          'Android habitual (1080 × 2400): ideal para la mayoría de pantallas alargadas 20:9.',
          'Stories / Reel 9:16 (1080 × 1920): formato 9:16 completo ideal para compartir en Instagram Stories o usar en pantallas clásicas.',
        ],
      },
      {
        titulo: '2. Colocarlo en iPhone (iOS)',
        parrafos: [
          'Al pulsar «Guardar en Fotos / Compartir» en iPhone se abre la hoja nativa del sistema para guardarlo directamente en tu carrete (o puedes usar «Descargar archivo directamente»).',
        ],
        lista: [
          'Abre la imagen en Fotos y toca el botón Compartir → «Fondo de pantalla».',
          'Pellizca ligeramente hacia dentro si iOS intenta ampliar la imagen, hasta ver la franja superior limpia debajo de la hora.',
          'Desactiva el efecto de profundidad si quieres mantener las piezas exactamente en su sitio y pulsa «Añadir».',
        ],
      },
      {
        titulo: '3. Colocarlo en Android',
        parrafos: [
          'En Android puedes guardar la imagen con el botón de descarga o desde la hoja de compartir del navegador.',
        ],
        lista: [
          'Abre la foto en tu galería o en Google Fotos, pulsa el menú de opciones → «Usar como» → «Fondo de pantalla».',
          'Selecciona «Pantalla de bloqueo» (o ambas) y comprueba que la hora cae dentro del margen superior libre.',
          'Si usas el planificador de 12 meses, puedes repetir este paso el día 1 de cada mes con el fondo mensual actualizado.',
        ],
      },
    ],
    tematicasRelacionadas: ['2027', 'viajes', 'estudios', 'salud'],
    ctaTexto: 'Diseñar mi fondo de pantalla',
    ctaUrl: '/crear?plantilla=editorial-papel',
  },
] as const;

const GUIAS_POR_SLUG = new Map<string, GuiaContenido>(GUIAS.map((g) => [g.slug, g]));

export function obtenerGuiaPorSlug(slug: string): GuiaContenido | undefined {
  return GUIAS_POR_SLUG.get(slug);
}
