import type { AreaVida, Paleta, Plantilla } from './tipos';

/**
 * Catálogo inicial de paletas, plantillas y frases sugeridas por área.
 *
 * Regla 9 (calidad visual): solo las 3 plantillas/paletas validadas en DESIGN.md
 * tienen `estado: 'aprobada'`. Las 5 restantes quedan marcadas como `borrador`
 * hasta que Carol apruebe sus maquetas visuales antes de exponerlas en la UI.
 */

export interface DefinicionAreaVida {
  readonly id: AreaVida;
  readonly nombre: string;
}

export const AREAS_VIDA: readonly DefinicionAreaVida[] = [
  { id: 'salud', nombre: 'Salud' },
  { id: 'dinero', nombre: 'Dinero' },
  { id: 'viajes', nombre: 'Viajes' },
  { id: 'carrera', nombre: 'Carrera' },
  { id: 'hogar', nombre: 'Hogar' },
  { id: 'relaciones', nombre: 'Relaciones' },
  { id: 'aprendizaje', nombre: 'Aprendizaje' },
  { id: 'ocio', nombre: 'Ocio' },
] as const;

/**
 * Frases escritas a mano en español de España, centradas en hábitos y objetivos
 * concretos. Nunca incluyen promesas de resultados ni lenguaje de atracción.
 */
export const FRASES_POR_AREA: Readonly<Record<AreaVida, readonly string[]>> = {
  salud: [
    'Mover el cuerpo tres mañanas por semana',
    'Dejar las pantallas media hora antes de dormir',
    'Cocinar en casa con calma entre semana',
  ],
  dinero: [
    'Ahorrar una parte fija al principio de mes',
    'Revisar mis gastos una vez a la semana',
    'Construir un colchón de tranquilidad',
  ],
  viajes: [
    'Conocer la costa en otoño sin prisas',
    'Escapada de fin de semana a la montaña',
    'Viajar ligero y guardar tardes para pasear',
  ],
  carrera: [
    'Terminar y publicar mi proyecto personal',
    'Elegir menos tareas y acabarlas bien',
    'Aprender a decir que no a lo que no suma',
  ],
  hogar: [
    'Un salón con luz natural y orden',
    'Menos cosas, mejor elegidas',
    'Cuidar un rincón cómodo para leer',
  ],
  relaciones: [
    'Llamar a mi gente sin esperar a una ocasión',
    'Una cena sin móviles cada semana',
    'Escuchar con atención cuando estoy con alguien',
  ],
  aprendizaje: [
    'Leer doce libros a lo largo del año',
    'Dedicar treinta minutos al día a practicar',
    'Tomar notas a mano de lo que aprendo',
  ],
  ocio: [
    'Guardar un domingo al mes sin planes',
    'Volver a crear algo solo por disfrutar',
    'Salir a caminar con cámara o cuaderno',
  ],
};

export const PALETAS_INICIALES: readonly Paleta[] = [
  {
    id: 'papel-calido',
    nombre: 'Papel cálido',
    estado: 'aprobada',
    fondo: '#F5F0E8',
    superficie: '#FFFDF9',
    borde: '#DDD4C6',
    tinta: '#1F1C18',
    tintaSuave: '#6B6258',
    acento: '#B85D3B',
    esOscura: false,
  },
  {
    id: 'lino-salvia',
    nombre: 'Lino y salvia',
    estado: 'aprobada',
    fondo: '#EAE3D7',
    superficie: '#FFFDF9',
    borde: '#D8CFC0',
    tinta: '#26211C',
    tintaSuave: '#635A50',
    acento: '#5E715C',
    esOscura: false,
  },
  {
    id: 'nocturno-obsidiana',
    nombre: 'Nocturno obsidiana',
    estado: 'aprobada',
    fondo: '#131211',
    superficie: '#1E1C1A',
    borde: '#2F2B27',
    tinta: '#F4EFE6',
    tintaSuave: '#A89F92',
    acento: '#C8A96A',
    esOscura: true,
  },
  {
    id: 'bruma-costera',
    nombre: 'Bruma costera',
    estado: 'borrador',
    fondo: '#EEF1F2',
    superficie: '#FFFFFF',
    borde: '#D4DCE0',
    tinta: '#1C2429',
    tintaSuave: '#536069',
    acento: '#3B6E8C',
    esOscura: false,
  },
  {
    id: 'arcilla-tostada',
    nombre: 'Arcilla tostada',
    estado: 'borrador',
    fondo: '#F2E8DF',
    superficie: '#FBF7F2',
    borde: '#DFCFC0',
    tinta: '#2B1F19',
    tintaSuave: '#6A554A',
    acento: '#9E472D',
    esOscura: false,
  },
  {
    id: 'bosque-profundo',
    nombre: 'Bosque profundo',
    estado: 'borrador',
    fondo: '#141B17',
    superficie: '#1E2822',
    borde: '#314037',
    tinta: '#EDF2EE',
    tintaSuave: '#9FB0A5',
    acento: '#95B48F',
    esOscura: true,
  },
  {
    id: 'tinta-marfil',
    nombre: 'Tinta y marfil',
    estado: 'borrador',
    fondo: '#F7F6F2',
    superficie: '#FFFFFF',
    borde: '#DEDCD5',
    tinta: '#161615',
    tintaSuave: '#5E5D58',
    acento: '#161615',
    esOscura: false,
  },
  {
    id: 'ciruela-noche',
    nombre: 'Ciruela noche',
    estado: 'borrador',
    fondo: '#1A1419',
    superficie: '#261D24',
    borde: '#3D2F3A',
    tinta: '#F5EEF3',
    tintaSuave: '#B8A6B4',
    acento: '#C98FA7',
    esOscura: true,
  },
] as const;

