import { componerAutomaticamente } from '../composicion/autoComposicion';
import {
  AREAS_VIDA,
  obtenerPaletaPorId,
  obtenerPlantillaPorId,
  PLANTILLAS_APROBADAS,
} from '../composicion/plantillas';
import { crearPiezasEjemplo } from '../composicion/tablerosEjemplo';
import { obtenerMapeoTemaEditor } from '../composicion/temasMapa';
import {
  VERSION_ESQUEMA_ACTUAL,
  type AreaVida,
  type FondoTablero,
  type FormatoExportacion,
  type Pieza,
  type Tablero,
} from '../composicion/tipos';
import { obtenerFormatoPorId } from '../exportacion/formatos';
import { obtenerAnioObjetivo } from '../exportacion/constantes';

export const MAX_HISTORIAL = 50;
export const PASO_TECLADO_NORMAL = 8;
export const PASO_TECLADO_RAPIDO = 32;
const DESPLAZAMIENTO_DUPLICADO = 24;
const MIN_ANCHO_PIEZA = 48;
const MIN_ALTO_PIEZA = 24;

export interface EstadoEditor {
  readonly pasado: readonly Tablero[];
  readonly presente: Tablero;
  readonly futuro: readonly Tablero[];
  readonly seleccionId: string | null;
}

export type DireccionTeclado = 'arriba' | 'abajo' | 'izquierda' | 'derecha';

export type CambiosPieza = Partial<
  Pick<Pieza, 'x' | 'y' | 'ancho' | 'alto' | 'rotacion'> & {
    contenido?: string;
    color?: string;
    relleno?: string;
    pie?: string;
    imagenId?: string;
    textoAlternativo?: string;
  }
>;

export type AccionEditor =
  | { readonly tipo: 'ANADIR_PIEZA'; readonly pieza: Pieza }
  | { readonly tipo: 'SELECCIONAR_PIEZA'; readonly id: string | null }
  | {
      readonly tipo: 'ACTUALIZAR_PIEZA';
      readonly id: string;
      readonly cambios: CambiosPieza;
      /**
       * Si es `false`, actualiza `presente` en vivo sin añadir entrada a `pasado`
       * (útil durante gestos continuos como pellizco o escritura en input).
       * Al terminar el gesto se confirma con `CONFIRMAR_HISTORIAL`.
       */
      readonly registrarHistorial?: boolean;
    }
  | {
      /** Registra una única entrada de historial a partir de la instantánea previa al gesto. */
      readonly tipo: 'CONFIRMAR_HISTORIAL';
      readonly estadoPrevio: Tablero;
    }
  | {
      readonly tipo: 'MOVER_POR_TECLADO';
      readonly direccion: DireccionTeclado;
      readonly rapido: boolean;
    }
  | { readonly tipo: 'ROTAR_POR_TECLADO'; readonly deltaGrados: number }
  | { readonly tipo: 'ESCALAR_POR_TECLADO'; readonly factor: number }
  | { readonly tipo: 'DUPLICAR_PIEZA'; readonly id: string; readonly nuevoId: string }
  | { readonly tipo: 'ELIMINAR_PIEZA'; readonly id: string }
  | { readonly tipo: 'ALTERNAR_BLOQUEO'; readonly id: string }
  | { readonly tipo: 'TRAER_AL_FRENTE'; readonly id: string }
  | { readonly tipo: 'ENVIAR_ATRAS'; readonly id: string }
  | { readonly tipo: 'CAMBIAR_PLANTILLA'; readonly plantillaId: string }
  | { readonly tipo: 'CAMBIAR_PALETA'; readonly paletaId: string }
  | { readonly tipo: 'CAMBIAR_FONDO'; readonly fondo: FondoTablero }
  | { readonly tipo: 'CAMBIAR_FORMATO'; readonly formatoId: FormatoExportacion['id'] }
  | { readonly tipo: 'ALTERNAR_ZONA_RELOJ' }
  | { readonly tipo: 'ALTERNAR_ARMONIZACION' }
  | { readonly tipo: 'RECOMPONER' }
  | { readonly tipo: 'CARGAR_TABLERO'; readonly tablero: Tablero }
  | {
      /** Sustituye el tablero conservando el anterior en `pasado` para permitir Deshacer. */
      readonly tipo: 'REEMPLAZAR_TABLERO';
      readonly tablero: Tablero;
    }
  | { readonly tipo: 'REINICIAR_TABLERO' }
  | { readonly tipo: 'DESHACER' }
  | { readonly tipo: 'REHACER' };

