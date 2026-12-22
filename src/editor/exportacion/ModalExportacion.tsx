import { useEffect, useRef, useState } from 'react';
import { registrarEvento, type ContextoUtm } from '../analitica/medicion';
import type { FormatoExportacion, Paleta, Plantilla, Tablero } from '../composicion/tipos';
import {
  HANDLE_INSTAGRAM,
  MOSTRAR_PRO_PREVIEW,
  URL_INSTAGRAM,
  URL_LISTA_ESPERA_PRO,
  obtenerAnioObjetivo,
} from './constantes';
import { FORMATOS_EXPORTACION, obtenerFormatoPorId } from './formatos';
import {
  compartirODescargarBlob,
  renderizarTableroAExportar,
  soportaCompartirArchivos,
  type ResultadoExportacion,
  type TipoArchivoExportacion,
} from './renderExportacion';

interface ModalExportacionProps {
  readonly abierto: boolean;
  readonly tablero: Tablero;
  readonly formatoOrigen: FormatoExportacion;
  readonly plantilla: Plantilla;
  readonly paleta: Paleta;
  readonly urlsImagenes: Readonly<Record<string, string>>;
  readonly utm?: ContextoUtm | undefined;
  readonly onNuevoTablero?: () => void;
  readonly onCerrar: () => void;
  readonly onAnunciar: (mensaje: string) => void;
}

function formatearTamanoBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

/**
 * Diálogo nativo (`<dialog>` + `showModal()`) de vista previa y exportación local.
 * Atrapa el foco, cierra con Escape y deja inerte el editor de fondo de forma nativa.
 */
