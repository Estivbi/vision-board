import { describe, expect, it } from 'vitest';
import type { PiezaImagen, PiezaTexto } from '../composicion/tipos';
import {
  MAX_HISTORIAL,
  PASO_TECLADO_NORMAL,
  PASO_TECLADO_RAPIDO,
  crearEstadoInicial,
  reducerEditor,
} from './estadoEditor';

function crearPiezaTextoPrueba(id: string, contenido = 'Meta 2027'): PiezaTexto {
  return {
    id,
    tipo: 'texto',
    contenido,
    variante: 'cita',
    x: 100,
    y: 720,
    ancho: 400,
    alto: 120,
    rotacion: 0,
    bloqueada: false,
  };
}

function crearPiezaImagenPrueba(id: string): PiezaImagen {
  return {
    id,
    tipo: 'imagen',
    imagenId: `img-${id}`,
    textoAlternativo: `Foto ${id}`,
    ajuste: 'cubrir',
    x: 120,
    y: 750,
    ancho: 300,
    alto: 360,
    rotacion: 0,
    bloqueada: false,
  };
}

describe('estadoEditor (reducer puro e historial)', () => {
  it('crea un estado inicial válido con formato móvil y plantilla aprobada Editorial Papel', () => {
    const estado = crearEstadoInicial();

    expect(estado.presente.versionEsquema).toBe(1);
    expect(estado.presente.formatoId).toBe('movil-iphone');
    expect(estado.presente.plantillaId).toBe('editorial-papel');
    expect(estado.presente.paletaId).toBe('papel-calido');
    expect(estado.presente.mantenerZonaReloj).toBe(true);
    expect(estado.presente.armonizarColor).toBe(true);
    expect(estado.pasado).toHaveLength(0);
    expect(estado.futuro).toHaveLength(0);
    expect(estado.seleccionId).toBeNull();
  });

  it('añade piezas, las selecciona y soporta deshacer y rehacer sin mutar', () => {
    const inicial = crearEstadoInicial();
    const p1 = crearPiezaTextoPrueba('t1');

    const trasAnadir = reducerEditor(inicial, { tipo: 'ANADIR_PIEZA', pieza: p1 });
    expect(trasAnadir.presente.piezas).toHaveLength(1);
    expect(trasAnadir.seleccionId).toBe('t1');
    expect(trasAnadir.pasado).toHaveLength(1);
    expect(inicial.presente.piezas).toHaveLength(0);

    const trasDeshacer = reducerEditor(trasAnadir, { tipo: 'DESHACER' });
    expect(trasDeshacer.presente.piezas).toHaveLength(0);
    expect(trasDeshacer.futuro).toHaveLength(1);

    const trasRehacer = reducerEditor(trasDeshacer, { tipo: 'REHACER' });
    expect(trasRehacer.presente.piezas).toHaveLength(1);
    expect(trasRehacer.futuro).toHaveLength(0);
  });

  it('seleccionar pieza no ensucia el historial ni limpia futuro', () => {
    let estado = crearEstadoInicial();
    estado = reducerEditor(estado, { tipo: 'ANADIR_PIEZA', pieza: crearPiezaTextoPrueba('t1') });
    estado = reducerEditor(estado, { tipo: 'DESHACER' });

    const trasSeleccion = reducerEditor(estado, { tipo: 'SELECCIONAR_PIEZA', id: null });
    expect(trasSeleccion.pasado).toHaveLength(estado.pasado.length);
    expect(trasSeleccion.futuro).toHaveLength(estado.futuro.length);
  });

  it('respeta bloqueo: no mueve, no rota ni elimina una pieza bloqueada hasta desbloquearla', () => {
    let estado = crearEstadoInicial();
    estado = reducerEditor(estado, { tipo: 'ANADIR_PIEZA', pieza: crearPiezaImagenPrueba('i1') });
    estado = reducerEditor(estado, { tipo: 'ALTERNAR_BLOQUEO', id: 'i1' });

    expect(estado.presente.piezas[0]?.bloqueada).toBe(true);

    const trasMover = reducerEditor(estado, {
      tipo: 'MOVER_POR_TECLADO',
      direccion: 'derecha',
      rapido: false,
    });
    expect(trasMover.presente.piezas[0]?.x).toBe(120);

    const trasEliminar = reducerEditor(estado, { tipo: 'ELIMINAR_PIEZA', id: 'i1' });
    expect(trasEliminar.presente.piezas).toHaveLength(1);

    const desbloqueada = reducerEditor(estado, { tipo: 'ALTERNAR_BLOQUEO', id: 'i1' });
    const eliminada = reducerEditor(desbloqueada, { tipo: 'ELIMINAR_PIEZA', id: 'i1' });
    expect(eliminada.presente.piezas).toHaveLength(0);
    expect(eliminada.seleccionId).toBeNull();
  });

  it('mueve y rota piezas con teclado en pasos normal y rápido', () => {
    let estado = crearEstadoInicial();
    estado = reducerEditor(estado, { tipo: 'ANADIR_PIEZA', pieza: crearPiezaTextoPrueba('t1') });

    estado = reducerEditor(estado, {
      tipo: 'MOVER_POR_TECLADO',
      direccion: 'derecha',
      rapido: false,
    });
    expect(estado.presente.piezas[0]?.x).toBe(100 + PASO_TECLADO_NORMAL);

    estado = reducerEditor(estado, {
      tipo: 'MOVER_POR_TECLADO',
      direccion: 'abajo',
      rapido: true,
    });
    expect(estado.presente.piezas[0]?.y).toBe(720 + PASO_TECLADO_RAPIDO);

    estado = reducerEditor(estado, { tipo: 'ROTAR_POR_TECLADO', deltaGrados: 5 });
    expect(estado.presente.piezas[0]?.rotacion).toBe(5);
  });

  it('duplica una pieza con nuevo id, desplazamiento y desbloqueada', () => {
    let estado = crearEstadoInicial();
    estado = reducerEditor(estado, { tipo: 'ANADIR_PIEZA', pieza: crearPiezaTextoPrueba('t1') });
    estado = reducerEditor(estado, { tipo: 'DUPLICAR_PIEZA', id: 't1', nuevoId: 't2' });

    expect(estado.presente.piezas).toHaveLength(2);
    expect(estado.seleccionId).toBe('t2');
    expect(estado.presente.piezas[1]?.x).toBe(124);
    expect(estado.presente.piezas[1]?.y).toBe(744);
    expect(estado.presente.piezas[1]?.bloqueada).toBe(false);
  });

  it('reordena capas (traer al frente / enviar atrás) sin crear entradas redundantes', () => {
    let estado = crearEstadoInicial();
    estado = reducerEditor(estado, { tipo: 'ANADIR_PIEZA', pieza: crearPiezaTextoPrueba('a') });
    estado = reducerEditor(estado, { tipo: 'ANADIR_PIEZA', pieza: crearPiezaTextoPrueba('b') });
    estado = reducerEditor(estado, { tipo: 'ANADIR_PIEZA', pieza: crearPiezaTextoPrueba('c') });

    estado = reducerEditor(estado, { tipo: 'TRAER_AL_FRENTE', id: 'a' });
    expect(estado.presente.piezas.map((p) => p.id)).toEqual(['b', 'c', 'a']);

    const pasosAntes = estado.pasado.length;
    estado = reducerEditor(estado, { tipo: 'TRAER_AL_FRENTE', id: 'a' });
    expect(estado.pasado.length).toBe(pasosAntes);

    estado = reducerEditor(estado, { tipo: 'ENVIAR_ATRAS', id: 'a' });
    expect(estado.presente.piezas.map((p) => p.id)).toEqual(['a', 'b', 'c']);
  });

  it('cambia de plantilla aprobada actualizando paleta y fondo, y recompone respetando zona del reloj', () => {
    let estado = crearEstadoInicial();
    estado = reducerEditor(estado, { tipo: 'ANADIR_PIEZA', pieza: crearPiezaImagenPrueba('i1') });
    estado = reducerEditor(estado, { tipo: 'ANADIR_PIEZA', pieza: crearPiezaImagenPrueba('i2') });

    estado = reducerEditor(estado, { tipo: 'CAMBIAR_PLANTILLA', plantillaId: 'nocturno-oled' });
    expect(estado.presente.plantillaId).toBe('nocturno-oled');
    expect(estado.presente.paletaId).toBe('nocturno-obsidiana');
    expect(estado.presente.fondo).toEqual({ tipo: 'color', color: '#131211' });

    const recompuesto = reducerEditor(estado, { tipo: 'RECOMPONER' });
    for (const pieza of recompuesto.presente.piezas) {
      expect(pieza.y).toBeGreaterThanOrEqual(684);
    }
  });

  it('acota la pila de historial a MAX_HISTORIAL pasos', () => {
    let estado = crearEstadoInicial();
    for (let i = 0; i < MAX_HISTORIAL + 10; i++) {
      estado = reducerEditor(estado, {
        tipo: 'CAMBIAR_FONDO',
        fondo: { tipo: 'color', color: `#0000${String(i).padStart(2, '0')}` },
      });
    }
    expect(estado.pasado.length).toBe(MAX_HISTORIAL);
  });
});
