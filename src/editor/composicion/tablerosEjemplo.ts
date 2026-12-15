import { obtenerAnioObjetivo } from '../exportacion/constantes';
import { obtenerFormatoPorId } from '../exportacion/formatos';
import { componerAutomaticamente } from './autoComposicion';
import { FRASES_POR_AREA, obtenerPlantillaPorId, PLANTILLAS_APROBADAS } from './plantillas';
import type { AreaVida, FormatoExportacion, Pieza } from './tipos';

/**
 * Pack local de 15 imágenes sintéticas ligeras (public/muestra/*.jpg, licenciadas en docs/licencias.md)
 * organizadas por temática para precargar el editor con tableros visualmente coherentes y 100 % locales.
 */
export const URLS_IMAGENES_MUESTRA: Readonly<Record<string, string>> = {
  'muestra-viaje': '/muestra/viaje.jpg',
  'muestra-viajes-mapa': '/muestra/viajes-mapa.jpg',
  'muestra-viajes-montana': '/muestra/viajes-montana.jpg',
  'muestra-dinero-ahorro': '/muestra/dinero-ahorro.jpg',
  'muestra-salud': '/muestra/salud.jpg',
  'muestra-salud-cocina': '/muestra/salud-cocina.jpg',
  'muestra-salud-movimiento': '/muestra/salud-movimiento.jpg',
  'muestra-pareja-cena': '/muestra/pareja-cena.jpg',
  'muestra-pareja-paseo': '/muestra/pareja-paseo.jpg',
  'muestra-hogar': '/muestra/hogar.jpg',
  'muestra-hogar-materiales': '/muestra/hogar-materiales.jpg',
  'muestra-lectura': '/muestra/lectura.jpg',
  'muestra-estudios-apuntes': '/muestra/estudios-apuntes.jpg',
  'muestra-enfoque': '/muestra/enfoque.jpg',
  'muestra-carrera-proyecto': '/muestra/carrera-proyecto.jpg',
} as const;

const ALT_POR_MUESTRA: Readonly<Record<string, string>> = {
  'muestra-viaje': 'Costa mediterránea al atardecer (foto de ejemplo)',
  'muestra-viajes-mapa': 'Mapa, cámara analógica y cuaderno de viaje (foto de ejemplo)',
  'muestra-viajes-montana': 'Valle de montaña al amanecer (foto de ejemplo)',
  'muestra-dinero-ahorro': 'Cuaderno de presupuesto y café en mesa de madera (foto de ejemplo)',
  'muestra-salud': 'Sendero de bosque al amanecer (foto de ejemplo)',
  'muestra-salud-cocina': 'Desayuno mediterráneo casero con fruta fresca (foto de ejemplo)',
  'muestra-salud-movimiento': 'Esterilla y zapatillas junto a ventana luminosa (foto de ejemplo)',
  'muestra-pareja-cena': 'Mesa cálida para dos con velas al atardecer (foto de ejemplo)',
  'muestra-pareja-paseo': 'Dos tazas de café en mesa soleada (foto de ejemplo)',
  'muestra-hogar': 'Rincón luminoso de hogar (foto de ejemplo)',
  'muestra-hogar-materiales': 'Muestras de madera, lino y cerámica para hogar (foto de ejemplo)',
  'muestra-lectura': 'Libros y flores secas (foto de ejemplo)',
  'muestra-estudios-apuntes': 'Cuaderno de estudio abierto junto a ventana (foto de ejemplo)',
  'muestra-enfoque': 'Escritorio luminoso y ordenado (foto de ejemplo)',
  'muestra-carrera-proyecto': 'Mesa de proyecto personal con libreta y café (foto de ejemplo)',
};