export interface OpcionesEstadoInicial {
  readonly formatoId?: FormatoExportacion['id'];
  readonly plantillaId?: string;
  readonly piezas?: readonly Pieza[];
}

export function crearEstadoInicial(opciones: OpcionesEstadoInicial = {}): EstadoEditor {
  const plantilla =
    (opciones.plantillaId ? obtenerPlantillaPorId(opciones.plantillaId) : undefined) ??
    PLANTILLAS_APROBADAS[0]!;
  const paleta = obtenerPaletaPorId(plantilla.paletaId)!;
  const formato =
    (opciones.formatoId ? obtenerFormatoPorId(opciones.formatoId) : undefined) ??
    obtenerFormatoPorId('movil-iphone')!;

  const presente: Tablero = {
    versionEsquema: VERSION_ESQUEMA_ACTUAL,
    id: 'tablero-local',
    titulo: `Mi vision board ${obtenerAnioObjetivo()}`,
    formatoId: formato.id,
    plantillaId: plantilla.id,
    paletaId: paleta.id,
    fondo: { tipo: 'color', color: paleta.fondo },
    mantenerZonaReloj: formato.esPantallaBloqueo,
    armonizarColor: true,
    piezas: opciones.piezas ?? [],
    actualizadoEn: new Date().toISOString(),
  };

  return {
    pasado: [],
    presente,
    futuro: [],
    seleccionId: null,
  };
}

export interface ParametrosUrlEditor {
  readonly plantillaId: string | undefined;
  readonly area: AreaVida | undefined;
  readonly temaSlug: string | undefined;
}

/**
 * Parsea y valida `?tema=`, `?plantilla=` y `?area=` contra las listas cerradas del producto
 * (solo temáticas existentes, plantillas aprobadas y áreas válidas), ignorando valores arbitrarios.
 */
export function parsearParametrosUrlEditor(search: string): ParametrosUrlEditor {
  const params = new URLSearchParams(search);
  const temaParam = params.get('tema');
  const tematica = temaParam ? obtenerMapeoTemaEditor(temaParam) : undefined;
  const plantillaParam = params.get('plantilla');
  const areaParam = params.get('area');

  const plantillaExplicita = PLANTILLAS_APROBADAS.find((p) => p.id === plantillaParam)?.id;
  const areaExplicita = AREAS_VIDA.find((a) => a.id === areaParam)?.id;

  return {
    plantillaId: plantillaExplicita ?? tematica?.plantillaId,
    area: areaExplicita ?? tematica?.area,
    temaSlug: tematica?.slug,
  };
}

/**
 * Resuelve el estado inicial del editor combinando el tablero guardado en localStorage
 * con los parámetros de URL (`?tema=`, `?plantilla=`, `?area=`).
 *
 * Invariantes:
 * 1. Si el usuario ya tiene piezas guardadas, NUNCA se pisa su tablero automáticamente;
 *    se devuelve `conservoGuardadoConPiezas: true` si llega otra plantilla/tema para que
 *    la UI pregunte explícitamente «¿seguir con tu tablero o empezar de nuevo?».
 * 2. Si no hay tablero guardado (o está vacío), precarga un tablero de ejemplo editable
 *    y completo (4 fotos locales + cita del área) para evitar el lienzo vacío inicial.
 */
export function resolverEstadoInicialConUrl(
  guardado: Tablero | null,
  params: string | ParametrosUrlEditor | undefined,
): { estado: EstadoEditor; conservoGuardadoConPiezas: boolean } {
  const normalizado: ParametrosUrlEditor =
    typeof params === 'string'
      ? { plantillaId: params, area: undefined, temaSlug: undefined }
      : (params ?? { plantillaId: undefined, area: undefined, temaSlug: undefined });

  const plantillaAprobada = normalizado.plantillaId
    ? PLANTILLAS_APROBADAS.find((p) => p.id === normalizado.plantillaId)?.id
    : undefined;

  if (guardado && guardado.piezas.length > 0) {
    const pideCambio =
      Boolean(normalizado.temaSlug) ||
      (Boolean(plantillaAprobada) && plantillaAprobada !== guardado.plantillaId);
    return {
      estado: {
        pasado: [],
        presente: guardado,
        futuro: [],
        seleccionId: null,
      },
      conservoGuardadoConPiezas: pideCambio,
    };
  }

  const plantillaDestino =
    plantillaAprobada ?? guardado?.plantillaId ?? PLANTILLAS_APROBADAS[0]!.id;
  const formatoDestino = guardado?.formatoId ?? 'movil-iphone';
  const areaDestino = normalizado.area ?? 'viajes';
  const piezasEjemplo = crearPiezasEjemplo({
    area: areaDestino,
    plantillaId: plantillaDestino,
    formatoId: formatoDestino,
  });

  return {
    estado: crearEstadoInicial({
      plantillaId: plantillaDestino,
      formatoId: formatoDestino,
      piezas: piezasEjemplo,
    }),
    conservoGuardadoConPiezas: false,
  };
}

