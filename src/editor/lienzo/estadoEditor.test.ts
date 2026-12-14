import { describe, expect, it } from 'vitest';
import type { PiezaImagen, PiezaTexto } from '../composicion/tipos';
import { obtenerFormatoPorId } from '../exportacion/formatos';
import { calcularZonaSegura } from '../exportacion/zonaSegura';
import {
  MAX_HISTORIAL,
  PASO_TECLADO_NORMAL,
  PASO_TECLADO_RAPIDO,
  crearEstadoInicial,
  parsearParametrosUrlEditor,
  reducerEditor,
  resolverEstadoInicialConUrl,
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

  it('añade piezas, las selecciona, soporta deshacer/rehacer y limpia futuro al bifurcar', () => {
    const inicial = crearEstadoInicial();
    const p1 = crearPiezaTextoPrueba('t1');

    const trasAnadir = reducerEditor(inicial, { tipo: 'ANADIR_PIEZA', pieza: p1 });
    expect(trasAnadir.presente.piezas).toHaveLength(1);
    expect(trasAnadir.seleccionId).toBe('t1');
    expect(trasAnadir.pasado).toHaveLength(1);
    expect(inicial.presente.piezas).toHaveLength(0);

    const trasDeshacer = reducerEditor(trasAnadir, { tipo: 'DESHACER' });
    expect(trasDeshacer.presente.piezas).toHaveLength(0);
    expect(trasDeshacer.seleccionId).toBeNull();
    expect(trasDeshacer.futuro).toHaveLength(1);

    // Seleccionar no ensucia historial ni borra futuro
    const trasSeleccion = reducerEditor(trasDeshacer, { tipo: 'SELECCIONAR_PIEZA', id: null });
    expect(trasSeleccion.futuro).toHaveLength(1);

    // Una acción nueva sí descarta la rama de rehacer
    const bifurcado = reducerEditor(trasSeleccion, {
      tipo: 'ANADIR_PIEZA',
      pieza: crearPiezaTextoPrueba('t2'),
    });
    expect(bifurcado.futuro).toHaveLength(0);

    const trasRehacer = reducerEditor(trasDeshacer, { tipo: 'REHACER' });
    expect(trasRehacer.presente.piezas).toHaveLength(1);
    expect(trasRehacer.futuro).toHaveLength(0);
  });

  it('agrupa 100 actualizaciones continuas en una sola entrada de historial y descarta cambios nulos', () => {
    let estado = crearEstadoInicial();
    estado = reducerEditor(estado, { tipo: 'ANADIR_PIEZA', pieza: crearPiezaTextoPrueba('t1') });
    const pasosIniciales = estado.pasado.length;

    // Cambio nulo: misma posición/texto no debe añadir historial
    const sinCambio = reducerEditor(estado, {
      tipo: 'ACTUALIZAR_PIEZA',
      id: 't1',
      cambios: { x: 100, y: 720, contenido: 'Meta 2027' },
    });
    expect(sinCambio.pasado.length).toBe(pasosIniciales);

    // 100 frames de gesto continuo con registrarHistorial: false + 1 confirmación
    const instantaneaPrevia = estado.presente;
    for (let i = 1; i <= 100; i++) {
      estado = reducerEditor(estado, {
        tipo: 'ACTUALIZAR_PIEZA',
        id: 't1',
        cambios: { x: 100 + i, rotacion: i * 0.2 },
        registrarHistorial: false,
      });
    }
    expect(estado.pasado.length).toBe(pasosIniciales);

    estado = reducerEditor(estado, {
      tipo: 'CONFIRMAR_HISTORIAL',
      estadoPrevio: instantaneaPrevia,
    });
    expect(estado.pasado.length).toBe(pasosIniciales + 1);

    // Un solo DESHACER vuelve exactamente al estado previo al gesto
    const deshecho = reducerEditor(estado, { tipo: 'DESHACER' });
    expect(deshecho.presente.piezas[0]?.x).toBe(100);
    expect(deshecho.presente.piezas[0]?.rotacion).toBe(0);
  });

  it('respeta bloqueo: no mueve, rota, escala ni elimina una pieza bloqueada hasta desbloquearla', () => {
    let estado = crearEstadoInicial();
    estado = reducerEditor(estado, { tipo: 'ANADIR_PIEZA', pieza: crearPiezaImagenPrueba('i1') });
    estado = reducerEditor(estado, { tipo: 'ALTERNAR_BLOQUEO', id: 'i1' });

    expect(estado.presente.piezas[0]?.bloqueada).toBe(true);

    expect(
      reducerEditor(estado, { tipo: 'MOVER_POR_TECLADO', direccion: 'derecha', rapido: false })
        .presente.piezas[0]?.x,
    ).toBe(120);
    expect(
      reducerEditor(estado, { tipo: 'ROTAR_POR_TECLADO', deltaGrados: 10 }).presente.piezas[0]
        ?.rotacion,
    ).toBe(0);
    expect(
      reducerEditor(estado, { tipo: 'ESCALAR_POR_TECLADO', factor: 1.2 }).presente.piezas[0]?.ancho,
    ).toBe(300);
    expect(
      reducerEditor(estado, { tipo: 'ELIMINAR_PIEZA', id: 'i1' }).presente.piezas,
    ).toHaveLength(1);

    const desbloqueada = reducerEditor(estado, { tipo: 'ALTERNAR_BLOQUEO', id: 'i1' });
    const eliminada = reducerEditor(desbloqueada, { tipo: 'ELIMINAR_PIEZA', id: 'i1' });
    expect(eliminada.presente.piezas).toHaveLength(0);
    expect(eliminada.seleccionId).toBeNull();
  });

  it('mueve, rota y redimensiona piezas con teclado manteniendo centro y tamaño mínimo', () => {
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

    const antesEscalar = estado.presente.piezas[0]!;
    estado = reducerEditor(estado, { tipo: 'ESCALAR_POR_TECLADO', factor: 1.1 });
    expect(estado.presente.piezas[0]!.ancho).toBeGreaterThan(antesEscalar.ancho);
    expect(estado.presente.piezas[0]!.alto).toBeGreaterThan(antesEscalar.alto);

    // Clamp mínimo al encoger mucho
    estado = reducerEditor(estado, { tipo: 'ESCALAR_POR_TECLADO', factor: 0.01 });
    expect(estado.presente.piezas[0]!.ancho).toBe(48);
    expect(estado.presente.piezas[0]!.alto).toBe(24);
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

  it('cambia de plantilla y paleta, y recompone respetando la zona del reloj', () => {
    let estado = crearEstadoInicial();
    estado = reducerEditor(estado, { tipo: 'ANADIR_PIEZA', pieza: crearPiezaImagenPrueba('i1') });
    estado = reducerEditor(estado, { tipo: 'ANADIR_PIEZA', pieza: crearPiezaImagenPrueba('i2') });

    estado = reducerEditor(estado, { tipo: 'CAMBIAR_PLANTILLA', plantillaId: 'nocturno-oled' });
    expect(estado.presente.plantillaId).toBe('nocturno-oled');
    expect(estado.presente.paletaId).toBe('nocturno-obsidiana');
    expect(estado.presente.fondo).toEqual({ tipo: 'color', color: '#131211' });

    estado = reducerEditor(estado, { tipo: 'CAMBIAR_PALETA', paletaId: 'lino-salvia' });
    expect(estado.presente.paletaId).toBe('lino-salvia');
    expect(estado.presente.fondo).toEqual({ tipo: 'color', color: '#EAE3D7' });

    const iphone = obtenerFormatoPorId('movil-iphone')!;
    const { zonaReloj } = calcularZonaSegura(iphone, { mantenerZonaReloj: true });
    const recompuesto = reducerEditor(estado, { tipo: 'RECOMPONER' });
    for (const pieza of recompuesto.presente.piezas) {
      expect(pieza.y).toBeGreaterThanOrEqual(zonaReloj!.alto);
    }
  });

  it('acota la pila de historial a MAX_HISTORIAL descartando las entradas más antiguas', () => {
    let estado = crearEstadoInicial();
    for (let i = 0; i < MAX_HISTORIAL + 5; i++) {
      estado = reducerEditor(estado, {
        tipo: 'CAMBIAR_FONDO',
        fondo: { tipo: 'color', color: `#0000${String(i).padStart(2, '0')}` },
      });
    }
    expect(estado.pasado.length).toBe(MAX_HISTORIAL);
    expect(estado.pasado[0]?.fondo).toEqual({ tipo: 'color', color: '#000004' });
  });

  it('carga un tablero restaurado y reinicia a tablero limpio reseteando historial y selección', () => {
    let estado = crearEstadoInicial();
    estado = reducerEditor(estado, { tipo: 'ANADIR_PIEZA', pieza: crearPiezaTextoPrueba('t1') });
    expect(estado.pasado).toHaveLength(1);
    expect(estado.seleccionId).toBe('t1');

    const tableroExterno = {
      ...crearEstadoInicial({ plantillaId: 'nocturno-oled' }).presente,
      piezas: [crearPiezaImagenPrueba('restaurada')],
    };

    const cargado = reducerEditor(estado, { tipo: 'CARGAR_TABLERO', tablero: tableroExterno });
    expect(cargado.presente.plantillaId).toBe('nocturno-oled');
    expect(cargado.presente.piezas).toHaveLength(1);
    expect(cargado.pasado).toHaveLength(0);
    expect(cargado.futuro).toHaveLength(0);
    expect(cargado.seleccionId).toBeNull();

    const reiniciado = reducerEditor(cargado, { tipo: 'REINICIAR_TABLERO' });
    expect(reiniciado.presente.piezas).toHaveLength(0);
    expect(reiniciado.presente.plantillaId).toBe('editorial-papel');
    expect(reiniciado.pasado).toHaveLength(0);
    expect(reiniciado.seleccionId).toBeNull();
  });

  it('valida parámetros de URL (?tema=, ?plantilla=, ?area=), precarga ejemplo y nunca pisa un tablero con piezas', () => {
    expect(parsearParametrosUrlEditor('?plantilla=nocturno-oled&area=dinero')).toEqual({
      plantillaId: 'nocturno-oled',
      area: 'dinero',
      temaSlug: undefined,
    });
    expect(parsearParametrosUrlEditor('?tema=viajes')).toEqual({
      plantillaId: 'polaroid-diario',
      area: 'viajes',
      temaSlug: 'viajes',
    });
    // Rechaza plantillas borrador, temas o áreas desconocidas
    expect(
      parsearParametrosUrlEditor('?tema=inexistente&plantilla=costa-serena&area=inventada'),
    ).toEqual({
      plantillaId: undefined,
      area: undefined,
      temaSlug: undefined,
    });

    // 1) Tablero guardado con piezas: nunca se sobrescribe al abrir con ?plantilla= o ?tema=
    const guardadoConPiezas = {
      ...crearEstadoInicial({ plantillaId: 'editorial-papel' }).presente,
      piezas: [crearPiezaTextoPrueba('p1', 'Mi meta guardada')],
    };
    const resConPiezas = resolverEstadoInicialConUrl(guardadoConPiezas, {
      plantillaId: 'nocturno-oled',
      area: 'dinero',
      temaSlug: 'dinero',
    });
    expect(resConPiezas.estado.presente.plantillaId).toBe('editorial-papel');
    expect(resConPiezas.estado.presente.piezas).toHaveLength(1);
    expect(resConPiezas.conservoGuardadoConPiezas).toBe(true);

    // 2) Tablero guardado vacío: aplica la plantilla de URL, precarga ejemplo y conserva el formato elegido
    const guardadoVacioEscritorio = crearEstadoInicial({
      plantillaId: 'editorial-papel',
      formatoId: 'escritorio',
    }).presente;
    const resVacio = resolverEstadoInicialConUrl(guardadoVacioEscritorio, {
      plantillaId: 'polaroid-diario',
      area: 'viajes',
      temaSlug: 'viajes',
    });
    expect(resVacio.estado.presente.plantillaId).toBe('polaroid-diario');
    expect(resVacio.estado.presente.formatoId).toBe('escritorio');
    expect(resVacio.estado.presente.piezas.length).toBeGreaterThanOrEqual(5);
    expect(resVacio.conservoGuardadoConPiezas).toBe(false);

    // 3) Sin tablero guardado: precarga un tablero de ejemplo editable (nunca vacío)
    const resSinGuardado = resolverEstadoInicialConUrl(null, {
      plantillaId: 'nocturno-oled',
      area: 'dinero',
      temaSlug: 'dinero',
    });
    expect(resSinGuardado.estado.presente.plantillaId).toBe('nocturno-oled');
    expect(resSinGuardado.estado.presente.piezas.length).toBeGreaterThanOrEqual(5);
    expect(resSinGuardado.conservoGuardadoConPiezas).toBe(false);
  });
});
