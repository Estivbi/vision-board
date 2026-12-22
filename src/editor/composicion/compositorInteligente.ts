import { obtenerAnioObjetivo } from '../exportacion/constantes';
import type { NumeroMes } from '../planificador/estadoPlanificador';
import { componerAutomaticamente } from './autoComposicion';
import { FRASES_POR_AREA, obtenerPlantillaPorId, PLANTILLAS_APROBADAS } from './plantillas';
import type { AreaVida, FormatoExportacion, Pieza } from './tipos';

/**
 * Motor local de composición inteligente (Opción A) y puente de maquetación
 * para propuestas devueltas por el asistente de texto `/api/componer` (Opción B).
 *
 * Nunca envía imágenes fuera del dispositivo: las fotos se analizan solo por
 * dimensiones (vertical/horizontal/cuadrada) y se componen 100 % en local.
 */

export type PlantillaSoportadaId = 'editorial-papel' | 'polaroid-diario' | 'nocturno-oled';

export interface FotoLocalEntrada {
  readonly imagenId: string;
  readonly textoAlternativo: string;
  readonly ancho: number;
  readonly alto: number;
}

export interface ResumenOrientaciones {
  readonly verticales: number;
  readonly horizontales: number;
  readonly cuadradas: number;
  readonly total: number;
}

export interface MetaSugerida {
  readonly titulo: string;
  readonly mes: NumeroMes;
  readonly area: AreaVida;
}

export interface PropuestaComposicion {
  readonly modo: 'ia' | 'local';
  readonly plantillaId: PlantillaSoportadaId;
  readonly area: AreaVida;
  readonly titulo: string;
  readonly frases: readonly string[];
  readonly metasPlan: readonly MetaSugerida[];
}

const PLANTILLAS_VALIDAS: readonly PlantillaSoportadaId[] = [
  'editorial-papel',
  'polaroid-diario',
  'nocturno-oled',
];

const PALABRAS_CLAVE_POR_AREA: readonly {
  readonly area: AreaVida;
  readonly plantillaPorDefecto: PlantillaSoportadaId;
  readonly titularBase: string;
  readonly palabras: readonly string[];
}[] = [
  {
    area: 'viajes',
    plantillaPorDefecto: 'polaroid-diario',
    titularBase: 'VIAJES',
    palabras: [
      'viaj',
      'japon',
      'italia',
      'playa',
      'montana',
      'escapada',
      'avion',
      'tren',
      'mundo',
      'conocer',
      'costa',
      'vacacion',
    ],
  },
  {
    area: 'dinero',
    plantillaPorDefecto: 'nocturno-oled',
    titularBase: 'AHORRO Y CALMA',
    palabras: [
      'ahorr',
      'diner',
      'finanz',
      'invert',
      'colchon',
      'presupuesto',
      'sueldo',
      'ingres',
      'deuda',
      'economi',
    ],
  },
  {
    area: 'salud',
    plantillaPorDefecto: 'editorial-papel',
    titularBase: 'HÁBITOS',
    palabras: [
      'salud',
      'correr',
      'gimnasio',
      'deporte',
      'entren',
      'yoga',
      'pilates',
      'dormir',
      'descans',
      'cocin',
      'comer',
      'caminar',
      'habito',
    ],
  },
  {
    area: 'relaciones',
    plantillaPorDefecto: 'polaroid-diario',
    titularBase: 'TIEMPO JUNTOS',
    palabras: ['pareja', 'familia', 'amig', 'cenas', 'juntos', 'amor', 'boda', 'cari', 'planes'],
  },
  {
    area: 'hogar',
    plantillaPorDefecto: 'editorial-papel',
    titularBase: 'NUEVO HOGAR',
    palabras: [
      'casa',
      'piso',
      'hogar',
      'mudanz',
      'reform',
      'decor',
      'salon',
      'cocina',
      'orden',
      'hipoteca',
    ],
  },
  {
    area: 'aprendizaje',
    plantillaPorDefecto: 'editorial-papel',
    titularBase: 'ESTUDIOS',
    palabras: [
      'estudi',
      'libro',
      'leer',
      'idioma',
      'ingles',
      'oposic',
      'master',
      'curso',
      'aprender',
      'carrera universitaria',
      'examen',
    ],
  },
  {
    area: 'carrera',
    plantillaPorDefecto: 'nocturno-oled',
    titularBase: 'CARRERA',
    palabras: [
      'trabaj',
      'proyect',
      'negoci',
      'emprend',
      'ascens',
      'cliente',
      'portafolio',
      'freelance',
      'empresa',
      'lanzar',
    ],
  },
  {
    area: 'ocio',
    plantillaPorDefecto: 'editorial-papel',
    titularBase: 'A MI RITMO',
    palabras: ['calma', 'creativ', 'dibuj', 'musica', 'tiempo libre', 'pintar', 'escribir'],
  },
];

