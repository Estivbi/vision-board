import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import {
  borrarTodosLosDatosLocales,
  cargarUrlsImagenesLocales,
  exportarProyectoComoArchivo,
  guardarImagenLocal,
  guardarTableroLocal,
  importarProyectoDesdeArchivo,
  leerTableroLocal,
  limpiarImagenesHuerfanasLocales,
} from './almacen/almacenLocal';
import { activarAnaliticaVercelSiCorresponde } from './analitica/adaptadorVercel';
import { extraerUtmDeUrl, registrarEvento, type ContextoUtm } from './analitica/medicion';
import { encontrarHuecoLibre } from './composicion/autoComposicion';
import {
  aplicarPropuestaAPiezas,
  type FotoLocalEntrada,
  type PropuestaComposicion,
} from './composicion/compositorInteligente';
import { ModalAsistente } from './composicion/ModalAsistente';
import {
  AREAS_VIDA,
  FRASES_POR_AREA,
  obtenerPaletaPorId,
  obtenerPlantillaPorId,
  PLANTILLAS_APROBADAS,
} from './composicion/plantillas';
import { crearPiezasEjemplo, URLS_IMAGENES_MUESTRA } from './composicion/tablerosEjemplo';
import type { AreaVida, Pieza } from './composicion/tipos';
import { obtenerAnioObjetivo } from './exportacion/constantes';
import { obtenerFormatoPorId } from './exportacion/formatos';
import { ModalExportacion } from './exportacion/ModalExportacion';
import { calcularZonaSegura } from './exportacion/zonaSegura';
import {
  crearEstadoInicial,
  parsearParametrosUrlEditor,
  reducerEditor,
  resolverEstadoInicialConUrl,
  type ParametrosUrlEditor,
} from './lienzo/estadoEditor';
import { LienzoKonva } from './lienzo/LienzoKonva';
import { procesarArchivoImagenLocal } from './lienzo/procesarImagen';
import {
  borrarPlanLocal,
  guardarPlanLocal,
  leerPlanLocal,
} from './planificador/almacenPlanificador';
import {
  MESES_ANO,
  anadirMeta,
  alternarCompletada,
  crearMetaDesdePieza,
  crearPlanInicial,
  eliminarMeta,
  moverMetaAMes,
  type NumeroMes,
  type PlanAnual,
} from './planificador/estadoPlanificador';
import { PlanificadorAnual } from './planificador/PlanificadorAnual';

type SeccionPanel = 'texto' | 'estilo' | 'capas' | 'proyecto';
type ModoVistaEditor = 'tablero' | 'planificador';

function crearIdUnico(prefijo: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefijo}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefijo}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
}

/**
 * Isla React principal del editor (/crear).
 *
 * En móvil ocupa exactamente 100dvh sin scroll de página: el lienzo permanece
 * siempre visible arriba y se reescala al abrir el panel compacto inferior
 * (Texto, Estilo, Capas o propiedades de pieza), mientras que "+ Foto" abre
 * directamente la galería en un toque. En escritorio usa dos columnas.
 */