export const PLANTILLAS_INICIALES: readonly Plantilla[] = [
  {
    id: 'editorial-papel',
    nombre: 'Editorial Papel',
    descripcion: 'Revista independiente cálida con rejilla asimétrica y pies numerados.',
    estado: 'aprobada',
    paletaId: 'papel-calido',
    modo: 'editorial',
    marco: 'editorial',
    radioEsquina: 2,
    separacionRelativa: 0.025,
    rotacionMaximaGrados: 0,
    armonizacion: { sepia: 0.14, saturacion: 0.88, contraste: 1.03, brillo: 0.99, grano: 0.14 },
    plan: 'gratis',
  },
  {
    id: 'polaroid-diario',
    nombre: 'Polaroid & Diario',
    descripcion: 'Collage táctil sobre lino con marcos fotográficos y rotaciones medidas.',
    estado: 'aprobada',
    paletaId: 'lino-salvia',
    modo: 'polaroid',
    marco: 'polaroid',
    radioEsquina: 2,
    separacionRelativa: 0.03,
    rotacionMaximaGrados: 2.5,
    armonizacion: { sepia: 0.16, saturacion: 0.84, contraste: 0.93, brillo: 1.03, grano: 0.18 },
    plan: 'gratis',
  },
  {
    id: 'nocturno-oled',
    nombre: 'Nocturno OLED',
    descripcion: 'Fondo obsidiana pensado para que el reloj blanco destaque sin ruido.',
    estado: 'aprobada',
    paletaId: 'nocturno-obsidiana',
    modo: 'rejilla',
    marco: 'redondeado',
    radioEsquina: 8,
    separacionRelativa: 0.02,
    rotacionMaximaGrados: 0,
    armonizacion: { sepia: 0.04, saturacion: 0.78, contraste: 1.07, brillo: 0.88, grano: 0.12 },
    plan: 'gratis',
  },
  {
    id: 'costa-serena',
    nombre: 'Costa Serena',
    descripcion: 'Rejilla luminosa y aireada en tonos piedra y azul grisáceo.',
    estado: 'borrador',
    paletaId: 'bruma-costera',
    modo: 'rejilla',
    marco: 'redondeado',
    radioEsquina: 6,
    separacionRelativa: 0.024,
    rotacionMaximaGrados: 0,
    armonizacion: { sepia: 0.05, saturacion: 0.9, contraste: 1.01, brillo: 1.02, grano: 0.08 },
    plan: 'gratis',
  },
  {
    id: 'cuaderno-arcilla',
    nombre: 'Cuaderno Arcilla',
    descripcion: 'Composición editorial cálida con acento terracota para metas del año.',
    estado: 'borrador',
    paletaId: 'arcilla-tostada',
    modo: 'editorial',
    marco: 'editorial',
    radioEsquina: 4,
    separacionRelativa: 0.026,
    rotacionMaximaGrados: 0,
    armonizacion: { sepia: 0.18, saturacion: 0.86, contraste: 1.02, brillo: 0.99, grano: 0.12 },
    plan: 'gratis',
  },
  {
    id: 'bosque-calma',
    nombre: 'Bosque Calma',
    descripcion: 'Modo oscuro verde musgo con estética serena y natural.',
    estado: 'borrador',
    paletaId: 'bosque-profundo',
    modo: 'rejilla',
    marco: 'redondeado',
    radioEsquina: 8,
    separacionRelativa: 0.022,
    rotacionMaximaGrados: 0,
    armonizacion: { sepia: 0.06, saturacion: 0.82, contraste: 1.05, brillo: 0.9, grano: 0.1 },
    plan: 'gratis',
  },
  {
    id: 'monocromo-galeria',
    nombre: 'Galería Monocromo',
    descripcion: 'Alto contraste en marfil y tinta negra estilo catálogo de exposición.',
    estado: 'borrador',
    paletaId: 'tinta-marfil',
    modo: 'editorial',
    marco: 'ninguno',
    radioEsquina: 0,
    separacionRelativa: 0.028,
    rotacionMaximaGrados: 0,
    armonizacion: { sepia: 0.02, saturacion: 0.25, contraste: 1.08, brillo: 1.0, grano: 0.15 },
    plan: 'pro',
  },
  {
    id: 'diario-nocturno',
    nombre: 'Diario Nocturno',
    descripcion: 'Marcos fotográficos suaves sobre fondo ciruela oscuro.',
    estado: 'borrador',
    paletaId: 'ciruela-noche',
    modo: 'polaroid',
    marco: 'polaroid',
    radioEsquina: 4,
    separacionRelativa: 0.032,
    rotacionMaximaGrados: 2.2,
    armonizacion: { sepia: 0.08, saturacion: 0.82, contraste: 1.02, brillo: 0.92, grano: 0.14 },
    plan: 'pro',
  },
] as const;

/** Plantillas listas para mostrar en la UI (validadas visualmente en DESIGN.md). */
export const PLANTILLAS_APROBADAS: readonly Plantilla[] = PLANTILLAS_INICIALES.filter(
  (p) => p.estado === 'aprobada',
);

const PALETAS_POR_ID = new Map<string, Paleta>(PALETAS_INICIALES.map((p) => [p.id, p]));
const PLANTILLAS_POR_ID = new Map<string, Plantilla>(PLANTILLAS_INICIALES.map((p) => [p.id, p]));

export function obtenerPaletaPorId(id: string): Paleta | undefined {
  return PALETAS_POR_ID.get(id);
}

export function obtenerPlantillaPorId(id: string): Plantilla | undefined {
  return PLANTILLAS_POR_ID.get(id);
}