function normalizarTexto(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

/** Resume cuántas fotos locales son verticales, horizontales o cuadradas (sin datos de imagen). */
export function resumirOrientaciones(fotos: readonly FotoLocalEntrada[]): ResumenOrientaciones {
  let verticales = 0;
  let horizontales = 0;
  let cuadradas = 0;

  for (const foto of fotos) {
    const ancho = Math.max(1, foto.ancho);
    const alto = Math.max(1, foto.alto);
    if (alto > ancho * 1.1) {
      verticales += 1;
    } else if (ancho > alto * 1.1) {
      horizontales += 1;
    } else {
      cuadradas += 1;
    }
  }

  return {
    verticales,
    horizontales,
    cuadradas,
    total: fotos.length,
  };
}

/** Detecta el área principal y la plantilla más coherente a partir del texto libre. */
export function detectarAreaYPlantillaDesdeTexto(resumen: string): {
  readonly area: AreaVida;
  readonly plantillaId: PlantillaSoportadaId;
  readonly titularBase: string;
} {
  const normalizado = normalizarTexto(resumen);

  let mejor = PALABRAS_CLAVE_POR_AREA[7]!; // ocio / A MI RITMO por defecto
  let mejorPuntuacion = 0;

  for (const entrada of PALABRAS_CLAVE_POR_AREA) {
    let puntos = 0;
    for (const palabra of entrada.palabras) {
      if (normalizado.includes(palabra)) {
        puntos += 1;
      }
    }
    if (puntos > mejorPuntuacion) {
      mejorPuntuacion = puntos;
      mejor = entrada;
    }
  }

  let plantillaId: PlantillaSoportadaId = mejor.plantillaPorDefecto;
  if (
    normalizado.includes('oscuro') ||
    normalizado.includes('noche') ||
    normalizado.includes('minimal')
  ) {
    plantillaId = 'nocturno-oled';
  } else if (
    normalizado.includes('polaroid') ||
    normalizado.includes('diario') ||
    normalizado.includes('cuaderno')
  ) {
    plantillaId = 'polaroid-diario';
  } else if (normalizado.includes('beige') || normalizado.includes('editorial')) {
    plantillaId = 'editorial-papel';
  }

  return {
    area: mejor.area,
    plantillaId,
    titularBase: mejor.titularBase,
  };
}

/**
 * Genera una propuesta editorial completa 100 % en local (Opción A),
 * usada también como fallback silencioso cuando el endpoint IA no está disponible.
 */
export function generarPropuestaLocal(
  resumen: string,
  anio: number = obtenerAnioObjetivo(),
  variacion: number = 0,
): PropuestaComposicion {
  const deteccion = detectarAreaYPlantillaDesdeTexto(resumen);
  const bancoFrases = FRASES_POR_AREA[deteccion.area] ?? FRASES_POR_AREA.ocio;

  const indice1 = Math.abs(variacion) % bancoFrases.length;
  const indice2 = (indice1 + 1) % bancoFrases.length;
  const frase1 = bancoFrases[indice1] ?? 'Menos prisa, más foco en lo que suma';
  const frase2 = bancoFrases[indice2] ?? 'Un paso concreto cada mes';

  const plantillaId =
    variacion === 0
      ? deteccion.plantillaId
      : (PLANTILLAS_VALIDAS[
          (PLANTILLAS_VALIDAS.indexOf(deteccion.plantillaId) + Math.abs(variacion)) %
            PLANTILLAS_VALIDAS.length
        ] ?? deteccion.plantillaId);

  const mesesSugeridos: readonly NumeroMes[] = [1, 4, 9];
  const metasPlan: MetaSugerida[] = [
    { titulo: frase1, mes: mesesSugeridos[0]!, area: deteccion.area },
    { titulo: frase2, mes: mesesSugeridos[1]!, area: deteccion.area },
    {
      titulo:
        bancoFrases[(indice2 + 1) % bancoFrases.length] ?? 'Revisar avances y ajustar el trimestre',
      mes: mesesSugeridos[2]!,
      area: deteccion.area,
    },
  ];

  return {
    modo: 'local',
    plantillaId,
    area: deteccion.area,
    titulo: `${deteccion.titularBase} ${anio}`,
    frases: [frase1, frase2],
    metasPlan,
  };
}

/**
 * Convierte una propuesta (de Gemini o del motor local) + las fotos locales del usuario
 * en piezas posicionadas dentro del formato actual respetando la zona segura del reloj.
 */
export function aplicarPropuestaAPiezas(
  propuesta: PropuestaComposicion,
  fotos: readonly FotoLocalEntrada[],
  formato: FormatoExportacion,
  mantenerZonaReloj: boolean,
  variacion: number = 0,
): Pieza[] {
  const plantilla = obtenerPlantillaPorId(propuesta.plantillaId) ?? PLANTILLAS_APROBADAS[0]!;

  // Priorizar fotos verticales al principio en formatos verticales para llenar mejor
  // el hueco principal sin recortes bruscos; al pedir "Otra composición", rotar el orden.
  const ordenadas = [...fotos].sort((a, b) => {
    const ratioA = a.alto / Math.max(1, a.ancho);
    const ratioB = b.alto / Math.max(1, b.ancho);
    return formato.orientacion === 'vertical' ? ratioB - ratioA : ratioA - ratioB;
  });

  const desplazamiento = ordenadas.length > 0 ? Math.abs(variacion) % ordenadas.length : 0;
  // Acotamos a 20 fotos para dejar hueco a título + 2 frases sin superar el límite de 24 piezas.
  const fotosRotadas = (
    desplazamiento > 0
      ? [...ordenadas.slice(desplazamiento), ...ordenadas.slice(0, desplazamiento)]
      : ordenadas
  ).slice(0, 20);

  const frasesLimpias = propuesta.frases
    .map((f) => f.trim())
    .filter((f) => f.length > 0)
    .slice(0, 2);

  const piezasBase: Pieza[] = [
    {
      id: `asistente-titulo-${Date.now().toString(36)}`,
      tipo: 'texto',
      contenido: propuesta.titulo.trim() || `MI AÑO ${obtenerAnioObjetivo()}`,
      variante: 'titulo',
      area: propuesta.area,
      x: 0,
      y: 0,
      ancho: 520,
      alto: 110,
      rotacion: 0,
      bloqueada: false,
    },
    ...fotosRotadas.map((foto, indice) => ({
      id: `asistente-img-${indice + 1}-${foto.imagenId.slice(0, 12)}`,
      tipo: 'imagen' as const,
      imagenId: foto.imagenId,
      textoAlternativo: foto.textoAlternativo || `Foto ${indice + 1}`,
      ajuste: 'cubrir' as const,
      area: propuesta.area,
      x: 0,
      y: 0,
      ancho: Math.max(220, Math.min(480, Math.round(foto.ancho / 2))),
      alto: Math.max(220, Math.min(540, Math.round(foto.alto / 2))),
      rotacion: 0,
      bloqueada: false,
    })),
    ...frasesLimpias.map((frase, indice) => ({
      id: `asistente-frase-${indice + 1}-${Date.now().toString(36)}`,
      tipo: 'texto' as const,
      contenido: frase,
      variante: (indice === 0 ? 'cita' : 'etiqueta') as 'cita' | 'etiqueta',
      area: propuesta.area,
      x: 0,
      y: 0,
      ancho: indice === 0 ? 420 : 380,
      alto: indice === 0 ? 140 : 100,
      rotacion: 0,
      bloqueada: false,
    })),
  ];

  return componerAutomaticamente(piezasBase, formato, plantilla, {
    mantenerZonaReloj,
  });
}