function empujarAHistorial(pasado: readonly Tablero[], instantanea: Tablero): readonly Tablero[] {
  return pasado.length >= MAX_HISTORIAL
    ? [...pasado.slice(pasado.length - MAX_HISTORIAL + 1), instantanea]
    : [...pasado, instantanea];
}

function registrarCambio(
  estado: EstadoEditor,
  nuevoPresente: Tablero,
  seleccionId: string | null = estado.seleccionId,
): EstadoEditor {
  return {
    pasado: empujarAHistorial(estado.pasado, estado.presente),
    presente: {
      ...nuevoPresente,
      actualizadoEn: new Date().toISOString(),
    },
    futuro: [],
    seleccionId,
  };
}

function piezasIguales(a: Pieza, b: Pieza): boolean {
  if (
    a.id !== b.id ||
    a.tipo !== b.tipo ||
    a.x !== b.x ||
    a.y !== b.y ||
    a.ancho !== b.ancho ||
    a.alto !== b.alto ||
    a.rotacion !== b.rotacion ||
    a.bloqueada !== b.bloqueada
  ) {
    return false;
  }
  if (a.tipo === 'texto' && b.tipo === 'texto') {
    return a.contenido === b.contenido && a.color === b.color && a.variante === b.variante;
  }
  if (a.tipo === 'forma' && b.tipo === 'forma') {
    return a.relleno === b.relleno && a.forma === b.forma;
  }
  if (a.tipo === 'imagen' && b.tipo === 'imagen') {
    return a.imagenId === b.imagenId && a.pie === b.pie;
  }
  return false;
}

function aplicarCambiosAPieza(pieza: Pieza, cambios: CambiosPieza): Pieza {
  const baseActualizada = {
    x: cambios.x ?? pieza.x,
    y: cambios.y ?? pieza.y,
    ancho: cambios.ancho !== undefined ? Math.max(MIN_ANCHO_PIEZA, cambios.ancho) : pieza.ancho,
    alto: cambios.alto !== undefined ? Math.max(MIN_ALTO_PIEZA, cambios.alto) : pieza.alto,
    rotacion: cambios.rotacion ?? pieza.rotacion,
  };

  if (pieza.tipo === 'texto') {
    const actualizada: Pieza = {
      ...pieza,
      ...baseActualizada,
      contenido: cambios.contenido ?? pieza.contenido,
    };
    if (cambios.color !== undefined) {
      return { ...actualizada, color: cambios.color };
    }
    return actualizada;
  }

  if (pieza.tipo === 'forma') {
    return {
      ...pieza,
      ...baseActualizada,
      relleno: cambios.relleno ?? pieza.relleno,
    };
  }

  const imagenActualizada: Pieza = {
    ...pieza,
    ...baseActualizada,
    ...(cambios.imagenId !== undefined ? { imagenId: cambios.imagenId } : {}),
    ...(cambios.textoAlternativo !== undefined
      ? { textoAlternativo: cambios.textoAlternativo }
      : {}),
  };
  if (cambios.pie !== undefined) {
    return { ...imagenActualizada, pie: cambios.pie };
  }
  return imagenActualizada;
}

/**
 * Reducer puro del editor: toda mutación del tablero pasa por aquí para
 * garantizar deshacer/rehacer determinista y sincronización 1:1 entre el
 * lienzo Konva y los controles accesibles del DOM.
 */