export function EditorApp() {
  const paramsInicialesRef = useRef<ParametrosUrlEditor | null>(null);
  if (paramsInicialesRef.current === null) {
    paramsInicialesRef.current =
      typeof window === 'undefined'
        ? { plantillaId: undefined, area: undefined, temaSlug: undefined }
        : parsearParametrosUrlEditor(window.location.search);
  }

  // Inicialización síncrona desde localStorage para evitar parpadeo vacío o pérdida
  // de ediciones si IndexedDB tarda o falla al cargar. Si ya hay piezas guardadas y
  // llega otra plantilla/tema por URL, no pisamos: preguntamos explícitamente al usuario.
  const resolucionInicialRef = useRef<ReturnType<typeof resolverEstadoInicialConUrl> | null>(null);
  if (resolucionInicialRef.current === null) {
    resolucionInicialRef.current = resolverEstadoInicialConUrl(
      leerTableroLocal(),
      paramsInicialesRef.current,
    );
  }

  const [estado, dispatch] = useReducer(
    reducerEditor,
    undefined,
    () => resolucionInicialRef.current!.estado,
  );
  const [propuestaPendiente, setPropuestaPendiente] = useState(
    () => resolucionInicialRef.current?.conservoGuardadoConPiezas ?? false,
  );
  const [onboardingVisible, setOnboardingVisible] = useState(
    () => !(resolucionInicialRef.current?.conservoGuardadoConPiezas ?? false),
  );
  const [pasoFotoHecho, setPasoFotoHecho] = useState(false);
  const [pasoFraseHecho, setPasoFraseHecho] = useState(false);
  const [pasoDescargaHecho, setPasoDescargaHecho] = useState(false);
  const [seccionEscritorio, setSeccionEscritorio] = useState<SeccionPanel>('texto');
  const [panelMovilAbierto, setPanelMovilAbierto] = useState<SeccionPanel | null>(null);
  const [areaActiva, setAreaActiva] = useState<AreaVida>(
    () => paramsInicialesRef.current?.area ?? 'viajes',
  );
  const [textoNuevo, setTextoNuevo] = useState('');
  const [urlsImagenes, setUrlsImagenes] = useState<Record<string, string>>({});
  const [anuncio, setAnuncio] = useState(() =>
    resolucionInicialRef.current?.conservoGuardadoConPiezas
      ? 'Has vuelto a tu tablero guardado. Puedes cambiar de plantilla desde Estilo cuando quieras.'
      : '',
  );
  const [mensajeError, setMensajeError] = useState<string | null>(null);
  const [arrastrandoArchivo, setArrastrandoArchivo] = useState(false);
  const [estadoGuardado, setEstadoGuardado] = useState<'listo' | 'guardado' | 'error'>('listo');
  const [confirmandoBorrado, setConfirmandoBorrado] = useState(false);
  const [modalExportarAbierto, setModalExportarAbierto] = useState(false);
  const [modalAsistenteAbierto, setModalAsistenteAbierto] = useState(false);
  const [modoVista, setModoVista] = useState<ModoVistaEditor>('tablero');
  const [mesActivoPlan, setMesActivoPlan] = useState<NumeroMes>(1);
  const [planAnual, setPlanAnual] = useState<PlanAnual>(
    () => leerPlanLocal() ?? crearPlanInicial(obtenerAnioObjetivo()),
  );
  const omitirProximoGuardadoPlanRef = useRef(true);
  const utmInicialRef = useRef<ContextoUtm | undefined>(
    typeof window === 'undefined' ? undefined : extraerUtmDeUrl(window.location.search),
  );

  const inputFotoRef = useRef<HTMLInputElement | null>(null);
  const inputReemplazarFotoRef = useRef<HTMLInputElement | null>(null);
  const inputProyectoRef = useRef<HTMLInputElement | null>(null);
  const botonExportarRef = useRef<HTMLButtonElement | null>(null);
  const botonCancelarBorradoRef = useRef<HTMLButtonElement | null>(null);
  const lienzoRef = useRef<HTMLElement | null>(null);
  const estadoPrevioTextoRef = useRef<typeof tablero | null>(null);
  const timerGuardadoRef = useRef<number | null>(null);
  // Evita reescribir localStorage en el primer render y justo tras "Borrar todo".
  const omitirProximoGuardadoRef = useRef(true);
  const urlsRef = useRef<Record<string, string>>({});
  urlsRef.current = urlsImagenes;
  const urlsImagenesCompletas = useMemo(
    () => ({ ...URLS_IMAGENES_MUESTRA, ...urlsImagenes }),
    [urlsImagenes],
  );

  useEffect(() => {
    return () => {
      if (timerGuardadoRef.current !== null) {
        window.clearTimeout(timerGuardadoRef.current);
      }
      for (const url of Object.values(urlsRef.current)) {
        URL.revokeObjectURL(url);
      }
    };
  }, []);

  const tablero = estado.presente;
  const tableroInicialRef = useRef(tablero);
  const planInicialRef = useRef(planAnual);

  // Carga de Blobs desde IndexedDB y registro del Service Worker PWA.
  useEffect(() => {
    let cancelado = false;

    async function cargarImagenes() {
      try {
        const urls = await cargarUrlsImagenesLocales();
        if (cancelado) {
          for (const url of Object.values(urls)) URL.revokeObjectURL(url);
          return;
        }
        setUrlsImagenes(urls);
        setEstadoGuardado('guardado');
        const idsPlan = planInicialRef.current.metas
          .map((m) => m.imagenId)
          .filter((id): id is string => Boolean(id));
        limpiarImagenesHuerfanasLocales(tableroInicialRef.current, idsPlan).catch(() => {
          // Limpieza no crítica; ignoramos fallos transitorios de IDB.
        });
      } catch {
        if (!cancelado) setEstadoGuardado('error');
      }
    }

    void cargarImagenes();

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // En desarrollo sobre HTTP no-localhost el navegador bloquea SW; no afecta al editor.
      });
    }

    activarAnaliticaVercelSiCorresponde();

    const origenInicio = paramsInicialesRef.current?.area
      ? 'tematica'
      : paramsInicialesRef.current?.plantillaId
        ? 'portada'
        : 'directo';
    registrarEvento({
      tipo: 'tablero_iniciado',
      origen: origenInicio,
      ...(utmInicialRef.current ? { utm: utmInicialRef.current } : {}),
    });

    return () => {
      cancelado = true;
    };
  }, []);

  // Autoguardado con debounce en localStorage solo ante ediciones reales del usuario.
  useEffect(() => {
    if (omitirProximoGuardadoRef.current) {
      omitirProximoGuardadoRef.current = false;
      return;
    }
    timerGuardadoRef.current = window.setTimeout(() => {
      timerGuardadoRef.current = null;
      const ok = guardarTableroLocal(tablero);
      setEstadoGuardado(ok ? 'guardado' : 'error');
    }, 400);

    return () => {
      if (timerGuardadoRef.current !== null) {
        window.clearTimeout(timerGuardadoRef.current);
        timerGuardadoRef.current = null;
      }
    };
  }, [tablero]);

  useEffect(() => {
    if (confirmandoBorrado) {
      botonCancelarBorradoRef.current?.focus();
    }
  }, [confirmandoBorrado]);

  useEffect(() => {
    if (omitirProximoGuardadoPlanRef.current) {
      omitirProximoGuardadoPlanRef.current = false;
      return;
    }
    guardarPlanLocal(planAnual);
  }, [planAnual]);
  const formato = obtenerFormatoPorId(tablero.formatoId)!;
  const plantilla = obtenerPlantillaPorId(tablero.plantillaId)!;
  const paleta = obtenerPaletaPorId(tablero.paletaId)!;
  const piezaSeleccionada = tablero.piezas.find((p) => p.id === estado.seleccionId) ?? null;

  const { areaUtil } = calcularZonaSegura(formato, {
    mantenerZonaReloj: tablero.mantenerZonaReloj,
  });

  const importarArchivos = useCallback(
    async (archivos: FileList | readonly File[]) => {
      setMensajeError(null);
      const lista = Array.from(archivos);
      if (lista.length === 0) return;

      let importadas = 0;
      const piezasAcumuladas: Pieza[] = [...tablero.piezas];

      for (const archivo of lista) {
        try {
          const imagenId = crearIdUnico('img');
          const procesada = await procesarArchivoImagenLocal(archivo, imagenId);
          // Degrada a modo memoria si IndexedDB falla (nunca se bloquea la creación).
          guardarImagenLocal({
            id: procesada.id,
            blob: procesada.blob,
            ancho: procesada.ancho,
            alto: procesada.alto,
            nombreBase: procesada.nombreBase,
          }).catch(() => {
            setEstadoGuardado('error');
          });
          setUrlsImagenes((prev) => ({ ...prev, [imagenId]: procesada.objectUrl }));

          const anchoBase = Math.round(areaUtil.ancho * 0.47);
          const altoBase = Math.round(
            anchoBase * Math.min(1.4, Math.max(0.65, procesada.alto / procesada.ancho)),
          );
          const hueco = encontrarHuecoLibre(
            piezasAcumuladas,
            { ancho: anchoBase, alto: altoBase },
            formato,
            plantilla,
            { mantenerZonaReloj: tablero.mantenerZonaReloj },
          );

          const nuevaPieza: Pieza = {
            id: crearIdUnico('pieza'),
            tipo: 'imagen',
            imagenId,
            textoAlternativo: procesada.nombreBase,
            ajuste: 'cubrir',
            pie: procesada.nombreBase.slice(0, 24),
            x: hueco.x,
            y: hueco.y,
            ancho: hueco.ancho,
            alto: hueco.alto,
            rotacion: hueco.rotacion,
            bloqueada: false,
          };

          piezasAcumuladas.push(nuevaPieza);
          dispatch({ tipo: 'ANADIR_PIEZA', pieza: nuevaPieza });
          setPasoFotoHecho(true);
          importadas += 1;
        } catch (err) {
          setMensajeError(err instanceof Error ? err.message : 'No se pudo procesar la foto.');
        }
      }

      if (importadas > 0) {
        setPanelMovilAbierto(null);
        setAnuncio(
          importadas === 1
            ? 'Foto añadida al tablero en local.'
            : `${importadas} fotos añadidas al tablero en local.`,
        );
      }
    },
    [areaUtil.ancho, formato, plantilla, tablero.mantenerZonaReloj, tablero.piezas],
  );

  /** Sustituye la imagen de la pieza seleccionada conservando posición, tamaño y rotación. */
  const reemplazarFotoSeleccionada = async (archivo: File | undefined) => {
    if (!archivo || !piezaSeleccionada || piezaSeleccionada.tipo !== 'imagen') return;
    if (piezaSeleccionada.bloqueada) return;
    try {
      const imagenId = crearIdUnico('img');
      const procesada = await procesarArchivoImagenLocal(archivo, imagenId);
      guardarImagenLocal({
        id: procesada.id,
        blob: procesada.blob,
        ancho: procesada.ancho,
        alto: procesada.alto,
        nombreBase: procesada.nombreBase,
      }).catch(() => {
        setEstadoGuardado('error');
      });
      setUrlsImagenes((prev) => ({ ...prev, [imagenId]: procesada.objectUrl }));
      dispatch({
        tipo: 'ACTUALIZAR_PIEZA',
        id: piezaSeleccionada.id,
        cambios: {
          imagenId,
          textoAlternativo: procesada.nombreBase || 'Foto del tablero',
        },
      });
      setPasoFotoHecho(true);
      setMensajeError(null);
      setAnuncio('Foto sustituida en tu tablero.');
    } catch (err) {
      setMensajeError(err instanceof Error ? err.message : 'No se pudo procesar la foto.');
    }
  };

  useEffect(() => {
    const manejarPaste = (e: ClipboardEvent) => {
      if (modalExportarAbierto || modoVista !== 'tablero') return;
      const items = e.clipboardData?.files;
      if (items && items.length > 0) {
        void importarArchivos(items);
      }
    };

    const manejarTecladoGlobal = (e: KeyboardEvent) => {
      if (modalExportarAbierto || modoVista !== 'tablero') return;
      const objetivo = e.target as HTMLElement | null;
      const estaEnCampo =
        objetivo?.tagName === 'INPUT' ||
        objetivo?.tagName === 'TEXTAREA' ||
        objetivo?.isContentEditable;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        if (estaEnCampo) return;
        e.preventDefault();
        if (e.shiftKey) {
          dispatch({ tipo: 'REHACER' });
          setAnuncio('Cambio rehecho.');
        } else {
          dispatch({ tipo: 'DESHACER' });
          setAnuncio('Cambio deshecho.');
        }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        if (estaEnCampo) return;
        e.preventDefault();
        dispatch({ tipo: 'REHACER' });
        setAnuncio('Cambio rehecho.');
      }
    };

    window.addEventListener('paste', manejarPaste);
    window.addEventListener('keydown', manejarTecladoGlobal);
    return () => {
      window.removeEventListener('paste', manejarPaste);
      window.removeEventListener('keydown', manejarTecladoGlobal);
    };
  }, [importarArchivos, modalExportarAbierto, modoVista]);

  const anadirTexto = (
    contenido: string,
    variante: 'titulo' | 'cita' | 'etiqueta' = 'cita',
    area?: AreaVida,
  ) => {
    const limpio = contenido.trim();
    if (!limpio) return;
    const ancho = Math.round(areaUtil.ancho * 0.78);
    const alto = variante === 'titulo' ? 150 : 130;
    const hueco = encontrarHuecoLibre(tablero.piezas, { ancho, alto }, formato, plantilla, {
      mantenerZonaReloj: tablero.mantenerZonaReloj,
    });
    dispatch({
      tipo: 'ANADIR_PIEZA',
      pieza: {
        id: crearIdUnico('texto'),
        tipo: 'texto',
        contenido: limpio,
        variante,
        ...(area ? { area } : {}),
        x: hueco.x,
        y: hueco.y,
        ancho: hueco.ancho,
        alto: hueco.alto,
        rotacion: 0,
        bloqueada: false,
      },
    });
    setTextoNuevo('');
    setPasoFraseHecho(true);
    setAnuncio(`Texto añadido: ${limpio}`);
  };

  const manejarTecladoLienzo = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === 'Escape') {
      dispatch({ tipo: 'SELECCIONAR_PIEZA', id: null });
      return;
    }
    if (!piezaSeleccionada) return;
    const mapaFlechas = {
      ArrowUp: 'arriba',
      ArrowDown: 'abajo',
      ArrowLeft: 'izquierda',
      ArrowRight: 'derecha',
    } as const;

    if (e.key in mapaFlechas) {
      e.preventDefault();
      dispatch({
        tipo: 'MOVER_POR_TECLADO',
        direccion: mapaFlechas[e.key as keyof typeof mapaFlechas],
        rapido: e.shiftKey,
      });
      return;
    }

    if ((e.key === '+' || e.key === '=') && !piezaSeleccionada.bloqueada) {
      e.preventDefault();
      dispatch({ tipo: 'ESCALAR_POR_TECLADO', factor: 1.1 });
      return;
    }

    if (e.key === '-' && !piezaSeleccionada.bloqueada) {
      e.preventDefault();
      dispatch({ tipo: 'ESCALAR_POR_TECLADO', factor: 0.9 });
      return;
    }

    if ((e.key === 'Delete' || e.key === 'Backspace') && !piezaSeleccionada.bloqueada) {
      e.preventDefault();
      dispatch({ tipo: 'ELIMINAR_PIEZA', id: piezaSeleccionada.id });
      setAnuncio('Pieza eliminada.');
    }
  };

  const etiquetaPieza = (pieza: Pieza, indice: number) => {
    if (pieza.tipo === 'imagen') return `Foto ${indice + 1} · ${pieza.textoAlternativo}`;
    if (pieza.tipo === 'texto') return `Texto · ${pieza.contenido.slice(0, 24)}`;
    return `Forma · ${pieza.forma}`;
  };

  const alternarPanelMovil = (seccion: SeccionPanel) => {
    setPanelMovilAbierto((actual) => (actual === seccion ? null : seccion));
    setSeccionEscritorio(seccion);
    setConfirmandoBorrado(false);
  };

  const manejarExportarProyecto = async () => {
    setMensajeError(null);
    try {
      const blob = await exportarProyectoComoArchivo(tablero, planAnual);
      const url = URL.createObjectURL(blob);
      const enlace = document.createElement('a');
      enlace.href = url;
      enlace.download = 'mi-vision-board.visionboard.json';
      enlace.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setAnuncio('Copia del proyecto descargada en tu dispositivo.');
    } catch (err) {
      setMensajeError(err instanceof Error ? err.message : 'No se pudo guardar la copia.');
    }
  };

  const manejarImportarProyecto = async (archivo: File) => {
    setMensajeError(null);
    try {
      const {
        tablero: restaurado,
        plan: planRestaurado,
        urlsImagenes: nuevasUrls,
      } = await importarProyectoDesdeArchivo(archivo);
      for (const url of Object.values(urlsRef.current)) {
        URL.revokeObjectURL(url);
      }
      omitirProximoGuardadoRef.current = true;
      setUrlsImagenes(nuevasUrls);
      dispatch({ tipo: 'CARGAR_TABLERO', tablero: restaurado });
      if (planRestaurado) {
        omitirProximoGuardadoPlanRef.current = true;
        setPlanAnual(planRestaurado);
      }
      setEstadoGuardado('guardado');
      setPanelMovilAbierto(null);
      setAnuncio('Proyecto importado correctamente en local.');
    } catch (err) {
      setMensajeError(err instanceof Error ? err.message : 'No se pudo abrir el archivo.');
    }
  };

  const manejarBorrarTodo = async () => {
    setMensajeError(null);
    if (timerGuardadoRef.current !== null) {
      window.clearTimeout(timerGuardadoRef.current);
      timerGuardadoRef.current = null;
    }
    try {
      // Borramos el planificador antes del await de IndexedDB para no dejar datos a medias si IDB falla.
      borrarPlanLocal();
      await borrarTodosLosDatosLocales();
      for (const url of Object.values(urlsRef.current)) {
        URL.revokeObjectURL(url);
      }
      omitirProximoGuardadoRef.current = true;
      omitirProximoGuardadoPlanRef.current = true;
      setUrlsImagenes({});
      dispatch({ tipo: 'REINICIAR_TABLERO' });
      setPlanAnual(crearPlanInicial(obtenerAnioObjetivo()));
      setConfirmandoBorrado(false);
      setPanelMovilAbierto(null);
      setEstadoGuardado('listo');
      setAnuncio('Todos los datos locales han sido borrados.');
      lienzoRef.current?.focus();
    } catch {
      setMensajeError('No se pudieron borrar los datos locales.');
    }
  };

  const convertirPiezaEnMeta = (pieza: Pieza) => {
    const nuevaMeta = crearMetaDesdePieza(pieza, mesActivoPlan, crearIdUnico('meta'));
    setPlanAnual((prev) => anadirMeta(prev, nuevaMeta));
    registrarEvento({
      tipo: 'meta_creada',
      origen: 'tablero',
      ...(utmInicialRef.current ? { utm: utmInicialRef.current } : {}),
    });
    const nombreMes = MESES_ANO[mesActivoPlan - 1]?.nombre ?? 'Enero';
    setAnuncio(`Pieza añadida como meta en ${nombreMes}.`);
  };

  const renderContenidoSeccion = (seccion: SeccionPanel, esMovil: boolean) => {
    if (seccion === 'texto') {
      return (
        <div className="flex flex-col gap-3">
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              anadirTexto(textoNuevo, 'cita');
            }}
          >
            <label htmlFor={esMovil ? 'nuevo-texto-movil' : 'nuevo-texto'} className="sr-only">
              Escribe una meta o frase
            </label>
            <input
              id={esMovil ? 'nuevo-texto-movil' : 'nuevo-texto'}
              type="text"
              value={textoNuevo}
              onChange={(e) => setTextoNuevo(e.target.value)}
              placeholder="Ej. Correr 3 mañanas"
              className="min-w-0 flex-1 rounded-md border border-[var(--color-borde)] bg-[var(--color-fondo)] px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-md bg-[var(--color-acento)] px-3 py-2 text-sm font-medium text-white"
            >
              Añadir
            </button>
          </form>

          <div>
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor={esMovil ? 'selector-area-movil' : 'selector-area'}
                className="text-xs text-[var(--color-tinta-suave)]"
              >
                Frases sugeridas
              </label>
              <select
                id={esMovil ? 'selector-area-movil' : 'selector-area'}
                value={areaActiva}
                onChange={(e) => setAreaActiva(e.target.value as AreaVida)}
                className="rounded-md border border-[var(--color-borde)] bg-[var(--color-fondo)] px-2 py-1 text-xs"
              >
                {AREAS_VIDA.map((area) => (
                  <option key={area.id} value={area.id}>
                    {area.nombre}
                  </option>
                ))}
              </select>
            </div>
            <ul className="mt-2 flex flex-col gap-1.5">
              {FRASES_POR_AREA[areaActiva].map((frase) => (
                <li key={frase}>
                  <button
                    type="button"
                    onClick={() => anadirTexto(frase, 'cita', areaActiva)}
                    className="w-full rounded-md border border-[var(--color-borde)] bg-[var(--color-fondo)] px-2.5 py-2 text-left text-xs hover:bg-[var(--color-superficie-alt)]"
                  >
                    + {frase}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      );
    }

    if (seccion === 'estilo') {
      return (
        <div className="flex flex-col gap-4">
          <div className={esMovil ? 'grid grid-cols-3 gap-2' : 'flex flex-col gap-2'}>
            {PLANTILLAS_APROBADAS.map((item) => {
              const activa = item.id === tablero.plantillaId;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={activa}
                  onClick={() => {
                    dispatch({ tipo: 'CAMBIAR_PLANTILLA', plantillaId: item.id });
                    setAnuncio(`Plantilla cambiada a ${item.nombre}.`);
                  }}
                  className={`rounded-lg border px-2.5 py-2 text-left transition-colors ${
                    activa
                      ? 'border-[var(--color-acento)] bg-[var(--color-superficie-alt)]'
                      : 'border-[var(--color-borde)] bg-[var(--color-fondo)]'
                  }`}
                >
                  <div className="text-xs font-medium sm:text-sm">{item.nombre}</div>
                  {!esMovil && (
                    <div className="mt-0.5 text-xs text-[var(--color-tinta-suave)]">
                      {item.descripcion}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() =>
                dispatch({
                  tipo: 'CAMBIAR_FONDO',
                  fondo: { tipo: 'color', color: paleta.fondo },
                })
              }
              className="rounded-md border border-[var(--color-borde)] bg-[var(--color-fondo)] px-2.5 py-2 text-xs"
            >
              Fondo liso
            </button>
            <button
              type="button"
              onClick={() =>
                dispatch({
                  tipo: 'CAMBIAR_FONDO',
                  fondo: {
                    tipo: 'degradado',
                    desde: paleta.fondo,
                    hasta: paleta.borde,
                    angulo: 180,
                  },
                })
              }
              className="rounded-md border border-[var(--color-borde)] bg-[var(--color-fondo)] px-2.5 py-2 text-xs"
            >
              Degradado suave
            </button>
          </div>

          <div className="flex flex-col gap-2 border-t border-[var(--color-borde)] pt-3">
            <label className="flex items-center justify-between gap-3 text-xs sm:text-sm">
              <span>Zona del reloj despejada</span>
              <input
                type="checkbox"
                checked={tablero.mantenerZonaReloj}
                onChange={() => dispatch({ tipo: 'ALTERNAR_ZONA_RELOJ' })}
                className="h-4 w-4 accent-[var(--color-acento)]"
              />
            </label>
            <label className="flex items-center justify-between gap-3 text-xs sm:text-sm">
              <span>Armonizar color de fotos</span>
              <input
                type="checkbox"
                checked={tablero.armonizarColor}
                onChange={() => dispatch({ tipo: 'ALTERNAR_ARMONIZACION' })}
                className="h-4 w-4 accent-[var(--color-acento)]"
              />
            </label>
          </div>
        </div>
      );
    }

    if (seccion === 'proyecto') {
      return (
        <div className="flex flex-col gap-3">
          <p className="text-xs leading-relaxed text-[var(--color-tinta-suave)]">
            Tu tablero y tus fotos se guardan automáticamente solo en este navegador. Puedes
            descargar una copia para abrirla en otro dispositivo o borrar todos los datos locales.
          </p>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => void manejarExportarProyecto()}
              className="min-h-[40px] rounded-md border border-[var(--color-borde)] bg-[var(--color-fondo)] px-3 text-xs font-medium hover:bg-[var(--color-superficie-alt)]"
            >
              Guardar copia
            </button>
            <button
              type="button"
              onClick={() => inputProyectoRef.current?.click()}
              className="min-h-[40px] rounded-md border border-[var(--color-borde)] bg-[var(--color-fondo)] px-3 text-xs font-medium hover:bg-[var(--color-superficie-alt)]"
            >
              Abrir copia
            </button>
          </div>

          <div className="border-t border-[var(--color-borde)] pt-3">
            {!confirmandoBorrado ? (
              <button
                type="button"
                onClick={() => setConfirmandoBorrado(true)}
                className="min-h-[40px] w-full rounded-md border border-[var(--color-acento)] px-3 text-xs font-medium text-[var(--color-acento)]"
              >
                Borrar todos los datos locales
              </button>
            ) : (
              <div className="flex flex-col gap-2 rounded-lg border border-[var(--color-acento)] bg-[var(--color-fondo)] p-2.5">
                <p className="text-xs text-[var(--color-tinta)]">
                  Se eliminarán el tablero, las fotos y las metas del planificador guardadas en este
                  navegador.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    ref={botonCancelarBorradoRef}
                    type="button"
                    onClick={() => setConfirmandoBorrado(false)}
                    className="min-h-[36px] rounded-md border border-[var(--color-borde)] bg-[var(--color-superficie)] px-2 text-xs"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => void manejarBorrarTodo()}
                    className="min-h-[36px] rounded-md bg-[var(--color-acento)] px-2 text-xs font-medium text-white"
                  >
                    Sí, borrar todo
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      );
    }

    return (
      <div className="flex flex-col gap-2">
        {tablero.piezas.length === 0 ? (
          <p className="text-xs text-[var(--color-tinta-suave)] sm:text-sm">
            Aún no hay piezas. Pulsa <strong>+ Foto</strong> o <strong>+ Texto</strong> para
            empezar.
          </p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {[...tablero.piezas].reverse().map((pieza, indiceInvertido) => {
              const indiceReal = tablero.piezas.length - 1 - indiceInvertido;
              const seleccionada = pieza.id === estado.seleccionId;
              return (
                <li key={pieza.id}>
                  <button
                    type="button"
                    onClick={() => dispatch({ tipo: 'SELECCIONAR_PIEZA', id: pieza.id })}
                    aria-pressed={seleccionada}
                    className={`flex w-full items-center justify-between rounded-md border px-3 py-2 text-left text-xs ${
                      seleccionada
                        ? 'border-[var(--color-acento)] bg-[var(--color-superficie-alt)] font-medium'
                        : 'border-[var(--color-borde)] bg-[var(--color-fondo)]'
                    }`}
                  >
                    <span className="truncate">{etiquetaPieza(pieza, indiceReal)}</span>
                    {pieza.bloqueada && (
                      <span className="ml-2 shrink-0 text-[10px] uppercase">Bloqueada</span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    );
  };

  const renderControlesPieza = (compacto: boolean) => {
    if (!piezaSeleccionada) return null;

    if (compacto) {
      return (
        <div className="flex flex-col gap-2 border-t border-[var(--color-borde)] bg-[var(--color-superficie)] px-3 py-2">
          {piezaSeleccionada.tipo === 'imagen' && !piezaSeleccionada.bloqueada && (
            <button
              type="button"
              onClick={() => inputReemplazarFotoRef.current?.click()}
              className="min-h-[40px] w-full rounded-lg bg-[var(--color-acento)] px-3 text-xs font-medium text-white hover:bg-[var(--color-acento-hover)]"
            >
              Cambiar foto
            </button>
          )}

          {piezaSeleccionada.tipo === 'texto' && !piezaSeleccionada.bloqueada && (
            <input
              aria-label="Editar texto seleccionado"
              type="text"
              value={piezaSeleccionada.contenido}
              onFocus={() => {
                estadoPrevioTextoRef.current = tablero;
              }}
              onChange={(e) =>
                dispatch({
                  tipo: 'ACTUALIZAR_PIEZA',
                  id: piezaSeleccionada.id,
                  cambios: { contenido: e.target.value },
                  registrarHistorial: false,
                })
              }
              onBlur={() => {
                if (estadoPrevioTextoRef.current) {
                  dispatch({
                    tipo: 'CONFIRMAR_HISTORIAL',
                    estadoPrevio: estadoPrevioTextoRef.current,
                  });
                  estadoPrevioTextoRef.current = null;
                }
              }}
              className="w-full rounded-md border border-[var(--color-borde)] bg-[var(--color-fondo)] px-2.5 py-1.5 text-xs"
            />
          )}

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {piezaSeleccionada.tipo === 'imagen' && !piezaSeleccionada.bloqueada && (
              <button
                type="button"
                onClick={() => inputReemplazarFotoRef.current?.click()}
                className="min-h-[36px] shrink-0 rounded-md bg-[var(--color-acento)] px-2.5 text-xs font-medium text-white hover:bg-[var(--color-acento-hover)]"
              >
                Cambiar foto
              </button>
            )}
            <button
              type="button"
              onClick={() => convertirPiezaEnMeta(piezaSeleccionada)}
              className="min-h-[36px] shrink-0 rounded-md border border-[var(--color-borde)] bg-[var(--color-superficie-alt)] px-2.5 text-xs font-medium"
            >
              → Meta
            </button>
            <button
              type="button"
              disabled={piezaSeleccionada.bloqueada}
              onClick={() => dispatch({ tipo: 'ESCALAR_POR_TECLADO', factor: 0.9 })}
              className="min-h-[36px] shrink-0 rounded-md border border-[var(--color-borde)] px-2.5 text-xs disabled:opacity-40"
            >
              − Tam
            </button>
            <button
              type="button"
              disabled={piezaSeleccionada.bloqueada}
              onClick={() => dispatch({ tipo: 'ESCALAR_POR_TECLADO', factor: 1.1 })}
              className="min-h-[36px] shrink-0 rounded-md border border-[var(--color-borde)] px-2.5 text-xs disabled:opacity-40"
            >
              + Tam
            </button>
            <button
              type="button"
              disabled={piezaSeleccionada.bloqueada}
              onClick={() => dispatch({ tipo: 'ROTAR_POR_TECLADO', deltaGrados: -5 })}
              className="min-h-[36px] shrink-0 rounded-md border border-[var(--color-borde)] px-2.5 text-xs disabled:opacity-40"
            >
              ↺ -5°
            </button>
            <button
              type="button"
              disabled={piezaSeleccionada.bloqueada}
              onClick={() => dispatch({ tipo: 'ROTAR_POR_TECLADO', deltaGrados: 5 })}
              className="min-h-[36px] shrink-0 rounded-md border border-[var(--color-borde)] px-2.5 text-xs disabled:opacity-40"
            >
              ↻ +5°
            </button>
            <button
              type="button"
              onClick={() => dispatch({ tipo: 'TRAER_AL_FRENTE', id: piezaSeleccionada.id })}
              className="min-h-[36px] shrink-0 rounded-md border border-[var(--color-borde)] px-2.5 text-xs"
            >
              Al frente
            </button>
            <button
              type="button"
              onClick={() => dispatch({ tipo: 'ENVIAR_ATRAS', id: piezaSeleccionada.id })}
              className="min-h-[36px] shrink-0 rounded-md border border-[var(--color-borde)] px-2.5 text-xs"
            >
              Atrás
            </button>
            <button
              type="button"
              onClick={() => dispatch({ tipo: 'ALTERNAR_BLOQUEO', id: piezaSeleccionada.id })}
              className="min-h-[36px] shrink-0 rounded-md border border-[var(--color-borde)] px-2.5 text-xs"
            >
              {piezaSeleccionada.bloqueada ? 'Desbloquear' : 'Bloquear'}
            </button>
            <button
              type="button"
              onClick={() =>
                dispatch({
                  tipo: 'DUPLICAR_PIEZA',
                  id: piezaSeleccionada.id,
                  nuevoId: crearIdUnico('copia'),
                })
              }
              className="min-h-[36px] shrink-0 rounded-md border border-[var(--color-borde)] px-2.5 text-xs"
            >
              Duplicar
            </button>
            <button
              type="button"
              disabled={piezaSeleccionada.bloqueada}
              onClick={() => {
                dispatch({ tipo: 'ELIMINAR_PIEZA', id: piezaSeleccionada.id });
                setAnuncio('Pieza eliminada.');
                lienzoRef.current?.focus();
              }}
              className="min-h-[36px] shrink-0 rounded-md border border-[var(--color-acento)] px-2.5 text-xs text-[var(--color-acento)] disabled:opacity-40"
            >
              Eliminar
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="flex flex-col gap-3 border-t border-[var(--color-borde)] pt-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-medium tracking-wider text-[var(--color-tinta-suave)] uppercase">
            Pieza seleccionada
          </h2>
          <button
            type="button"
            onClick={() => dispatch({ tipo: 'ALTERNAR_BLOQUEO', id: piezaSeleccionada.id })}
            className="rounded border border-[var(--color-borde)] px-2 py-1 text-xs"
          >
            {piezaSeleccionada.bloqueada ? 'Desbloquear' : 'Bloquear'}
          </button>
        </div>

        {piezaSeleccionada.tipo === 'imagen' && !piezaSeleccionada.bloqueada && (
          <button
            type="button"
            onClick={() => inputReemplazarFotoRef.current?.click()}
            className="min-h-[40px] w-full rounded-lg bg-[var(--color-acento)] px-3 text-xs font-medium text-white hover:bg-[var(--color-acento-hover)]"
          >
            Cambiar foto
          </button>
        )}

        {piezaSeleccionada.tipo === 'texto' && !piezaSeleccionada.bloqueada && (
          <div>
            <label
              htmlFor="editar-texto-activo"
              className="block text-xs text-[var(--color-tinta-suave)]"
            >
              Texto
            </label>
            <input
              id="editar-texto-activo"
              type="text"
              value={piezaSeleccionada.contenido}
              onFocus={() => {
                estadoPrevioTextoRef.current = tablero;
              }}
              onChange={(e) =>
                dispatch({
                  tipo: 'ACTUALIZAR_PIEZA',
                  id: piezaSeleccionada.id,
                  cambios: { contenido: e.target.value },
                  registrarHistorial: false,
                })
              }
              onBlur={() => {
                if (estadoPrevioTextoRef.current) {
                  dispatch({
                    tipo: 'CONFIRMAR_HISTORIAL',
                    estadoPrevio: estadoPrevioTextoRef.current,
                  });
                  estadoPrevioTextoRef.current = null;
                }
              }}
              className="mt-1 w-full rounded-md border border-[var(--color-borde)] bg-[var(--color-fondo)] px-2.5 py-2 text-sm"
            />
          </div>
        )}

        <div className="grid grid-cols-4 gap-1.5">
          <button
            type="button"
            disabled={piezaSeleccionada.bloqueada}
            onClick={() =>
              dispatch({ tipo: 'MOVER_POR_TECLADO', direccion: 'izquierda', rapido: false })
            }
            aria-label="Mover a la izquierda"
            className="min-h-[40px] rounded border border-[var(--color-borde)] py-1.5 text-sm disabled:opacity-40"
          >
            ←
          </button>
          <button
            type="button"
            disabled={piezaSeleccionada.bloqueada}
            onClick={() =>
              dispatch({ tipo: 'MOVER_POR_TECLADO', direccion: 'arriba', rapido: false })
            }
            aria-label="Mover arriba"
            className="min-h-[40px] rounded border border-[var(--color-borde)] py-1.5 text-sm disabled:opacity-40"
          >
            ↑
          </button>
          <button
            type="button"
            disabled={piezaSeleccionada.bloqueada}
            onClick={() =>
              dispatch({ tipo: 'MOVER_POR_TECLADO', direccion: 'abajo', rapido: false })
            }
            aria-label="Mover abajo"
            className="min-h-[40px] rounded border border-[var(--color-borde)] py-1.5 text-sm disabled:opacity-40"
          >
            ↓
          </button>
          <button
            type="button"
            disabled={piezaSeleccionada.bloqueada}
            onClick={() =>
              dispatch({ tipo: 'MOVER_POR_TECLADO', direccion: 'derecha', rapido: false })
            }
            aria-label="Mover a la derecha"
            className="min-h-[40px] rounded border border-[var(--color-borde)] py-1.5 text-sm disabled:opacity-40"
          >
            →
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={piezaSeleccionada.bloqueada}
            onClick={() => dispatch({ tipo: 'ESCALAR_POR_TECLADO', factor: 0.9 })}
            className="min-h-[40px] rounded border border-[var(--color-borde)] py-1.5 text-xs disabled:opacity-40"
          >
            Más pequeña (−)
          </button>
          <button
            type="button"
            disabled={piezaSeleccionada.bloqueada}
            onClick={() => dispatch({ tipo: 'ESCALAR_POR_TECLADO', factor: 1.1 })}
            className="min-h-[40px] rounded border border-[var(--color-borde)] py-1.5 text-xs disabled:opacity-40"
          >
            Más grande (+)
          </button>
          <button
            type="button"
            disabled={piezaSeleccionada.bloqueada}
            onClick={() => dispatch({ tipo: 'ROTAR_POR_TECLADO', deltaGrados: -5 })}
            className="min-h-[40px] rounded border border-[var(--color-borde)] py-1.5 text-xs disabled:opacity-40"
          >
            Rotar -5°
          </button>
          <button
            type="button"
            disabled={piezaSeleccionada.bloqueada}
            onClick={() => dispatch({ tipo: 'ROTAR_POR_TECLADO', deltaGrados: 5 })}
            className="min-h-[40px] rounded border border-[var(--color-borde)] py-1.5 text-xs disabled:opacity-40"
          >
            Rotar +5°
          </button>
          <button
            type="button"
            onClick={() => dispatch({ tipo: 'TRAER_AL_FRENTE', id: piezaSeleccionada.id })}
            className="min-h-[40px] rounded border border-[var(--color-borde)] py-1.5 text-xs"
          >
            Traer al frente
          </button>
          <button
            type="button"
            onClick={() => dispatch({ tipo: 'ENVIAR_ATRAS', id: piezaSeleccionada.id })}
            className="min-h-[40px] rounded border border-[var(--color-borde)] py-1.5 text-xs"
          >
            Enviar atrás
          </button>
          <button
            type="button"
            onClick={() =>
              dispatch({
                tipo: 'DUPLICAR_PIEZA',
                id: piezaSeleccionada.id,
                nuevoId: crearIdUnico('copia'),
              })
            }
            className="min-h-[40px] rounded border border-[var(--color-borde)] py-1.5 text-xs"
          >
            Duplicar
          </button>
          <button
            type="button"
            onClick={() => convertirPiezaEnMeta(piezaSeleccionada)}
            className="col-span-2 min-h-[40px] rounded border border-[var(--color-borde)] bg-[var(--color-superficie-alt)] py-1.5 text-xs font-medium"
          >
            Convertir en meta del planificador
          </button>
          <button
            type="button"
            disabled={piezaSeleccionada.bloqueada}
            onClick={() => {
              dispatch({ tipo: 'ELIMINAR_PIEZA', id: piezaSeleccionada.id });
              setAnuncio('Pieza eliminada.');
              lienzoRef.current?.focus();
            }}
            className="col-span-2 min-h-[40px] rounded border border-[var(--color-acento)] py-1.5 text-xs text-[var(--color-acento)] disabled:opacity-40"
          >
            Eliminar
          </button>
        </div>
      </div>
    );
  };

  return (
    <div
      className="flex h-[100dvh] w-full flex-col overflow-hidden lg:h-auto lg:gap-4 lg:overflow-visible lg:pb-8"
      onDragOver={(e) => {
        e.preventDefault();
        if (modoVista === 'tablero') setArrastrandoArchivo(true);
      }}
      onDragLeave={() => setArrastrandoArchivo(false)}
      onDrop={(e) => {
        e.preventDefault();
        setArrastrandoArchivo(false);
        if (modoVista === 'tablero' && e.dataTransfer.files.length > 0) {
          void importarArchivos(e.dataTransfer.files);
        }
      }}
    >
      {/* Inputs ocultos compartidos por móvil y escritorio */}
      <input
        ref={inputReemplazarFotoRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif"
        tabIndex={-1}
        aria-hidden="true"
        className="hidden"
        onChange={(e) => {
          const archivo = e.target.files?.[0];
          void reemplazarFotoSeleccionada(archivo);
          e.currentTarget.value = '';
        }}
      />
      <input
        ref={inputFotoRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif"
        multiple
        tabIndex={-1}
        aria-hidden="true"
        className="sr-only"
        onChange={(e) => {
          if (e.target.files) {
            void importarArchivos(e.target.files);
            e.target.value = '';
          }
        }}
      />
      <input
        ref={inputProyectoRef}
        type="file"
        accept=".visionboard.json,application/json"
        tabIndex={-1}
        aria-hidden="true"
        className="sr-only"
        onChange={(e) => {
          const archivo = e.target.files?.[0];
          if (archivo) {
            void manejarImportarProyecto(archivo);
            e.target.value = '';
          }
        }}
      />

      <div className="sr-only" role="status" aria-live="polite">
        {anuncio}
      </div>

      {/* Barra superior compacta en móvil (2 filas limpias), 1 fila en escritorio */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--color-borde)] bg-[var(--color-superficie)] px-3 py-2 lg:flex-nowrap lg:rounded-xl lg:border lg:px-4 lg:py-3 lg:shadow-xs">
        <div className="min-w-0">
          <h1 className="truncate font-[family-name:var(--font-serif-editorial)] text-base leading-tight lg:text-2xl">
            Tu vision board
          </h1>
          <p className="hidden text-xs text-[var(--color-tinta-suave)] lg:block">
            {estadoGuardado === 'error'
              ? 'Sin guardado automático (modo privado o sin espacio)'
              : 'Guardado en este dispositivo · tus fotos nunca salen de aquí'}{' '}
            · {formato.ancho} × {formato.alto}
          </p>
        </div>

        <div
          role="group"
          aria-label="Cambiar entre tablero y planificador"
          className="order-last grid w-full grid-cols-2 rounded-lg bg-[var(--color-superficie-alt)] p-0.5 lg:order-none lg:inline-flex lg:w-auto lg:shrink-0"
        >
          <button
            type="button"
            aria-pressed={modoVista === 'tablero'}
            onClick={() => setModoVista('tablero')}
            className={`min-h-[36px] rounded-md px-2.5 text-xs font-medium ${
              modoVista === 'tablero'
                ? 'bg-[var(--color-superficie)] text-[var(--color-tinta)] shadow-xs'
                : 'text-[var(--color-tinta-suave)]'
            }`}
          >
            Tablero
          </button>
          <button
            type="button"
            aria-pressed={modoVista === 'planificador'}
            onClick={() => setModoVista('planificador')}
            className={`min-h-[36px] rounded-md px-2.5 text-xs font-medium ${
              modoVista === 'planificador'
                ? 'bg-[var(--color-superficie)] text-[var(--color-tinta)] shadow-xs'
                : 'text-[var(--color-tinta-suave)]'
            }`}
          >
            Plan 12 meses ({planAnual.metas.length})
          </button>
        </div>

        {modoVista === 'tablero' && (
          <div className="flex shrink-0 items-center gap-1.5 lg:gap-2">
            <button
              type="button"
              onClick={() => setModalAsistenteAbierto(true)}
              className="min-h-[36px] rounded-md border border-[var(--color-acento)]/50 bg-[var(--color-fondo)] px-2.5 text-xs font-medium text-[var(--color-acento)] lg:px-3 lg:text-sm"
            >
              Montar
            </button>
            <button
              type="button"
              aria-pressed={panelMovilAbierto === 'proyecto'}
              onClick={() => alternarPanelMovil('proyecto')}
              className="min-h-[36px] rounded-md border border-[var(--color-borde)] bg-[var(--color-fondo)] px-2.5 text-xs lg:hidden"
            >
              Copia
            </button>
            <button
              type="button"
              disabled={estado.pasado.length === 0}
              onClick={() => {
                dispatch({ tipo: 'DESHACER' });
                setAnuncio('Cambio deshecho.');
              }}
              aria-label="Deshacer"
              className="min-h-[36px] rounded-md border border-[var(--color-borde)] bg-[var(--color-fondo)] px-2.5 text-xs disabled:opacity-40 lg:px-3 lg:text-sm"
            >
              ↶ <span className="hidden sm:inline">Deshacer</span>
            </button>
            <button
              type="button"
              disabled={estado.futuro.length === 0}
              onClick={() => {
                dispatch({ tipo: 'REHACER' });
                setAnuncio('Cambio rehecho.');
              }}
              aria-label="Rehacer"
              className="min-h-[36px] rounded-md border border-[var(--color-borde)] bg-[var(--color-fondo)] px-2.5 text-xs disabled:opacity-40 lg:px-3 lg:text-sm"
            >
              ↷ <span className="hidden sm:inline">Rehacer</span>
            </button>
            <button
              type="button"
              disabled={tablero.piezas.length === 0}
              onClick={() => {
                dispatch({ tipo: 'RECOMPONER' });
                setAnuncio('Piezas reorganizadas con composición automática.');
              }}
              className="hidden min-h-[36px] rounded-md border border-[var(--color-borde)] bg-[var(--color-fondo)] px-2.5 text-xs font-medium disabled:opacity-40 sm:inline-flex sm:items-center lg:px-3 lg:text-sm"
            >
              Recomponer
            </button>
            <button
              ref={botonExportarRef}
              type="button"
              onClick={() => {
                setPasoDescargaHecho(true);
                setModalExportarAbierto(true);
              }}
              className="min-h-[36px] rounded-md bg-[var(--color-acento)] px-3 text-xs font-medium text-white hover:bg-[var(--color-acento-hover)] lg:px-3.5 lg:text-sm"
            >
              Exportar
            </button>
          </div>
        )}
      </header>

      {propuestaPendiente && (
        <div
          role="region"
          aria-label="Confirmar plantilla sugerida"
          className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--color-borde)] bg-[var(--color-superficie-alt)] px-3 py-2 text-xs lg:rounded-lg lg:border lg:px-4"
        >
          <p className="text-[var(--color-tinta)]">
            Tienes un tablero guardado. ¿Quieres seguir con el tuyo o empezar de nuevo con esta
            plantilla?
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setPropuestaPendiente(false);
                if (typeof window !== 'undefined') {
                  window.history.replaceState({}, '', '/crear');
                }
                setAnuncio('Sigues editando tu tablero guardado.');
              }}
              className="min-h-[32px] rounded-md border border-[var(--color-borde)] bg-[var(--color-superficie)] px-2.5 font-medium text-[var(--color-tinta)]"
            >
              Seguir con el mío
            </button>
            <button
              type="button"
              onClick={() => {
                const plantillaNueva =
                  paramsInicialesRef.current?.plantillaId ?? PLANTILLAS_APROBADAS[0]!.id;
                const areaNueva = paramsInicialesRef.current?.area ?? areaActiva;
                const nuevo = crearEstadoInicial({
                  plantillaId: plantillaNueva,
                  formatoId: tablero.formatoId,
                  piezas: crearPiezasEjemplo({
                    area: areaNueva,
                    plantillaId: plantillaNueva,
                    formatoId: tablero.formatoId,
                  }),
                }).presente;
                dispatch({ tipo: 'REEMPLAZAR_TABLERO', tablero: nuevo });
                setAreaActiva(areaNueva);
                setPropuestaPendiente(false);
                setOnboardingVisible(true);
                if (typeof window !== 'undefined') {
                  window.history.replaceState({}, '', '/crear');
                }
                setAnuncio(
                  'Tablero nuevo precargado con la plantilla elegida. Puedes deshacer con ↶ si quieres volver al anterior.',
                );
              }}
              className="min-h-[32px] rounded-md bg-[var(--color-acento)] px-2.5 font-medium text-white hover:bg-[var(--color-acento-hover)]"
            >
              Empezar con esta plantilla
            </button>
          </div>
        </div>
      )}

      {modoVista === 'tablero' &&
        onboardingVisible &&
        !(pasoFotoHecho && pasoFraseHecho && pasoDescargaHecho) && (
          <div
            role="region"
            aria-label="Pasos rápidos"
            className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--color-borde)] bg-[var(--color-fondo)] px-3 py-1.5 text-[11px] text-[var(--color-tinta-suave)] lg:rounded-lg lg:border lg:px-4 lg:text-xs"
          >
            <ol className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <li
                className={
                  pasoFotoHecho
                    ? 'text-[var(--color-tinta)] line-through'
                    : 'font-medium text-[var(--color-tinta)]'
                }
              >
                {pasoFotoHecho ? '✓' : '1.'} Cambia fotos
              </li>
              <li aria-hidden="true">→</li>
              <li className={pasoFraseHecho ? 'text-[var(--color-tinta)] line-through' : ''}>
                {pasoFraseHecho ? '✓' : '2.'} Elige frase
              </li>
              <li aria-hidden="true">→</li>
              <li className={pasoDescargaHecho ? 'text-[var(--color-tinta)] line-through' : ''}>
                {pasoDescargaHecho ? '✓' : '3.'} Descarga
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setOnboardingVisible(false)}
              aria-label="Ocultar guía rápida"
              className="inline-flex min-h-[32px] min-w-[32px] items-center justify-center rounded text-[var(--color-tinta-suave)] hover:text-[var(--color-tinta)]"
            >
              ✕
            </button>
          </div>
        )}

      {(mensajeError || estadoGuardado === 'error') && (
        <div
          role="alert"
          className="shrink-0 border-b border-[var(--color-acento)] bg-[var(--color-superficie)] px-3 py-2 text-xs text-[var(--color-acento)] lg:rounded-lg lg:border lg:px-4 lg:text-sm"
        >
          {mensajeError ??
            'No se pudo guardar automáticamente en este navegador (modo privado o sin espacio). Puedes descargar una copia en Copia.'}
        </div>
      )}

      {/* Cuerpo principal: Planificador de 12 meses o Editor del tablero */}
      {modoVista === 'planificador' ? (
        <PlanificadorAnual
          plan={planAnual}
          mesActivo={mesActivoPlan}
          paleta={paleta}
          urlsImagenes={urlsImagenesCompletas}
          idsImagenesActivasTablero={tablero.piezas
            .filter((p): p is Extract<Pieza, { tipo: 'imagen' }> => p.tipo === 'imagen')
            .map((p) => p.imagenId)}
          onCambiarMesActivo={setMesActivoPlan}
          onAnadirMeta={(titulo, mes, area) => {
            setPlanAnual((prev) =>
              anadirMeta(prev, { id: crearIdUnico('meta'), titulo, mes, area }),
            );
            registrarEvento({
              tipo: 'meta_creada',
              origen: 'manual',
              ...(utmInicialRef.current ? { utm: utmInicialRef.current } : {}),
            });
            setAnuncio(`Meta añadida en ${MESES_ANO[mes - 1]?.nombre}.`);
          }}
          onMoverMeta={(metaId, mesDestino) =>
            setPlanAnual((prev) => moverMetaAMes(prev, metaId, mesDestino))
          }
          onAlternarCompletada={(metaId) =>
            setPlanAnual((prev) => alternarCompletada(prev, metaId))
          }
          onEliminarMeta={(metaId) => {
            setPlanAnual((prev) => eliminarMeta(prev, metaId));
            setAnuncio('Meta eliminada del planificador.');
          }}
          onAnunciar={setAnuncio}
        />
      ) : (
        <div className="flex min-h-0 flex-1 flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-6">
          {/* Área del lienzo: ocupa todo el espacio libre sobre el dock/sheet en móvil */}
          <section
            ref={lienzoRef}
            aria-label="Lienzo del vision board"
            aria-describedby="ayuda-lienzo"
            tabIndex={0}
            onKeyDown={manejarTecladoLienzo}
            className={`flex min-h-0 flex-1 flex-col items-center justify-center bg-[var(--color-superficie-alt)] p-3 transition-colors lg:h-[680px] lg:rounded-2xl lg:border lg:p-6 ${
              arrastrandoArchivo
                ? 'border-2 border-dashed border-[var(--color-acento)]'
                : 'lg:border-[var(--color-borde)]'
            }`}
          >
            <div className="min-h-0 w-full flex-1">
              <LienzoKonva
                tablero={tablero}
                formato={formato}
                plantilla={plantilla}
                paleta={paleta}
                seleccionId={estado.seleccionId}
                urlsImagenes={urlsImagenesCompletas}
                mostrarRelojGuia={tablero.mantenerZonaReloj}
                onSeleccionar={(id) => dispatch({ tipo: 'SELECCIONAR_PIEZA', id })}
                onTransformar={(id, cambios, registrarHistorial) =>
                  dispatch(
                    registrarHistorial === undefined
                      ? { tipo: 'ACTUALIZAR_PIEZA', id, cambios }
                      : { tipo: 'ACTUALIZAR_PIEZA', id, cambios, registrarHistorial },
                  )
                }
                onConfirmarHistorial={(estadoPrevio) =>
                  dispatch({ tipo: 'CONFIRMAR_HISTORIAL', estadoPrevio })
                }
              />
            </div>

            <p
              id="ayuda-lienzo"
              className="sr-only lg:not-sr-only lg:mt-3 lg:text-center lg:text-xs lg:text-[var(--color-tinta-suave)]"
            >
              {tablero.piezas.length === 0
                ? 'Añade fotos o frases desde el panel (o arrastra y pega fotos aquí).'
                : 'Arrastra, pellizca o usa teclado en el lienzo: flechas para mover, + y - para tamaño, Escape para soltar.'}
            </p>
          </section>

          {/* Barra contextual compacta de pieza seleccionada en móvil (encima del dock) */}
          <div className="shrink-0 lg:hidden">{renderControlesPieza(true)}</div>

          {/* Sheet compacto desplegable en móvil: deja el lienzo entero visible arriba */}
          {panelMovilAbierto && (
            <section
              aria-label={`Panel de ${panelMovilAbierto}`}
              className="max-h-[38dvh] shrink-0 overflow-y-auto border-t border-[var(--color-borde)] bg-[var(--color-superficie)] px-3 py-3 lg:hidden"
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-medium tracking-wider text-[var(--color-tinta-suave)] uppercase">
                  {panelMovilAbierto === 'texto'
                    ? 'Añadir texto'
                    : panelMovilAbierto === 'estilo'
                      ? 'Estilo y plantilla'
                      : panelMovilAbierto === 'proyecto'
                        ? 'Copia y datos locales'
                        : `Capas (${tablero.piezas.length})`}
                </span>
                <button
                  type="button"
                  onClick={() => setPanelMovilAbierto(null)}
                  className="rounded px-2 py-0.5 text-xs text-[var(--color-tinta-suave)]"
                >
                  Cerrar ✕
                </button>
              </div>
              {renderContenidoSeccion(panelMovilAbierto, true)}
            </section>
          )}

          {/* Dock inferior fijo solo en móvil */}
          <nav
            aria-label="Acciones rápidas"
            className="grid shrink-0 grid-cols-4 gap-1 border-t border-[var(--color-borde)] bg-[var(--color-superficie)] px-2 py-2 lg:hidden"
          >
            <button
              type="button"
              onClick={() => inputFotoRef.current?.click()}
              className="min-h-[44px] rounded-lg bg-[var(--color-acento)] px-2 text-xs font-medium text-white"
            >
              + Foto
            </button>
            <button
              type="button"
              aria-pressed={panelMovilAbierto === 'texto'}
              onClick={() => alternarPanelMovil('texto')}
              className={`min-h-[44px] rounded-lg border px-2 text-xs font-medium ${
                panelMovilAbierto === 'texto'
                  ? 'border-[var(--color-acento)] bg-[var(--color-superficie-alt)] text-[var(--color-tinta)]'
                  : 'border-[var(--color-borde)] bg-[var(--color-fondo)] text-[var(--color-tinta)]'
              }`}
            >
              + Texto
            </button>
            <button
              type="button"
              aria-pressed={panelMovilAbierto === 'estilo'}
              onClick={() => alternarPanelMovil('estilo')}
              className={`min-h-[44px] rounded-lg border px-2 text-xs font-medium ${
                panelMovilAbierto === 'estilo'
                  ? 'border-[var(--color-acento)] bg-[var(--color-superficie-alt)] text-[var(--color-tinta)]'
                  : 'border-[var(--color-borde)] bg-[var(--color-fondo)] text-[var(--color-tinta)]'
              }`}
            >
              Estilo
            </button>
            <button
              type="button"
              aria-pressed={panelMovilAbierto === 'capas'}
              onClick={() => alternarPanelMovil('capas')}
              className={`min-h-[44px] rounded-lg border px-2 text-xs font-medium ${
                panelMovilAbierto === 'capas'
                  ? 'border-[var(--color-acento)] bg-[var(--color-superficie-alt)] text-[var(--color-tinta)]'
                  : 'border-[var(--color-borde)] bg-[var(--color-fondo)] text-[var(--color-tinta)]'
              }`}
            >
              Capas ({tablero.piezas.length})
            </button>
          </nav>

          {/* Panel lateral completo solo en escritorio */}
          <aside
            aria-label="Herramientas del editor"
            className="hidden flex-col gap-4 rounded-2xl border border-[var(--color-borde)] bg-[var(--color-superficie)] p-4 shadow-xs lg:flex"
          >
            <button
              type="button"
              onClick={() => inputFotoRef.current?.click()}
              className="w-full rounded-lg bg-[var(--color-acento)] px-4 py-2.5 text-sm font-medium text-white hover:bg-[var(--color-acento-hover)]"
            >
              + Elegir fotos del dispositivo
            </button>
            <button
              type="button"
              onClick={() => setModalAsistenteAbierto(true)}
              className="w-full rounded-lg border border-[var(--color-acento)]/50 bg-[var(--color-fondo)] px-4 py-2 text-xs font-medium text-[var(--color-acento)] hover:bg-[var(--color-superficie-alt)]"
            >
              Montar tablero con mis fotos
            </button>

            <div
              role="group"
              aria-label="Secciones del editor"
              className="grid grid-cols-4 gap-1 rounded-lg bg-[var(--color-superficie-alt)] p-1"
            >
              {(
                [
                  ['texto', 'Texto'],
                  ['estilo', 'Estilo'],
                  ['capas', `Capas (${tablero.piezas.length})`],
                  ['proyecto', 'Copia'],
                ] as const
              ).map(([id, etiqueta]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={seccionEscritorio === id}
                  onClick={() => {
                    setSeccionEscritorio(id);
                    setConfirmandoBorrado(false);
                  }}
                  className={`min-h-[38px] rounded-md px-1.5 py-1.5 text-xs font-medium transition-colors ${
                    seccionEscritorio === id
                      ? 'bg-[var(--color-superficie)] text-[var(--color-tinta)] shadow-xs'
                      : 'text-[var(--color-tinta-suave)]'
                  }`}
                >
                  {etiqueta}
                </button>
              ))}
            </div>

            {renderContenidoSeccion(seccionEscritorio, false)}
            {renderControlesPieza(false)}
          </aside>
        </div>
      )}

      <ModalAsistente
        abierto={modalAsistenteAbierto}
        fotosActuales={tablero.piezas
          .filter((p): p is Extract<Pieza, { tipo: 'imagen' }> => p.tipo === 'imagen')
          .map((p): FotoLocalEntrada => ({
            imagenId: p.imagenId,
            textoAlternativo: p.textoAlternativo,
            ancho: p.ancho,
            alto: p.alto,
          }))}
        utm={utmInicialRef.current}
        onAnadirFotos={importarArchivos}
        onAplicarPropuesta={(
          propuesta: PropuestaComposicion,
          incluirMetasPlan: boolean,
          variacion: number,
        ) => {
          const fotos = tablero.piezas
            .filter((p): p is Extract<Pieza, { tipo: 'imagen' }> => p.tipo === 'imagen')
            .map((p): FotoLocalEntrada => ({
              imagenId: p.imagenId,
              textoAlternativo: p.textoAlternativo,
              ancho: p.ancho,
              alto: p.alto,
            }));
          const piezasCompuestas = aplicarPropuestaAPiezas(
            propuesta,
            fotos,
            formato,
            tablero.mantenerZonaReloj,
            variacion,
          );
          const nuevoTablero = crearEstadoInicial({
            plantillaId: propuesta.plantillaId,
            formatoId: tablero.formatoId,
            piezas: piezasCompuestas,
          }).presente;
          dispatch({ tipo: 'REEMPLAZAR_TABLERO', tablero: nuevoTablero });
          setAreaActiva(propuesta.area);
          setPasoFraseHecho(true);

          if (incluirMetasPlan && propuesta.metasPlan.length > 0) {
            setPlanAnual((prev) => {
              let actualizado = prev;
              for (const meta of propuesta.metasPlan) {
                actualizado = anadirMeta(actualizado, {
                  id: crearIdUnico('meta'),
                  titulo: meta.titulo,
                  mes: meta.mes,
                  area: meta.area,
                });
              }
              return actualizado;
            });
          }

          setModalAsistenteAbierto(false);
          setAnuncio(
            'Tablero montado con tus fotos y frases editables. Puedes deshacer con ↶ si prefieres el anterior.',
          );
        }}
        onCerrar={() => setModalAsistenteAbierto(false)}
      />

      <ModalExportacion
        abierto={modalExportarAbierto}
        tablero={tablero}
        formatoOrigen={formato}
        plantilla={plantilla}
        paleta={paleta}
        urlsImagenes={urlsImagenesCompletas}
        utm={utmInicialRef.current}
        onNuevoTablero={() => {
          const nuevo = crearEstadoInicial({
            plantillaId: tablero.plantillaId,
            formatoId: tablero.formatoId,
            piezas: crearPiezasEjemplo({
              area: areaActiva,
              plantillaId: tablero.plantillaId,
              formatoId: tablero.formatoId,
            }),
          }).presente;
          dispatch({ tipo: 'REEMPLAZAR_TABLERO', tablero: nuevo });
          setModalExportarAbierto(false);
          setAnuncio(
            'Nuevo tablero de ejemplo listo para editar. Puedes deshacer con ↶ si quieres recuperar el anterior.',
          );
        }}
        onCerrar={() => {
          setModalExportarAbierto(false);
          botonExportarRef.current?.focus();
        }}
        onAnunciar={setAnuncio}
      />
    </div>
  );
}
