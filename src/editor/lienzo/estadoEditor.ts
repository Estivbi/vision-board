import { componerAutomaticamente } from '../composicion/autoComposicion';
import {
  obtenerPaletaPorId,
  obtenerPlantillaPorId,
  PLANTILLAS_APROBADAS,
} from '../composicion/plantillas';
import {
  VERSION_ESQUEMA_ACTUAL,
  type FondoTablero,
  type FormatoExportacion,
  type Pieza,
  type Tablero,
} from '../composicion/tipos';
import { obtenerFormatoPorId } from '../exportacion/formatos';

export const MAX_HISTORIAL = 50;
export const PASO_TECLADO_NORMAL = 8;
export const PASO_TECLADO_RAPIDO = 32;
const DESPLAZAMIENTO_DUPLICADO = 24;

export interface EstadoEditor {
  readonly pasado: readonly Tablero[];
  readonly presente: Tablero;
  readonly futuro: readonly Tablero[];
  readonly seleccionId: string | null;
}

export type DireccionTeclado = 'arriba' | 'abajo' | 'izquierda' | 'derecha';

export type AccionEditor =
  | { readonly tipo: 'ANADIR_PIEZA'; readonly pieza: Pieza }
  | { readonly tipo: 'SELECCIONAR_PIEZA'; readonly id: string | null }
  | {
      readonly tipo: 'ACTUALIZAR_PIEZA';
      readonly id: string;
      readonly cambios: Partial<
        Pick<Pieza, 'x' | 'y' | 'ancho' | 'alto' | 'rotacion'> & {
          contenido?: string;
          color?: string;
          relleno?: string;
          pie?: string;
        }
      >;
    }
  | {
      readonly tipo: 'MOVER_POR_TECLADO';
      readonly direccion: DireccionTeclado;
      readonly rapido: boolean;
    }
  | { readonly tipo: 'ROTAR_POR_TECLADO'; readonly deltaGrados: number }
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
    titulo: 'Mi vision board 2027',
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

/**
 * Registra una nueva versión del tablero en el historial acotado a MAX_HISTORIAL,
 * descartando la rama de rehacer (`futuro`) al bifurcar la edición.
 */
function registrarCambio(
  estado: EstadoEditor,
  nuevoPresente: Tablero,
  seleccionId: string | null = estado.seleccionId,
): EstadoEditor {
  const pasadoRecortado =
    estado.pasado.length >= MAX_HISTORIAL
      ? [...estado.pasado.slice(estado.pasado.length - MAX_HISTORIAL + 1), estado.presente]
      : [...estado.pasado, estado.presente];

  return {
    pasado: pasadoRecortado,
    presente: {
      ...nuevoPresente,
      actualizadoEn: new Date().toISOString(),
    },
    futuro: [],
    seleccionId,
  };
}

function aplicarCambiosAPieza(
  pieza: Pieza,
  cambios: Extract<AccionEditor, { tipo: 'ACTUALIZAR_PIEZA' }>['cambios'],
): Pieza {
  const baseActualizada = {
    x: cambios.x ?? pieza.x,
    y: cambios.y ?? pieza.y,
    ancho: cambios.ancho !== undefined ? Math.max(24, cambios.ancho) : pieza.ancho,
    alto: cambios.alto !== undefined ? Math.max(24, cambios.alto) : pieza.alto,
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

      const piezas = estado.presente.piezas.map((p) =>
        p.id === accion.id ? aplicarCambiosAPieza(p, accion.cambios) : p,
      );
      return registrarCambio(estado, { ...estado.presente, piezas });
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