export function reducerEditor(estado: EstadoEditor, accion: AccionEditor): EstadoEditor {
  switch (accion.tipo) {
    case 'SELECCIONAR_PIEZA':
      return { ...estado, seleccionId: accion.id };

    case 'ANADIR_PIEZA':
      return registrarCambio(
        estado,
        {
          ...estado.presente,
          piezas: [...estado.presente.piezas, accion.pieza],
        },
        accion.pieza.id,
      );

    case 'ACTUALIZAR_PIEZA': {
      const objetivo = estado.presente.piezas.find((p) => p.id === accion.id);
      if (!objetivo || objetivo.bloqueada) return estado;

      const actualizada = aplicarCambiosAPieza(objetivo, accion.cambios);
      if (piezasIguales(objetivo, actualizada)) return estado;

      const piezas = estado.presente.piezas.map((p) => (p.id === accion.id ? actualizada : p));
      const nuevoPresente: Tablero = {
        ...estado.presente,
        piezas,
        actualizadoEn: new Date().toISOString(),
      };

      if (accion.registrarHistorial === false) {
        return { ...estado, presente: nuevoPresente };
      }
      return registrarCambio(estado, nuevoPresente);
    }

    case 'CONFIRMAR_HISTORIAL': {
      const cambioPiezas =
        accion.estadoPrevio.piezas.length !== estado.presente.piezas.length ||
        accion.estadoPrevio.piezas.some((p, i) => !piezasIguales(p, estado.presente.piezas[i]!));
      if (!cambioPiezas) return estado;

      return {
        ...estado,
        pasado: empujarAHistorial(estado.pasado, accion.estadoPrevio),
        futuro: [],
      };
    }

    case 'MOVER_POR_TECLADO': {
      if (!estado.seleccionId) return estado;
      const objetivo = estado.presente.piezas.find((p) => p.id === estado.seleccionId);
      if (!objetivo || objetivo.bloqueada) return estado;

      const paso = accion.rapido ? PASO_TECLADO_RAPIDO : PASO_TECLADO_NORMAL;
      const dx =
        accion.direccion === 'derecha' ? paso : accion.direccion === 'izquierda' ? -paso : 0;
      const dy = accion.direccion === 'abajo' ? paso : accion.direccion === 'arriba' ? -paso : 0;

      const piezas = estado.presente.piezas.map((p) =>
        p.id === objetivo.id ? { ...p, x: Math.round(p.x + dx), y: Math.round(p.y + dy) } : p,
      );
      return registrarCambio(estado, { ...estado.presente, piezas });
    }

    case 'ROTAR_POR_TECLADO': {
      if (!estado.seleccionId) return estado;
      const objetivo = estado.presente.piezas.find((p) => p.id === estado.seleccionId);
      if (!objetivo || objetivo.bloqueada) return estado;

      const piezas = estado.presente.piezas.map((p) =>
        p.id === objetivo.id
          ? { ...p, rotacion: Number((p.rotacion + accion.deltaGrados).toFixed(1)) }
          : p,
      );
      return registrarCambio(estado, { ...estado.presente, piezas });
    }

    case 'ESCALAR_POR_TECLADO': {
      if (!estado.seleccionId || accion.factor <= 0) return estado;
      const objetivo = estado.presente.piezas.find((p) => p.id === estado.seleccionId);
      if (!objetivo || objetivo.bloqueada) return estado;

      const nuevoAncho = Math.max(MIN_ANCHO_PIEZA, Math.round(objetivo.ancho * accion.factor));
      const nuevoAlto = Math.max(MIN_ALTO_PIEZA, Math.round(objetivo.alto * accion.factor));
      if (nuevoAncho === objetivo.ancho && nuevoAlto === objetivo.alto) return estado;

      const cx = objetivo.x + objetivo.ancho / 2;
      const cy = objetivo.y + objetivo.alto / 2;

      const piezas = estado.presente.piezas.map((p) =>
        p.id === objetivo.id
          ? {
              ...p,
              x: Math.round(cx - nuevoAncho / 2),
              y: Math.round(cy - nuevoAlto / 2),
              ancho: nuevoAncho,
              alto: nuevoAlto,
            }
          : p,
      );
      return registrarCambio(estado, { ...estado.presente, piezas });
    }

    case 'DUPLICAR_PIEZA': {
      const original = estado.presente.piezas.find((p) => p.id === accion.id);
      if (!original) return estado;

      const copia: Pieza = {
        ...original,
        id: accion.nuevoId,
        x: original.x + DESPLAZAMIENTO_DUPLICADO,
        y: original.y + DESPLAZAMIENTO_DUPLICADO,
        bloqueada: false,
      };
      return registrarCambio(
        estado,
        {
          ...estado.presente,
          piezas: [...estado.presente.piezas, copia],
        },
        copia.id,
      );
    }

    case 'ELIMINAR_PIEZA': {
      const objetivo = estado.presente.piezas.find((p) => p.id === accion.id);
      if (!objetivo || objetivo.bloqueada) return estado;

      const piezas = estado.presente.piezas.filter((p) => p.id !== accion.id);
      const nuevaSeleccion = estado.seleccionId === accion.id ? null : estado.seleccionId;
      return registrarCambio(estado, { ...estado.presente, piezas }, nuevaSeleccion);
    }

    case 'ALTERNAR_BLOQUEO': {
      const existe = estado.presente.piezas.some((p) => p.id === accion.id);
      if (!existe) return estado;

      const piezas = estado.presente.piezas.map((p) =>
        p.id === accion.id ? { ...p, bloqueada: !p.bloqueada } : p,
      );
      return registrarCambio(estado, { ...estado.presente, piezas });
    }

    case 'TRAER_AL_FRENTE': {
      const indice = estado.presente.piezas.findIndex((p) => p.id === accion.id);
      if (indice === -1 || indice === estado.presente.piezas.length - 1) return estado;

      const copia = [...estado.presente.piezas];
      const [movida] = copia.splice(indice, 1);
      copia.push(movida!);
      return registrarCambio(estado, { ...estado.presente, piezas: copia });
    }

    case 'ENVIAR_ATRAS': {
      const indice = estado.presente.piezas.findIndex((p) => p.id === accion.id);
      if (indice <= 0) return estado;

      const copia = [...estado.presente.piezas];
      const [movida] = copia.splice(indice, 1);
      copia.unshift(movida!);
      return registrarCambio(estado, { ...estado.presente, piezas: copia });
    }

    case 'CAMBIAR_PLANTILLA': {
      const plantilla = obtenerPlantillaPorId(accion.plantillaId);
      if (!plantilla) return estado;
      const paleta = obtenerPaletaPorId(plantilla.paletaId);
      if (!paleta) return estado;

      return registrarCambio(estado, {
        ...estado.presente,
        plantillaId: plantilla.id,
        paletaId: paleta.id,
        fondo: { tipo: 'color', color: paleta.fondo },
      });
    }

    case 'CAMBIAR_PALETA': {
      const paleta = obtenerPaletaPorId(accion.paletaId);
      if (!paleta) return estado;

      return registrarCambio(estado, {
        ...estado.presente,
        paletaId: paleta.id,
        fondo: { tipo: 'color', color: paleta.fondo },
      });
    }

    case 'CAMBIAR_FONDO':
      return registrarCambio(estado, {
        ...estado.presente,
        fondo: accion.fondo,
      });

    case 'CAMBIAR_FORMATO': {
      const formato = obtenerFormatoPorId(accion.formatoId);
      if (!formato) return estado;

      return registrarCambio(estado, {
        ...estado.presente,
        formatoId: formato.id,
        mantenerZonaReloj: formato.esPantallaBloqueo,
      });
    }

    case 'ALTERNAR_ZONA_RELOJ':
      return registrarCambio(estado, {
        ...estado.presente,
        mantenerZonaReloj: !estado.presente.mantenerZonaReloj,
      });

    case 'ALTERNAR_ARMONIZACION':
      return registrarCambio(estado, {
        ...estado.presente,
        armonizarColor: !estado.presente.armonizarColor,
      });

    case 'RECOMPONER': {
      const formato = obtenerFormatoPorId(estado.presente.formatoId);
      const plantilla = obtenerPlantillaPorId(estado.presente.plantillaId);
      if (!formato || !plantilla || estado.presente.piezas.length === 0) return estado;

      const piezas = componerAutomaticamente(estado.presente.piezas, formato, plantilla, {
        mantenerZonaReloj: estado.presente.mantenerZonaReloj,
      });
      return registrarCambio(estado, { ...estado.presente, piezas });
    }

    case 'CARGAR_TABLERO':
      return {
        pasado: [],
        presente: accion.tablero,
        futuro: [],
        seleccionId: null,
      };

    case 'REEMPLAZAR_TABLERO':
      return registrarCambio(estado, accion.tablero, null);

    case 'REINICIAR_TABLERO':
      return crearEstadoInicial();

    case 'DESHACER': {
      if (estado.pasado.length === 0) return estado;
      const anterior = estado.pasado[estado.pasado.length - 1]!;
      const nuevoPasado = estado.pasado.slice(0, -1);
      const seleccionValida = anterior.piezas.some((p) => p.id === estado.seleccionId)
        ? estado.seleccionId
        : null;

      return {
        pasado: nuevoPasado,
        presente: anterior,
        futuro: [estado.presente, ...estado.futuro],
        seleccionId: seleccionValida,
      };
    }

    case 'REHACER': {
      if (estado.futuro.length === 0) return estado;
      const siguiente = estado.futuro[0]!;
      const nuevoFuturo = estado.futuro.slice(1);
      const seleccionValida = siguiente.piezas.some((p) => p.id === estado.seleccionId)
        ? estado.seleccionId
        : null;

      return {
        pasado: [...estado.pasado, estado.presente],
        presente: siguiente,
        futuro: nuevoFuturo,
        seleccionId: seleccionValida,
      };
    }
  }
}
