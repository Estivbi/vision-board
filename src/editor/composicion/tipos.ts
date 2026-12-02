/**
 * Contratos de datos del tablero, plantillas y formatos de exportación.
 *
 * El estado es 100 % serializable a JSON y no depende ni del DOM ni de ninguna
 * librería de canvas (ADR-002). Esto permite probar toda la lógica con Vitest,
 * persistir en localStorage con migraciones de esquema y cambiar de motor
 * gráfico sin tocar el dominio.
 */

export const VERSION_ESQUEMA_ACTUAL = 1 as const;

export type PlanDisponibilidad = 'gratis' | 'pro';

export type Orientacion = 'vertical' | 'horizontal';

export type AreaVida =
  'salud' | 'dinero' | 'viajes' | 'carrera' | 'hogar' | 'relaciones' | 'aprendizaje' | 'ocio';

export type ModoComposicion = 'rejilla' | 'editorial' | 'polaroid';

export type EstiloMarco = 'ninguno' | 'editorial' | 'polaroid' | 'redondeado';

export interface Rectangulo {
  readonly x: number;
  readonly y: number;
  readonly ancho: number;
  readonly alto: number;
}

export interface FormatoExportacion {
  readonly id:
    | 'movil-iphone'
    | 'movil-android'
    | 'movil-generico'
    | 'redes-vertical'
    | 'escritorio'
    | 'tablet'
    | 'escritorio-qhd'
    | 'poster-a3';
  readonly nombre: string;
  readonly ancho: number;
  readonly alto: number;
  readonly orientacion: Orientacion;
  readonly plan: PlanDisponibilidad;
  /** Solo los formatos pensados para pantalla de bloqueo reservan franja de reloj por defecto. */
  readonly esPantallaBloqueo: boolean;
  readonly salida: 'imagen' | 'pdf';
}

export interface OpcionesZonaSegura {
  /** Por defecto se toma de `formato.esPantallaBloqueo`. */
  readonly mantenerZonaReloj?: boolean;
}

export interface ResultadoZonaSegura {
  readonly areaUtil: Rectangulo;
  readonly zonaReloj: Rectangulo | null;
  readonly zonaInferior: Rectangulo;
}

export interface EspecificacionMarcaAgua {
  readonly texto: string;
  readonly x: number;
  readonly y: number;
  readonly tamanoFuente: number;
  readonly opacidad: number;
  readonly alineacion: 'center';
  readonly lineaBase: 'middle';
  /** Tono de tinta recomendado según el fondo del tablero (contraste sobre claro u oscuro). */
  readonly tono: 'oscuro' | 'claro';
}

export interface RecetaArmonizacion {
  readonly sepia: number;
  readonly saturacion: number;
  readonly contraste: number;
  readonly brillo: number;
  readonly grano: number;
}

export type EstadoCatalogo = 'aprobada' | 'borrador';

export interface Paleta {
  readonly id: string;
  readonly nombre: string;
  readonly estado: EstadoCatalogo;
  readonly fondo: string;
  readonly superficie: string;
  readonly borde: string;
  readonly tinta: string;
  readonly tintaSuave: string;
  readonly acento: string;
  readonly esOscura: boolean;
}

export interface Plantilla {
  readonly id: string;
  readonly nombre: string;
  readonly descripcion: string;
  readonly estado: EstadoCatalogo;
  readonly paletaId: string;
  readonly modo: ModoComposicion;
  readonly marco: EstiloMarco;
  readonly radioEsquina: number;
  readonly separacionRelativa: number;
  readonly rotacionMaximaGrados: number;
  readonly armonizacion: RecetaArmonizacion;
  readonly plan: PlanDisponibilidad;
}

export type FondoTablero =
  | { readonly tipo: 'color'; readonly color: string }
  | {
      readonly tipo: 'degradado';
      readonly desde: string;
      readonly hasta: string;
      readonly angulo: number;
    }
  | { readonly tipo: 'imagen'; readonly imagenId: string };

interface PiezaBase {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly ancho: number;
  readonly alto: number;
  /** Rotación en grados alrededor del centro geométrico de la pieza. */
  readonly rotacion: number;
  readonly bloqueada: boolean;
  readonly area?: AreaVida;
}

export interface PiezaImagen extends PiezaBase {
  readonly tipo: 'imagen';
  readonly imagenId: string;
  readonly textoAlternativo: string;
  /** Encuadre al renderizar dentro de la caja: 'cubrir' evita deformar la foto. */
  readonly ajuste?: 'cubrir' | 'contener';
  readonly pie?: string;
}

export interface PiezaTexto extends PiezaBase {
  readonly tipo: 'texto';
  readonly contenido: string;
  readonly variante: 'titulo' | 'cita' | 'etiqueta';
  readonly color?: string;
}

export interface PiezaForma extends PiezaBase {
  readonly tipo: 'forma';
  readonly forma: 'rectangulo' | 'circulo' | 'linea';
  readonly relleno: string;
}

export type Pieza = PiezaImagen | PiezaTexto | PiezaForma;

export interface Tablero {
  readonly versionEsquema: typeof VERSION_ESQUEMA_ACTUAL;
  readonly id: string;
  readonly titulo: string;
  readonly formatoId: FormatoExportacion['id'];
  readonly plantillaId: string;
  readonly paletaId: string;
  readonly fondo: FondoTablero;
  readonly mantenerZonaReloj: boolean;
  readonly armonizarColor: boolean;
  readonly piezas: readonly Pieza[];
  readonly actualizadoEn: string;
}