const ORDEN_FOTOS_POR_AREA: Readonly<Record<AreaVida, readonly string[]>> = {
  viajes: [
    'muestra-viajes-mapa',
    'muestra-viajes-montana',
    'muestra-viaje',
    'muestra-pareja-paseo',
  ],
  dinero: [
    'muestra-dinero-ahorro',
    'muestra-carrera-proyecto',
    'muestra-hogar-materiales',
    'muestra-viajes-mapa',
  ],
  salud: ['muestra-salud-cocina', 'muestra-salud-movimiento', 'muestra-salud', 'muestra-hogar'],
  relaciones: ['muestra-pareja-cena', 'muestra-pareja-paseo', 'muestra-viaje', 'muestra-hogar'],
  hogar: [
    'muestra-hogar-materiales',
    'muestra-hogar',
    'muestra-salud-cocina',
    'muestra-pareja-cena',
  ],
  aprendizaje: [
    'muestra-estudios-apuntes',
    'muestra-lectura',
    'muestra-carrera-proyecto',
    'muestra-enfoque',
  ],
  carrera: [
    'muestra-carrera-proyecto',
    'muestra-enfoque',
    'muestra-dinero-ahorro',
    'muestra-estudios-apuntes',
  ],
  ocio: ['muestra-lectura', 'muestra-pareja-paseo', 'muestra-viaje', 'muestra-salud'],
};

const TITULAR_POR_AREA: Readonly<Record<AreaVida, string>> = {
  viajes: 'VIAJES',
  dinero: 'AHORRO Y CALMA',
  salud: 'HÁBITOS',
  relaciones: 'TIEMPO JUNTOS',
  hogar: 'NUEVO HOGAR',
  aprendizaje: 'ESTUDIOS',
  carrera: 'CARRERA',
  ocio: 'A MI RITMO',
};

export function esImagenMuestra(imagenId: string): boolean {
  return Object.prototype.hasOwnProperty.call(URLS_IMAGENES_MUESTRA, imagenId);
}

export interface OpcionesTableroEjemplo {
  readonly area: AreaVida;
  readonly plantillaId: string;
  readonly formatoId: FormatoExportacion['id'];
}

/**
 * Construye un tablero de ejemplo completo y editorial:
 * 4 fotos específicas del área + 1 titular + 2 frases/hábitos editables (7 piezas en total),
 * compuesto automáticamente para el formato y plantilla elegidos.
 */
export function crearPiezasEjemplo(opciones: OpcionesTableroEjemplo): Pieza[] {
  const formato = obtenerFormatoPorId(opciones.formatoId) ?? obtenerFormatoPorId('movil-iphone')!;
  const plantilla = obtenerPlantillaPorId(opciones.plantillaId) ?? PLANTILLAS_APROBADAS[0]!;
  const fotos = ORDEN_FOTOS_POR_AREA[opciones.area] ?? ORDEN_FOTOS_POR_AREA.viajes;
  const frases = FRASES_POR_AREA[opciones.area];
  const frasePrincipal = frases[0] ?? 'Elegir menos tareas y acabarlas bien';
  const fraseSecundaria = frases[1] ?? 'Guardar tiempo real para lo que importa';
  const anio = obtenerAnioObjetivo();
  const titular = `${TITULAR_POR_AREA[opciones.area] ?? 'MI VISIÓN'} ${anio}`;

  const piezasBase: Pieza[] = [
    {
      id: 'ejemplo-texto-titulo',
      tipo: 'texto',
      contenido: titular,
      variante: 'titulo',
      area: opciones.area,
      x: 0,
      y: 0,
      ancho: 520,
      alto: 110,
      rotacion: 0,
      bloqueada: false,
    },
    ...fotos.map((imagenId, indice) => ({
      id: `ejemplo-img-${indice + 1}`,
      tipo: 'imagen' as const,
      imagenId,
      textoAlternativo: ALT_POR_MUESTRA[imagenId] ?? 'Foto de ejemplo',
      ajuste: 'cubrir' as const,
      x: 0,
      y: 0,
      ancho: 300,
      alto: 360,
      rotacion: 0,
      bloqueada: false,
    })),
    {
      id: 'ejemplo-texto-cita',
      tipo: 'texto',
      contenido: frasePrincipal,
      variante: 'cita',
      area: opciones.area,
      x: 0,
      y: 0,
      ancho: 420,
      alto: 140,
      rotacion: 0,
      bloqueada: false,
    },
    {
      id: 'ejemplo-texto-etiqueta',
      tipo: 'texto',
      contenido: fraseSecundaria,
      variante: 'etiqueta',
      area: opciones.area,
      x: 0,
      y: 0,
      ancho: 380,
      alto: 100,
      rotacion: 0,
      bloqueada: false,
    },
  ];

  return componerAutomaticamente(piezasBase, formato, plantilla, {
    mantenerZonaReloj: formato.esPantallaBloqueo,
  });
}
