import type { AreaVida } from '../editor/composicion/tipos';

/**
 * Catálogo tipado de las 8 páginas temáticas SEO definidas en docs/spec.md.
 *
 * Cada entrada se vincula exclusivamente a una plantilla aprobada en DESIGN.md
 * y a un área de vida existente, de modo que el CTA abra `/crear` con ese punto
 * de partida sin duplicar configuraciones ni prometer resultados.
 */

export interface PreguntaFrecuente {
  readonly pregunta: string;
  readonly respuesta: string;
}

export interface PaginaTematica {
  readonly slug: string;
  readonly etiquetaCorta: string;
  readonly resumen: string;
  readonly titulo: string;
  readonly metaDescription: string;
  readonly h1: string;
  readonly intro: string;
  readonly plantillaId: 'editorial-papel' | 'polaroid-diario' | 'nocturno-oled';
  readonly area: AreaVida;
  readonly ideasVisuales: readonly string[];
  readonly frasesSugeridas: readonly string[];
  readonly preguntasFrecuentes: readonly PreguntaFrecuente[];
}

export const TEMATICAS: readonly PaginaTematica[] = [
  {
    slug: '2027',
    etiquetaCorta: 'Vision board 2027',
    resumen: 'Reúne tus prioridades del año en una sola pantalla de bloqueo.',
    titulo: 'Vision board 2027 · Crea tu tablero de metas gratis',
    metaDescription:
      'Diseña tu vision board 2027 en minutos y descárgalo como fondo de pantalla para tu móvil. Gratis, sin registro y con tus fotos siempre en tu dispositivo.',
    h1: 'Vision board 2027 para tener tus prioridades a la vista',
    intro:
      'Ordena en una sola pantalla lo que quieres cuidar este año: viajes pendientes, hábitos diarios, proyectos personales y descansos. Elige tus fotos, ajusta los textos y llévalo como fondo de bloqueo.',
    plantillaId: 'editorial-papel',
    area: 'carrera',
    ideasVisuales: [
      'Una imagen principal que resuma el ritmo que quieres dar a 2027.',
      'Entre 4 y 6 fotos repartidas por áreas concretas (salud, descanso, trabajo, viajes).',
      'Una frase breve por bloque para recordar qué decisión diaria sostiene cada meta.',
    ],
    frasesSugeridas: [
      'Menos propósitos en papel, más foco cada semana',
      'Elegir tres prioridades claras para 2027',
      'Guardar tiempo real para lo que importa',
      'Revisar el plan al empezar cada mes',
    ],
    preguntasFrecuentes: [
      {
        pregunta: '¿Cuántas fotos conviene poner en un vision board 2027?',
        respuesta:
          'Entre 5 y 9 fotos suele ser el punto equilibrado para pantalla de bloqueo: se distingue todo de un vistazo sin saturar el móvil.',
      },
      {
        pregunta: '¿Puedo combinar el tablero 2027 con metas por meses?',
        respuesta:
          'Sí. Desde el editor puedes convertir cualquier foto o frase del tablero en una meta del planificador de 12 meses y descargar un fondo nuevo cada mes.',
      },
      {
        pregunta: '¿Mis fotos se suben a internet al crear el tablero?',
        respuesta:
          'No. Todo ocurre en tu navegador: tus imágenes se guardan solo en tu dispositivo y al exportar eliminamos cualquier dato de ubicación.',
      },
    ],
  },
  {
    slug: 'viajes',
    etiquetaCorta: 'Viajes',
    resumen: 'Destinos pendientes, rutas de montaña y escapadas en formato cuaderno.',
    titulo: 'Vision board de viajes · Planifica tus próximos destinos',
    metaDescription:
      'Crea un vision board de viajes con tus destinos pendientes y escapadas del año. Gratis, sin cuenta y adaptado a la pantalla de bloqueo del móvil.',
    h1: 'Vision board de viajes para recordar tus próximos destinos',
    intro:
      'Reúne en un collage limpio las ciudades, rutas de montaña o escapadas de fin de semana que quieres preparar este año, para tener tus próximos destinos a la vista cuando organices fechas.',
    plantillaId: 'polaroid-diario',
    area: 'viajes',
    ideasVisuales: [
      'Fotos de paisajes, trenes, mapas o cafeterías del lugar que quieres visitar.',
      'Un título con la estación o el mes en que planeas la escapada.',
      'Formato Polaroid para dar un toque de cuaderno de viaje a tus recuerdos futuros.',
    ],
    frasesSugeridas: [
      'Conocer la costa en otoño sin prisas',
      'Escapada de fin de semana a la montaña',
      'Viajar ligero y guardar tardes para pasear',
      'Reservar fechas antes de que el año vuele',
    ],
    preguntasFrecuentes: [
      {
        pregunta: '¿Qué tamaño conviene elegir para llevarlo en el móvil?',
        respuesta:
          'El formato de pantalla de bloqueo (1170 × 2532 en iPhone o 1080 × 2400 en Android) deja despejada la franja superior del reloj para que no tape tus fotos.',
      },
      {
        pregunta: '¿Puedo mezclar fotos de distintos viajes y tonos de luz?',
        respuesta:
          'Sí. Las plantillas incluyen armonización de color opcional para dar cohesión a fotos con iluminación diferente.',
      },
      {
        pregunta: '¿Puedo añadir fechas para cada viaje?',
        respuesta:
          'Sí, puedes escribir etiquetas cortas en el tablero o pasar cada destino al planificador mensual para repartir escapadas durante el año.',
      },
    ],
  },
  {
    slug: 'dinero',
    etiquetaCorta: 'Dinero y ahorro',
    resumen: 'Ordena tus metas de ahorro, presupuesto y proyectos con claridad.',
    titulo: 'Vision board de dinero y ahorro · Visualiza tus objetivos financieros',
    metaDescription:
      'Crea un vision board de ahorro y finanzas personales sin promesas vacías. Ordena tus metas de presupuesto, colchón de tranquilidad y proyectos.',
    h1: 'Vision board de dinero para ordenar tus objetivos de ahorro',
    intro:
      'Pon cara concreta a tu presupuesto: un colchón de tranquilidad, cancelar una deuda, preparar una mudanza o ahorrar para un proyecto propio. Un recordatorio visual para tener presentes tus prioridades de gasto.',
    plantillaId: 'nocturno-oled',
    area: 'dinero',
    ideasVisuales: [
      'Imágenes ligadas al motivo real de tu ahorro (vivienda, formación, viaje o tiempo libre).',
      'Cifras o hitos concretos y realistas en tarjetas tipográficas sobrias.',
      'Fondo oscuro de alto contraste para leer tus recordatorios con claridad en el móvil.',
    ],
    frasesSugeridas: [
      'Ahorrar una parte fija al principio de mes',
      'Revisar mis gastos una vez a la semana',
      'Construir un colchón de tranquilidad',
      'Elegir en qué merece la pena gastar este año',
    ],
    preguntasFrecuentes: [
      {
        pregunta: '¿Para qué usar un tablero visual con las finanzas personales?',
        respuesta:
          'No sustituye a un presupuesto ni promete ingresos: sirve simplemente como recordatorio visual del destino concreto de tu ahorro.',
      },
      {
        pregunta: '¿Es seguro poner objetivos personales de ahorro en esta web?',
        respuesta:
          'Sí. No hay registro ni servidores guardando tu tablero: todo queda únicamente en el almacenamiento local de tu navegador.',
      },
      {
        pregunta: '¿Cómo dividir una meta anual de ahorro por meses?',
        respuesta:
          'En la pestaña Plan puedes crear un hito mensual o convertir una pieza del tablero en meta para marcar cada mes completado.',
      },
    ],
  },
  {
    slug: 'salud',
    etiquetaCorta: 'Salud y hábitos',
    resumen: 'Rutinas diarias de movimiento, descanso y cocina en casa.',
    titulo: 'Vision board de salud y hábitos · Cuida tu rutina diaria',
    metaDescription:
      'Diseña un vision board de salud, descanso y hábitos sostenibles. Sin cuentas ni seguimiento: guarda tu fondo de pantalla en segundos.',
    h1: 'Vision board de salud centrado en hábitos reales y sostenibles',
    intro:
      'Enfócate en rutinas que puedas sostener todo el año: caminar más, cocinar en casa, dormir mejor o reservar tiempo de descanso. Evita metas extremas y diseña un recordatorio sereno.',
    plantillaId: 'editorial-papel',
    area: 'salud',
    ideasVisuales: [
      'Fotos luminosas de comidas caseras, paseos al aire libre o deporte que disfrutes.',
      'Frases cortas centradas en acciones semanales medibles, no en resultados rápidos.',
      'Espacio en blanco suficiente para que el tablero transmita calma al desbloquear el móvil.',
    ],
    frasesSugeridas: [
      'Mover el cuerpo tres mañanas por semana',
      'Dejar las pantallas media hora antes de dormir',
      'Cocinar en casa con calma entre semana',
      'Caminar un rato al sol cada día',
    ],
    preguntasFrecuentes: [
      {
        pregunta: '¿Qué tipo de frases funcionan mejor en un tablero de hábitos?',
        respuesta:
          'Las que describen una acción concreta bajo tu control, como "salir a caminar 30 minutos" o "preparar la cena en casa".',
      },
      {
        pregunta: '¿Puedo cambiar el tablero si mi rutina cambia a mitad de año?',
        respuesta:
          'Sí. Tu proyecto se guarda en tu navegador y también puedes exportarlo como archivo .visionboard.json para editarlo cuando quieras.',
      },
      {
        pregunta: '¿Se comparte algún dato de salud con terceros?',
        respuesta:
          'Nunca. La aplicación funciona en local, sin cuentas, sin base de datos y sin cookies de seguimiento.',
      },
    ],
  },
  {
    slug: 'pareja',
    etiquetaCorta: 'Pareja y relaciones',
    resumen: 'Planes compartidos, escapadas y pequeños rituales semanales.',
    titulo: 'Vision board de pareja y relaciones · Cuida el tiempo compartido',
    metaDescription:
      'Crea un vision board de pareja o relaciones personales con planes compartidos, viajes y pequeños rituales cotidianos. Gratis y 100 % privado.',
    h1: 'Vision board de pareja para dar espacio a vuestros planes',
    intro:
      'Tanto si lo preparas en pareja como si quieres cuidar tus vínculos con amistades y familia, un tablero visual reúne en una sola pantalla los planes que queréis compartir este año.',
    plantillaId: 'polaroid-diario',
    area: 'relaciones',
    ideasVisuales: [
      'Recuerdos favoritos juntos combinados con lugares que queréis conocer este año.',
      'Pequeños rituales semanales: una cena sin móviles, excursiones o proyectos en común.',
      'Estilo Polaroid con márgenes limpios para combinar fotos personales con notas breves.',
    ],
    frasesSugeridas: [
      'Una cena sin móviles cada semana',
      'Llamar a mi gente sin esperar a una ocasión',
      'Escuchar con atención cuando estoy con alguien',
      'Reservar un fin de semana al trimestre para desconectar',
    ],
    preguntasFrecuentes: [
      {
        pregunta: '¿Podemos hacer un vision board entre dos personas?',
        respuesta:
          'Sí. Podéis montarlo juntos desde un mismo dispositivo o exportar el archivo .visionboard.json para pasarlo al otro móvil y seguir editándolo.',
      },
      {
        pregunta: '¿Es privado subir fotos personales de pareja o familia?',
        respuesta:
          'Las fotos nunca se suben a ningún servidor. Permanecen únicamente en tu dispositivo y al exportar eliminamos cualquier dato de ubicación.',
      },
      {
        pregunta: '¿Puedo descargarlo en tamaño horizontal para el ordenador?',
        respuesta:
          'Sí. Además de pantalla de bloqueo móvil, la versión gratuita incluye exportación en formato escritorio (1920 × 1080) y redes (1080 × 1350).',
      },
    ],
  },
  {
    slug: 'nuevo-hogar',
    etiquetaCorta: 'Nuevo hogar',
    resumen: 'Referencias de luz, materiales y orden para tu mudanza o reforma.',
    titulo: 'Vision board de nuevo hogar · Organiza tu mudanza o reforma',
    metaDescription:
      'Diseña un vision board para tu nuevo hogar, decoración o reforma. Reúne referencias de luz, materiales y orden en un tablero privado.',
    h1: 'Vision board de nuevo hogar para definir el estilo de tu espacio',
    intro:
      'Reúne en un solo lugar las referencias de luz natural, materiales, distribución y pequeños cambios que quieres hacer en casa. Ideal para preparar una mudanza, una reforma o simplemente ordenar por estancias.',
    plantillaId: 'editorial-papel',
    area: 'hogar',
    ideasVisuales: [
      'Fotos de texturas, maderas, textiles, lámparas y rincones luminosos.',
      'Separar por bloques: salón, cocina, zona de lectura o terraza.',
      'Paleta cálida en papel para comparar colores y materiales sin distracciones.',
    ],
    frasesSugeridas: [
      'Un salón con luz natural y orden',
      'Menos cosas, mejor elegidas',
      'Cuidar un rincón cómodo para leer',
      'Avanzar una estancia cada mes sin prisas',
    ],
    preguntasFrecuentes: [
      {
        pregunta: '¿Puedo usarlo como moodboard de decoración?',
        respuesta:
          'Sí. Puedes colocar referencias de muebles, colores y textiles, ajustar sus tamaños y bloquear las piezas base mientras pruebas combinaciones.',
      },
      {
        pregunta: '¿Sirve para planificar fases de una mudanza o reforma?',
        respuesta:
          'Sí. El planificador de 12 meses integrado te permite repartir compras, trámites o mejoras habitación por habitación.',
      },
      {
        pregunta: '¿Qué pasa si quiero empezar de cero con otra estancia?',
        respuesta:
          'Puedes guardar tu proyecto actual como archivo .visionboard.json en tu dispositivo y crear un tablero limpio cuando quieras.',
      },
    ],
  },
  {
    slug: 'estudios',
    etiquetaCorta: 'Estudios',
    resumen: 'Organiza lecturas, oposiciones, idiomas y bloques de práctica.',
    titulo: 'Vision board de estudios · Mantén el foco en tu formación',
    metaDescription:
      'Crea un vision board de estudios, oposiciones o idiomas. Visualiza tu rutina de lectura y bloques de práctica sin registro.',
    h1: 'Vision board de estudios para sostener tu ritmo de aprendizaje',
    intro:
      'Ya sea una oposición, un idioma, un grado o un proyecto de lectura, reúne en una sola imagen tus metas de aprendizaje y tus bloques diarios de práctica para tenerlos presentes cada semana.',
    plantillaId: 'nocturno-oled',
    area: 'aprendizaje',
    ideasVisuales: [
      'Un escritorio ordenado, libros pendientes o el certificado que estás preparando.',
      'Bloques claros de hábito: treinta minutos diarios, lecturas del trimestre o simulacros.',
      'Estética sobria y de alto contraste para evitar distracciones en el móvil o portátil.',
    ],
    frasesSugeridas: [
      'Leer doce libros a lo largo del año',
      'Dedicar treinta minutos al día a practicar',
      'Tomar notas a mano de lo que aprendo',
      'Repasar un bloque antes de abrir uno nuevo',
    ],
    preguntasFrecuentes: [
      {
        pregunta: '¿Puedo exportar el tablero como fondo para el portátil de estudio?',
        respuesta:
          'Sí. El formato de escritorio (1920 × 1080) está disponible gratis para tener tus metas visibles al abrir el ordenador.',
      },
      {
        pregunta: '¿Cómo organizar exámenes o entregas a lo largo del curso?',
        respuesta:
          'Usa la vista Plan del editor para distribuir asignaturas, lecturas o fechas de examen en los 12 meses y marcarlas al completarlas.',
      },
      {
        pregunta: '¿Funciona sin conexión a internet en la biblioteca?',
        respuesta:
          'Sí. Una vez abierto el editor, puede instalarse como aplicación web (PWA) y funciona en local sin depender de conexión.',
      },
    ],
  },
  {
    slug: 'carrera',
    etiquetaCorta: 'Carrera y proyectos',
    resumen: 'Define habilidades, proyectos propios y prioridades profesionales.',
    titulo: 'Vision board de carrera · Define tus próximos pasos profesionales',
    metaDescription:
      'Crea un vision board de carrera profesional o proyecto propio. Ordena habilidades, hitos y prioridades del año en tu navegador.',
    h1: 'Vision board de carrera para enfocar tus próximos pasos',
    intro:
      'Clarifica hacia dónde quieres llevar tu trabajo este año: lanzar un proyecto propio, cambiar de rol, aprender una habilidad concreta o proteger mejor tu tiempo. Sin ruido y con metas accionables.',
    plantillaId: 'editorial-papel',
    area: 'carrera',
    ideasVisuales: [
      'Referencias de proyectos que admiras, tu espacio de trabajo ideal o el hito que quieres publicar.',
      'Tres o cuatro decisiones claras en lugar de una lista interminable de tareas.',
      'Rejilla editorial limpia para revisar tus objetivos al inicio de cada semana.',
    ],
    frasesSugeridas: [
      'Terminar y publicar mi proyecto personal',
      'Elegir menos tareas y acabarlas bien',
      'Aprender a decir que no a lo que no suma',
      'Reservar bloques sin reuniones para trabajo profundo',
    ],
    preguntasFrecuentes: [
      {
        pregunta: '¿Qué diferencia a un vision board profesional de una lista de tareas?',
        respuesta:
          'El tablero marca la dirección general del año en un vistazo; después puedes bajar cada dirección a hitos concretos en el planificador de 12 meses.',
      },
      {
        pregunta: '¿Puedo usar capturas de proyectos o notas propias sin riesgo?',
        respuesta:
          'Sí. Ningún archivo se envía a servidores externos: todo permanece en tu navegador y puedes borrarlo por completo cuando quieras.',
      },
      {
        pregunta: '¿Se puede imprimir o compartir en otros tamaños?',
        respuesta:
          'Gratis puedes exportar para móvil, escritorio y formato vertical para compartir. Los tamaños de alta resolución y póster A3 están previstos para la futura versión Pro.',
      },
    ],
  },
] as const;

const TEMATICAS_POR_SLUG = new Map<string, PaginaTematica>(TEMATICAS.map((t) => [t.slug, t]));

export function obtenerTematicaPorSlug(slug: string): PaginaTematica | undefined {
  return TEMATICAS_POR_SLUG.get(slug);
}

export function construirUrlEditorTematica(tematica: PaginaTematica): string {
  return `/crear?plantilla=${tematica.plantillaId}&area=${tematica.area}`;
}
