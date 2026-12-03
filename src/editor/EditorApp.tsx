import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import {
  AREAS_VIDA,
  FRASES_POR_AREA,
  obtenerPaletaPorId,
  obtenerPlantillaPorId,
  PLANTILLAS_APROBADAS,
} from './composicion/plantillas';
import type { AreaVida, Pieza } from './composicion/tipos';
import { obtenerFormatoPorId } from './exportacion/formatos';
import { calcularZonaSegura } from './exportacion/zonaSegura';
import { crearEstadoInicial, reducerEditor } from './lienzo/estadoEditor';
import { LienzoKonva } from './lienzo/LienzoKonva';
import { procesarArchivoImagenLocal } from './lienzo/procesarImagen';

type PestanaPanel = 'anadir' | 'estilo' | 'capas';

function crearIdUnico(prefijo: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefijo}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefijo}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
}

/**
 * Isla React principal del editor (/crear).
 *
 * Estructura mobile-first: barra superior compacta, lienzo Konva en el centro
 * y panel de herramientas/capas 100 % accesible por teclado en el DOM.
 * Todas las fotos importadas se procesan en local (sin EXIF) y nunca salen
 * del navegador.
 */
export function EditorApp() {
  const [estado, dispatch] = useReducer(reducerEditor, undefined, () => crearEstadoInicial());
  const [pestana, setPestana] = useState<PestanaPanel>('anadir');
  const [areaActiva, setAreaActiva] = useState<AreaVida>('viajes');
  const [textoNuevo, setTextoNuevo] = useState('');
  const [urlsImagenes, setUrlsImagenes] = useState<Record<string, string>>({});
  const [anuncio, setAnuncio] = useState('');
  const [errorImagen, setErrorImagen] = useState<string | null>(null);
  const [arrastrandoArchivo, setArrastrandoArchivo] = useState(false);

  const inputFotoRef = useRef<HTMLInputElement | null>(null);
  const lienzoRef = useRef<HTMLElement | null>(null);
  const estadoPrevioTextoRef = useRef<typeof tablero | null>(null);
  const urlsRef = useRef<Record<string, string>>({});
  urlsRef.current = urlsImagenes;

  // Revoca los ObjectURLs locales al desmontar el editor para evitar fugas de memoria.
  useEffect(() => {
    return () => {
      for (const url of Object.values(urlsRef.current)) {
        URL.revokeObjectURL(url);
      }
    };
  }, []);

  const tablero = estado.presente;
  const formato = obtenerFormatoPorId(tablero.formatoId)!;
  const plantilla = obtenerPlantillaPorId(tablero.plantillaId)!;
  const paleta = obtenerPaletaPorId(tablero.paletaId)!;
  const piezaSeleccionada = tablero.piezas.find((p) => p.id === estado.seleccionId) ?? null;

  const { areaUtil } = calcularZonaSegura(formato, {
    mantenerZonaReloj: tablero.mantenerZonaReloj,
  });

  const importarArchivos = useCallback(
    async (archivos: FileList | readonly File[]) => {
      setErrorImagen(null);
      const lista = Array.from(archivos);
      if (lista.length === 0) return;

      let importadas = 0;
      for (const archivo of lista) {
        try {
          const imagenId = crearIdUnico('img');
          const procesada = await procesarArchivoImagenLocal(archivo, imagenId);
          setUrlsImagenes((prev) => ({ ...prev, [imagenId]: procesada.objectUrl }));

          const anchoBase = Math.round(areaUtil.ancho * 0.48);
          const altoBase = Math.round(
            anchoBase * Math.min(1.4, Math.max(0.65, procesada.alto / procesada.ancho)),
          );
          const desplazamiento = (tablero.piezas.length + importadas) * 28;

          dispatch({
            tipo: 'ANADIR_PIEZA',
            pieza: {
              id: crearIdUnico('pieza'),
              tipo: 'imagen',
              imagenId,
              textoAlternativo: procesada.nombreBase,
              ajuste: 'cubrir',
              pie: procesada.nombreBase.slice(0, 24),
              x: Math.min(
                areaUtil.x + desplazamiento,
                areaUtil.x + Math.max(0, areaUtil.ancho - anchoBase),
              ),
              y: Math.min(
                areaUtil.y + desplazamiento,
                areaUtil.y + Math.max(0, areaUtil.alto - altoBase),
              ),
              ancho: anchoBase,
              alto: altoBase,
              rotacion: 0,
              bloqueada: false,
            },
          });
          importadas += 1;
        } catch (err) {
          setErrorImagen(err instanceof Error ? err.message : 'No se pudo procesar la foto.');
        }
      }

      if (importadas > 0) {
        setAnuncio(
          importadas === 1
            ? 'Foto añadida al tablero en local.'
            : `${importadas} fotos añadidas al tablero en local.`,
        );
      }
    },
    [areaUtil, tablero.piezas.length],
  );

  // Pegar fotos desde el portapapeles y atajos globales de deshacer/rehacer.
  useEffect(() => {
    const manejarPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.files;
      if (items && items.length > 0) {
        void importarArchivos(items);
      }
    };

    const manejarTecladoGlobal = (e: KeyboardEvent) => {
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
  }, [importarArchivos]);

  const anadirTexto = (contenido: string, variante: 'titulo' | 'cita' | 'etiqueta' = 'cita') => {
    const limpio = contenido.trim();
    if (!limpio) return;
    const ancho = Math.round(areaUtil.ancho * 0.78);
    const alto = variante === 'titulo' ? 150 : 130;
    dispatch({
      tipo: 'ANADIR_PIEZA',
      pieza: {
        id: crearIdUnico('texto'),
        tipo: 'texto',
        contenido: limpio,
        variante,
        x: areaUtil.x + Math.round((areaUtil.ancho - ancho) / 2),
        y: areaUtil.y + Math.round(areaUtil.alto * 0.35),
        ancho,
        alto,
        rotacion: 0,
        bloqueada: false,
      },
    });
    setTextoNuevo('');
    setAnuncio(`Texto añadido: ${limpio}`);
  };

  const anadirForma = (forma: 'rectangulo' | 'circulo' | 'linea') => {
    const ancho = forma === 'linea' ? Math.round(areaUtil.ancho * 0.7) : 220;
    const alto = forma === 'linea' ? 32 : 220;
    dispatch({
      tipo: 'ANADIR_PIEZA',
      pieza: {
        id: crearIdUnico('forma'),
        tipo: 'forma',
        forma,
        relleno: paleta.acento,
        x: areaUtil.x + Math.round((areaUtil.ancho - ancho) / 2),
        y: areaUtil.y + Math.round(areaUtil.alto * 0.25),
        ancho,
        alto,
        rotacion: 0,
        bloqueada: false,
      },
    });
    setAnuncio(`Forma añadida: ${forma}.`);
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

  return (
    <div
      className="mx-auto flex w-full max-w-6xl flex-col gap-4 pb-8"
      onDragOver={(e) => {
        e.preventDefault();
        setArrastrandoArchivo(true);
      }}
      onDragLeave={() => setArrastrandoArchivo(false)}
      onDrop={(e) => {
        e.preventDefault();
        setArrastrandoArchivo(false);
        if (e.dataTransfer.files.length > 0) {
          void importarArchivos(e.dataTransfer.files);
        }
      }}
    >
      {/* Región accesible para anunciar acciones a lectores de pantalla */}
      <div className="sr-only" role="status" aria-live="polite">
        {anuncio}
      </div>

      {/* Barra superior del editor */}
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-borde)] bg-[var(--color-superficie)] px-4 py-3 shadow-xs">
        <div>
          <h1 className="font-[family-name:var(--font-serif-editorial)] text-xl leading-tight sm:text-2xl">
            Tu vision board
          </h1>
          <p className="text-xs text-[var(--color-tinta-suave)]">
            Tus fotos no salen de este dispositivo · {formato.ancho} × {formato.alto}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={estado.pasado.length === 0}
            onClick={() => {
              dispatch({ tipo: 'DESHACER' });
              setAnuncio('Cambio deshecho.');
            }}
            className="rounded-md border border-[var(--color-borde)] bg-[var(--color-fondo)] px-3 py-1.5 text-sm disabled:opacity-40"
          >
            Deshacer
          </button>
          <button
            type="button"
            disabled={estado.futuro.length === 0}
            onClick={() => {
              dispatch({ tipo: 'REHACER' });
              setAnuncio('Cambio rehecho.');
            }}
            className="rounded-md border border-[var(--color-borde)] bg-[var(--color-fondo)] px-3 py-1.5 text-sm disabled:opacity-40"
          >
            Rehacer
          </button>
          <button
            type="button"
            disabled={tablero.piezas.length === 0}
            onClick={() => {
              dispatch({ tipo: 'RECOMPONER' });
              setAnuncio('Piezas reorganizadas con composición automática.');
            }}
            className="rounded-md bg-[var(--color-acento)] px-3.5 py-1.5 text-sm font-medium text-white hover:bg-[var(--color-acento-hover)] disabled:opacity-40"
          >
            Recomponer
          </button>
        </div>
      </header>

      {errorImagen && (
        <div
          role="alert"
          className="rounded-lg border border-[var(--color-acento)] bg-[var(--color-superficie)] px-4 py-2.5 text-sm text-[var(--color-acento)]"
        >
          {errorImagen}
        </div>
      )}

      {/* Cuerpo principal: lienzo + panel accesible */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* Área del lienzo con soporte de teclado */}
        <section
          ref={lienzoRef}
          aria-label="Lienzo del vision board"
          aria-describedby="ayuda-lienzo"
          tabIndex={0}
          onKeyDown={manejarTecladoLienzo}
          className={`flex flex-col items-center rounded-2xl border bg-[var(--color-superficie-alt)] p-4 transition-colors sm:p-6 ${
            arrastrandoArchivo
              ? 'border-2 border-dashed border-[var(--color-acento)]'
              : 'border-[var(--color-borde)]'
          }`}
        >
          <LienzoKonva
            tablero={tablero}
            formato={formato}
            plantilla={plantilla}
            paleta={paleta}
            seleccionId={estado.seleccionId}
            urlsImagenes={urlsImagenes}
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

          <p id="ayuda-lienzo" className="mt-3 text-center text-xs text-[var(--color-tinta-suave)]">
            {tablero.piezas.length === 0
              ? 'Añade fotos o frases desde el panel (o arrastra y pega fotos aquí).'
              : 'Arrastra, pellizca o usa teclado en el lienzo: flechas para mover, + y - para tamaño, Escape para soltar.'}
          </p>
        </section>

        {/* Panel de herramientas y propiedades */}
        <aside
          aria-label="Herramientas del editor"
          className="flex flex-col gap-4 rounded-2xl border border-[var(--color-borde)] bg-[var(--color-superficie)] p-4 shadow-xs"
        >
          {/* Navegación de secciones del panel */}
          <div
            role="group"
            aria-label="Secciones del editor"
            className="grid grid-cols-3 gap-1 rounded-lg bg-[var(--color-superficie-alt)] p-1"
          >
            {(
              [
                ['anadir', 'Añadir'],
                ['estilo', 'Estilo'],
                ['capas', `Capas (${tablero.piezas.length})`],
              ] as const
            ).map(([id, etiqueta]) => (
              <button
                key={id}
                type="button"
                aria-pressed={pestana === id}
                onClick={() => setPestana(id)}
                className={`min-h-[38px] rounded-md px-2 py-1.5 text-sm font-medium transition-colors ${
                  pestana === id
                    ? 'bg-[var(--color-superficie)] text-[var(--color-tinta)] shadow-xs'
                    : 'text-[var(--color-tinta-suave)]'
                }`}
              >
                {etiqueta}
              </button>
            ))}
          </div>

          {/* PESTAÑA: AÑADIR */}
          {pestana === 'anadir' && (
            <div className="flex flex-col gap-5">
              <div>
                <h2 className="text-xs font-medium tracking-wider text-[var(--color-tinta-suave)] uppercase">
                  Fotos locales
                </h2>
                <input
                  ref={inputFotoRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  multiple
                  className="sr-only"
                  onChange={(e) => {
                    if (e.target.files) {
                      void importarArchivos(e.target.files);
                      e.target.value = '';
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={() => inputFotoRef.current?.click()}
                  className="mt-2 w-full rounded-lg bg-[var(--color-acento)] px-4 py-2.5 text-sm font-medium text-white hover:bg-[var(--color-acento-hover)]"
                >
                  Elegir fotos del dispositivo
                </button>
              </div>

              <div>
                <h2 className="text-xs font-medium tracking-wider text-[var(--color-tinta-suave)] uppercase">
                  Añadir texto
                </h2>
                <form
                  className="mt-2 flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    anadirTexto(textoNuevo, 'cita');
                  }}
                >
                  <label htmlFor="nuevo-texto" className="sr-only">
                    Escribe una meta o frase
                  </label>
                  <input
                    id="nuevo-texto"
                    type="text"
                    value={textoNuevo}
                    onChange={(e) => setTextoNuevo(e.target.value)}
                    placeholder="Ej. Correr 3 mañanas"
                    className="min-w-0 flex-1 rounded-md border border-[var(--color-borde)] bg-[var(--color-fondo)] px-3 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    className="rounded-md border border-[var(--color-borde)] bg-[var(--color-superficie-alt)] px-3 py-2 text-sm font-medium"
                  >
                    Añadir
                  </button>
                </form>

                <div className="mt-3">
                  <label
                    htmlFor="selector-area"
                    className="block text-xs text-[var(--color-tinta-suave)]"
                  >
                    Frases sugeridas por área
                  </label>
                  <select
                    id="selector-area"
                    value={areaActiva}
                    onChange={(e) => setAreaActiva(e.target.value as AreaVida)}
                    className="mt-1 w-full rounded-md border border-[var(--color-borde)] bg-[var(--color-fondo)] px-2.5 py-1.5 text-sm"
                  >
                    {AREAS_VIDA.map((area) => (
                      <option key={area.id} value={area.id}>
                        {area.nombre}
                      </option>
                    ))}
                  </select>
                  <ul className="mt-2 flex flex-col gap-1.5">
                    {FRASES_POR_AREA[areaActiva].map((frase) => (
                      <li key={frase}>
                        <button
                          type="button"
                          onClick={() => anadirTexto(frase, 'cita')}
                          className="w-full rounded-md border border-[var(--color-borde)] bg-[var(--color-fondo)] px-2.5 py-1.5 text-left text-xs hover:bg-[var(--color-superficie-alt)]"
                        >
                          + {frase}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div>
                <h2 className="text-xs font-medium tracking-wider text-[var(--color-tinta-suave)] uppercase">
                  Formas sencillas
                </h2>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {(
                    [
                      ['rectangulo', 'Marco'],
                      ['circulo', 'Círculo'],
                      ['linea', 'Línea'],
                    ] as const
                  ).map(([forma, nombre]) => (
                    <button
                      key={forma}
                      type="button"
                      onClick={() => anadirForma(forma)}
                      className="rounded-md border border-[var(--color-borde)] bg-[var(--color-fondo)] px-2 py-2 text-xs font-medium hover:bg-[var(--color-superficie-alt)]"
                    >
                      {nombre}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* PESTAÑA: ESTILO */}
          {pestana === 'estilo' && (
            <div className="flex flex-col gap-5">
              <div>
                <h2 className="text-xs font-medium tracking-wider text-[var(--color-tinta-suave)] uppercase">
                  Plantilla
                </h2>
                <div className="mt-2 flex flex-col gap-2">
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
                        className={`rounded-lg border px-3 py-2.5 text-left transition-colors ${
                          activa
                            ? 'border-[var(--color-acento)] bg-[var(--color-superficie-alt)]'
                            : 'border-[var(--color-borde)] bg-[var(--color-fondo)]'
                        }`}
                      >
                        <div className="text-sm font-medium">{item.nombre}</div>
                        <div className="mt-0.5 text-xs text-[var(--color-tinta-suave)]">
                          {item.descripcion}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <h2 className="text-xs font-medium tracking-wider text-[var(--color-tinta-suave)] uppercase">
                  Fondo
                </h2>
                <div className="mt-2 grid grid-cols-2 gap-2">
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
                    Color liso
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
              </div>

              <div className="flex flex-col gap-2.5 border-t border-[var(--color-borde)] pt-4">
                <label className="flex items-center justify-between gap-3 text-sm">
                  <span>Mantener zona del reloj despejada</span>
                  <input
                    type="checkbox"
                    checked={tablero.mantenerZonaReloj}
                    onChange={() => dispatch({ tipo: 'ALTERNAR_ZONA_RELOJ' })}
                    className="h-4 w-4 accent-[var(--color-acento)]"
                  />
                </label>
                <label className="flex items-center justify-between gap-3 text-sm">
                  <span>Armonizar color de las fotos</span>
                  <input
                    type="checkbox"
                    checked={tablero.armonizarColor}
                    onChange={() => dispatch({ tipo: 'ALTERNAR_ARMONIZACION' })}
                    className="h-4 w-4 accent-[var(--color-acento)]"
                  />
                </label>
              </div>
            </div>
          )}

          {/* PESTAÑA: CAPAS Y PROPIEDADES ACCESIBLES */}
          {pestana === 'capas' && (
            <div className="flex flex-col gap-4">
              {tablero.piezas.length === 0 ? (
                <p className="text-sm text-[var(--color-tinta-suave)]">
                  Aún no hay piezas en el tablero. Añade una foto o un texto para empezar.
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
          )}

          {/* Controles de la pieza seleccionada (siempre accesibles por teclado) */}
          {piezaSeleccionada && (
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
                  disabled={piezaSeleccionada.bloqueada}
                  onClick={() => {
                    dispatch({ tipo: 'ELIMINAR_PIEZA', id: piezaSeleccionada.id });
                    setAnuncio('Pieza eliminada.');
                    lienzoRef.current?.focus();
                  }}
                  className="min-h-[40px] rounded border border-[var(--color-acento)] py-1.5 text-xs text-[var(--color-acento)] disabled:opacity-40"
                >
                  Eliminar
                </button>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