export function ModalExportacion({
  abierto,
  tablero,
  formatoOrigen,
  plantilla,
  paleta,
  urlsImagenes,
  utm,
  onNuevoTablero,
  onCerrar,
  onAnunciar,
}: ModalExportacionProps) {
  const formatoInicialGratis: FormatoExportacion['id'] =
    formatoOrigen.plan === 'gratis' ? formatoOrigen.id : 'movil-iphone';

  const [formatoId, setFormatoId] = useState<FormatoExportacion['id']>(formatoInicialGratis);
  const [tipoArchivo, setTipoArchivo] = useState<TipoArchivoExportacion>('png');
  const [simularReloj, setSimularReloj] = useState(true);
  const [avisoPro, setAvisoPro] = useState<string | null>(null);
  const [anuncioModal, setAnuncioModal] = useState('');
  const [resultado, setResultado] = useState<ResultadoExportacion | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [generando, setGenerando] = useState(false);
  const [exportacionCompletada, setExportacionCompletada] = useState(false);
  const [confirmandoNuevo, setConfirmandoNuevo] = useState(false);
  const [copiado, setCopiado] = useState<'enlace' | 'hashtags' | null>(null);
  const [errorExport, setErrorExport] = useState<string | null>(null);

  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const previewUrlRef = useRef<string | null>(null);
  const abiertoPrevioRef = useRef(false);
  const puedeCompartir = soportaCompartirArchivos();

  const limpiarPreview = () => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPreviewUrl(null);
    setResultado(null);
  };

  // Abre/cierra el <dialog> nativo y reinicia el estado únicamente al pasar de cerrado a abierto.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (abierto && !abiertoPrevioRef.current) {
      setFormatoId(formatoOrigen.plan === 'gratis' ? formatoOrigen.id : 'movil-iphone');
      setAvisoPro(null);
      setErrorExport(null);
      setAnuncioModal('');
      setExportacionCompletada(false);
      setConfirmandoNuevo(false);
      setCopiado(null);
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (!abierto && abiertoPrevioRef.current) {
      if (dialog.open) {
        dialog.close();
      }
      limpiarPreview();
    }

    abiertoPrevioRef.current = abierto;
  }, [abierto, formatoOrigen.id, formatoOrigen.plan]);

  // Genera la imagen real cada vez que cambia formato destino o tipo de archivo.
  useEffect(() => {
    if (!abierto) return;
    const formatoDestino = obtenerFormatoPorId(formatoId);
    if (!formatoDestino || formatoDestino.plan === 'pro') {
      limpiarPreview();
      return;
    }

    let cancelado = false;
    limpiarPreview();
    setExportacionCompletada(false);
    setGenerando(true);
    setErrorExport(null);

    void renderizarTableroAExportar({
      tablero,
      formatoOrigen,
      formatoDestino,
      plantilla,
      paleta,
      urlsImagenes,
      tipoArchivo,
      mantenerZonaRelojDestino: formatoDestino.esPantallaBloqueo
        ? tablero.mantenerZonaReloj
        : false,
    })
      .then((res) => {
        if (cancelado) return;
        const nuevaUrl = URL.createObjectURL(res.blob);
        previewUrlRef.current = nuevaUrl;
        setPreviewUrl(nuevaUrl);
        setResultado(res);
      })
      .catch((err) => {
        if (!cancelado) {
          limpiarPreview();
          setErrorExport(err instanceof Error ? err.message : 'No se pudo generar la imagen.');
        }
      })
      .finally(() => {
        if (!cancelado) setGenerando(false);
      });

    return () => {
      cancelado = true;
    };
  }, [abierto, formatoId, formatoOrigen, paleta, plantilla, tablero, tipoArchivo, urlsImagenes]);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }
    };
  }, []);

  const formatoActivo = obtenerFormatoPorId(formatoId) ?? formatoOrigen;
  const esFormatoRedes =
    formatoActivo.id === 'movil-generico' || formatoActivo.id === 'redes-vertical';
  const formatosGratis = FORMATOS_EXPORTACION.filter((f) => f.plan === 'gratis');
  const formatosPro = FORMATOS_EXPORTACION.filter((f) => f.plan === 'pro');

  const copiarEnlaceWeb = async () => {
    const url =
      typeof window !== 'undefined' ? `${window.location.origin}/?utm_source=compartido` : '';
    try {
      await navigator.clipboard.writeText(url);
      setCopiado('enlace');
      registrarEvento({
        tipo: 'compartido_copiado',
        objetivo: 'enlace',
        ...(utm ? { utm } : {}),
      });
      setAnuncioModal('Enlace copiado.');
    } catch {
      setAnuncioModal('No se pudo copiar el enlace.');
    }
  };

  const manejarAccionSalida = async (preferirCompartir: boolean) => {
    if (!resultado) return;
    setErrorExport(null);
    try {
      const estado = await compartirODescargarBlob(
        resultado.blob,
        resultado.nombreArchivo,
        preferirCompartir,
      );
      if (estado === 'compartido') {
        registrarEvento({
          tipo: 'tablero_exportado',
          formatoId: formatoActivo.id,
          tipoArchivo,
          via: 'compartir',
          ...(utm ? { utm } : {}),
        });
        setExportacionCompletada(true);
        const msg = 'Tablero enviado a la hoja de compartir del dispositivo.';
        setAnuncioModal(msg);
        onAnunciar(msg);
      } else if (estado === 'descargado') {
        registrarEvento({
          tipo: 'tablero_exportado',
          formatoId: formatoActivo.id,
          tipoArchivo,
          via: 'descarga',
          ...(utm ? { utm } : {}),
        });
        setExportacionCompletada(true);
        const msg = `Imagen descargada: ${resultado.nombreArchivo}`;
        setAnuncioModal(msg);
        onAnunciar(msg);
      }
    } catch {
      setErrorExport('No se pudo guardar el archivo. Intenta la descarga directa.');
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="titulo-modal-exportar"
      onCancel={(e) => {
        e.preventDefault();
        onCerrar();
      }}
      className="m-auto max-h-[92dvh] w-full max-w-3xl overflow-hidden rounded-t-2xl border border-[var(--color-borde)] bg-[var(--color-superficie)] p-0 text-[var(--color-tinta)] shadow-xl backdrop:bg-black/45 sm:rounded-2xl"
    >
      <div className="sr-only" role="status" aria-live="polite">
        {anuncioModal}
      </div>

      <div className="flex max-h-[92dvh] flex-col">
        <header className="flex shrink-0 items-center justify-between border-b border-[var(--color-borde)] px-4 py-3">
          <div>
            <h2
              id="titulo-modal-exportar"
              className="font-[family-name:var(--font-serif-editorial)] text-lg sm:text-xl"
            >
              Exportar vision board
            </h2>
            <p className="text-xs text-[var(--color-tinta-suave)]">
              Sin datos de ubicación · generado al 100 % en tu dispositivo
            </p>
          </div>
          <button
            type="button"
            onClick={onCerrar}
            className="min-h-[36px] shrink-0 whitespace-nowrap rounded-md border border-[var(--color-borde)] px-3 text-xs font-medium"
          >
            Cerrar ✕
          </button>
        </header>

        <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-4 sm:grid-cols-[minmax(0,1fr)_280px]">
          {/* Vista previa real */}
          <div className="flex flex-col items-center justify-center rounded-xl border border-[var(--color-borde)] bg-[var(--color-superficie-alt)] p-3">
            <div className="relative flex max-h-[46dvh] w-full items-center justify-center sm:max-h-[56dvh]">
              {previewUrl ? (
                <div className="relative inline-flex max-h-[46dvh] overflow-hidden rounded-2xl border border-[var(--color-borde)] shadow-md sm:max-h-[56dvh]">
                  <img
                    src={previewUrl}
                    alt={`Vista previa del vision board en formato ${formatoActivo.nombre}`}
                    className="max-h-[46dvh] w-auto object-contain sm:max-h-[56dvh]"
                  />
                  {simularReloj && formatoActivo.esPantallaBloqueo && (
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-x-0 top-[7%] text-center ${
                        paleta.esOscura ? 'text-[#F6F2EB]' : 'text-[#24201C]'
                      }`}
                    >
                      <div className="text-[10px] font-medium opacity-80">Martes, 12 de enero</div>
                      <div className="text-4xl leading-none font-semibold tracking-tight tabular-nums">
                        09:41
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <p className="py-12 text-xs text-[var(--color-tinta-suave)]">
                  {generando ? 'Generando vista previa…' : 'Preparando exportación…'}
                </p>
              )}
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-center gap-3 text-xs text-[var(--color-tinta-suave)]">
              {resultado && (
                <span>
                  {resultado.ancho} × {resultado.alto} px ·{' '}
                  {formatearTamanoBytes(resultado.blob.size)}
                </span>
              )}
              {formatoActivo.esPantallaBloqueo && (
                <label className="inline-flex cursor-pointer items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={simularReloj}
                    onChange={(e) => setSimularReloj(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[var(--color-acento)]"
                  />
                  <span>Simular reloj</span>
                </label>
              )}
            </div>
          </div>

          {/* Controles de tamaño y formato */}
          <div className="flex flex-col gap-4">
            <div role="group" aria-label="Tamaños gratuitos">
              <h3 className="text-xs font-medium tracking-wider text-[var(--color-tinta-suave)] uppercase">
                Tamaño (gratis)
              </h3>
              <div className="mt-2 flex flex-col gap-1.5">
                {formatosGratis.map((formato) => {
                  const activo = formato.id === formatoId;
                  return (
                    <button
                      key={formato.id}
                      type="button"
                      aria-pressed={activo}
                      onClick={() => {
                        setFormatoId(formato.id);
                        setAvisoPro(null);
                      }}
                      className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                        activo
                          ? 'border-[var(--color-acento)] bg-[var(--color-superficie-alt)] font-medium'
                          : 'border-[var(--color-borde)] bg-[var(--color-fondo)]'
                      }`}
                    >
                      <span>{formato.nombre}</span>
                      <span className="ml-2 shrink-0 text-[10px] text-[var(--color-tinta-suave)]">
                        {formato.ancho}×{formato.alto}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div role="group" aria-label="Formato de archivo">
              <h3 className="text-xs font-medium tracking-wider text-[var(--color-tinta-suave)] uppercase">
                Archivo
              </h3>
              <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                {(['png', 'jpg'] as const).map((ext) => (
                  <button
                    key={ext}
                    type="button"
                    aria-pressed={tipoArchivo === ext}
                    onClick={() => setTipoArchivo(ext)}
                    className={`min-h-[36px] rounded-md border text-xs font-medium uppercase ${
                      tipoArchivo === ext
                        ? 'border-[var(--color-acento)] bg-[var(--color-superficie-alt)]'
                        : 'border-[var(--color-borde)] bg-[var(--color-fondo)]'
                    }`}
                  >
                    {ext === 'png' ? 'PNG (nítido)' : 'JPG (ligero)'}
                  </button>
                ))}
              </div>
            </div>

            {MOSTRAR_PRO_PREVIEW && (
              <div>
                <h3 className="text-xs font-medium tracking-wider text-[var(--color-tinta-suave)] uppercase">
                  Formatos Pro (próximamente)
                </h3>
                <div className="mt-1.5 flex flex-col gap-1">
                  {formatosPro.map((formato) => (
                    <button
                      key={formato.id}
                      type="button"
                      onClick={() => {
                        registrarEvento({
                          tipo: 'clic_pro',
                          origen: 'formato_pro',
                          detalle: formato.id,
                        });
                        setAvisoPro(
                          `${formato.nombre} (${formato.ancho}×${formato.alto}) formará parte de la futura versión Pro sin marca de agua.`,
                        );
                      }}
                      className="flex items-center justify-between rounded-md border border-dashed border-[var(--color-borde)] px-2.5 py-1.5 text-left text-xs text-[var(--color-tinta-suave)]"
                    >
                      <span>{formato.nombre}</span>
                      <span className="ml-2 shrink-0 text-[10px] uppercase">Pro</span>
                    </button>
                  ))}
                </div>
                {avisoPro && (
                  <div
                    role="status"
                    className="mt-2 rounded-md bg-[var(--color-superficie-alt)] p-2.5 text-xs text-[var(--color-tinta-suave)]"
                  >
                    <p>{avisoPro}</p>
                    <a
                      href={URL_LISTA_ESPERA_PRO || URL_INSTAGRAM}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1.5 inline-block font-medium text-[var(--color-acento)] underline"
                    >
                      {URL_LISTA_ESPERA_PRO
                        ? 'Apúntarme a la lista de espera Pro →'
                        : `Avísame por ${HANDLE_INSTAGRAM} cuando salga Pro →`}
                    </a>
                  </div>
                )}
              </div>
            )}

            {errorExport && (
              <p role="alert" className="text-xs text-[var(--color-acento)]">
                {errorExport}
              </p>
            )}
          </div>
        </div>

        {/* Pie fijo siempre visible sin scroll en móvil */}
        <footer className="shrink-0 border-t border-[var(--color-borde)] bg-[var(--color-superficie)] px-4 py-3">
          {exportacionCompletada ? (
            <div
              data-testid="pantalla-cierre-compartido"
              className="flex flex-col gap-2 rounded-xl border border-[var(--color-borde)] bg-[var(--color-superficie-alt)] p-3"
            >
              {esFormatoRedes ? (
                <>
                  <p className="font-[family-name:var(--font-serif-editorial)] text-base text-[var(--color-tinta)]">
                    ¡Listo! Súbelo a Stories y etiquétanos
                  </p>
                  <p className="text-xs leading-relaxed text-[var(--color-tinta-suave)]">
                    Etiqueta a{' '}
                    <strong className="text-[var(--color-tinta)]">{HANDLE_INSTAGRAM}</strong> para
                    compartir tu tablero {obtenerAnioObjetivo()}.
                  </p>
                  <p className="rounded-md border border-[var(--color-borde)] bg-[var(--color-superficie)] p-2 font-[family-name:var(--font-mono-editorial)] text-[11px] text-[var(--color-tinta)]">
                    Mi vision board {obtenerAnioObjetivo()} hecho con {HANDLE_INSTAGRAM}{' '}
                    #visionboard{obtenerAnioObjetivo()} #visionboard #metas
                    {obtenerAnioObjetivo()}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {puedeCompartir && (
                      <button
                        type="button"
                        onClick={() => void manejarAccionSalida(true)}
                        className="min-h-[38px] flex-1 rounded-md bg-[var(--color-acento)] px-2.5 text-xs font-medium text-white hover:bg-[var(--color-acento-hover)]"
                      >
                        Compartir imagen
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        const anio = obtenerAnioObjetivo();
                        const texto = `Mi vision board ${anio} hecho con ${HANDLE_INSTAGRAM} #visionboard${anio} #visionboard #metas${anio}`;
                        try {
                          await navigator.clipboard.writeText(texto);
                          setCopiado('hashtags');
                          registrarEvento({
                            tipo: 'compartido_copiado',
                            objetivo: 'hashtags',
                            ...(utm ? { utm } : {}),
                          });
                          setAnuncioModal('Texto y hashtags copiados.');
                        } catch {
                          setAnuncioModal('No se pudo copiar automáticamente.');
                        }
                      }}
                      className={`min-h-[38px] flex-1 rounded-md px-2.5 text-xs font-medium ${
                        puedeCompartir
                          ? 'border border-[var(--color-borde)] bg-[var(--color-superficie)] text-[var(--color-tinta)]'
                          : 'bg-[var(--color-acento)] text-white hover:bg-[var(--color-acento-hover)]'
                      }`}
                    >
                      {copiado === 'hashtags' ? '✓ Copiado' : 'Copiar texto'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void copiarEnlaceWeb()}
                      className="min-h-[38px] flex-1 rounded-md border border-[var(--color-borde)] bg-[var(--color-superficie)] px-2.5 text-xs font-medium text-[var(--color-tinta)]"
                    >
                      {copiado === 'enlace' ? '✓ Enlace copiado' : 'Copiar enlace'}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p className="font-[family-name:var(--font-serif-editorial)] text-base text-[var(--color-tinta)]">
                    ¡Listo! Tu vision board ya está guardado
                  </p>
                  <p className="text-xs leading-relaxed text-[var(--color-tinta-suave)]">
                    {formatoActivo.esPantallaBloqueo
                      ? 'Al ponerlo de fondo en el móvil, pellizca ligeramente hacia dentro si el sistema intenta ampliarlo para mantener libre el reloj.'
                      : 'Puedes compartir la herramienta o exportar también una versión para Stories 9:16.'}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {puedeCompartir && (
                      <button
                        type="button"
                        onClick={() => void manejarAccionSalida(true)}
                        className="min-h-[38px] flex-1 rounded-md bg-[var(--color-acento)] px-2.5 text-xs font-medium text-white hover:bg-[var(--color-acento-hover)]"
                      >
                        Compartir imagen
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void copiarEnlaceWeb()}
                      className="min-h-[38px] flex-1 rounded-md border border-[var(--color-borde)] bg-[var(--color-superficie)] px-2.5 text-xs font-medium text-[var(--color-tinta)]"
                    >
                      {copiado === 'enlace' ? '✓ Enlace copiado' : 'Copiar enlace de la web'}
                    </button>
                  </div>
                </>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                {onNuevoTablero &&
                  (confirmandoNuevo ? (
                    <div className="flex items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmandoNuevo(false);
                          onNuevoTablero();
                        }}
                        className="rounded bg-[var(--color-acento)] px-2 py-1 font-medium text-white"
                      >
                        Sí, empezar otro
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmandoNuevo(false)}
                        className="text-[var(--color-tinta-suave)] underline"
                      >
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmandoNuevo(true)}
                      className="text-xs font-medium text-[var(--color-acento)] underline"
                    >
                      Haz otro tablero
                    </button>
                  ))}
                <button
                  type="button"
                  onClick={() => {
                    setConfirmandoNuevo(false);
                    setExportacionCompletada(false);
                  }}
                  className="text-xs text-[var(--color-tinta-suave)] underline"
                >
                  Exportar otro tamaño
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <button
                type="button"
                disabled={generando || !resultado}
                onClick={() => void manejarAccionSalida(true)}
                className="min-h-[44px] w-full flex-1 rounded-lg bg-[var(--color-acento)] px-4 text-sm font-medium text-white hover:bg-[var(--color-acento-hover)] disabled:opacity-40"
              >
                {generando
                  ? 'Preparando…'
                  : puedeCompartir
                    ? 'Guardar en Fotos / Compartir'
                    : formatoActivo.esPantallaBloqueo
                      ? 'Descargar fondo de pantalla'
                      : formatoActivo.id === 'movil-generico'
                        ? 'Descargar para Stories'
                        : 'Descargar imagen'}
              </button>

              <div className="flex gap-1.5">
                {puedeCompartir && (
                  <button
                    type="button"
                    disabled={generando || !resultado}
                    onClick={() => void manejarAccionSalida(false)}
                    className="min-h-[40px] flex-1 rounded-lg border border-[var(--color-borde)] bg-[var(--color-fondo)] px-3 text-xs font-medium disabled:opacity-40"
                  >
                    Descargar
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void copiarEnlaceWeb()}
                  className="min-h-[40px] flex-1 rounded-lg border border-[var(--color-borde)] bg-[var(--color-fondo)] px-3 text-xs font-medium whitespace-nowrap"
                >
                  {copiado === 'enlace' ? '✓ Copiado' : 'Copiar enlace'}
                </button>
              </div>
            </div>
          )}
        </footer>
      </div>
    </dialog>
  );
}
