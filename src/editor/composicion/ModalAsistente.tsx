import { useEffect, useRef, useState } from 'react';
import { registrarEvento, type ContextoUtm } from '../analitica/medicion';
import { obtenerAnioObjetivo } from '../exportacion/constantes';
import {
  generarPropuestaLocal,
  resumirOrientaciones,
  type FotoLocalEntrada,
  type PropuestaComposicion,
} from './compositorInteligente';

/**
 * Modal del asistente de composición (Opción B híbrida + fallback silencioso Opción A).
 *
 * Las fotos se quedan siempre en el dispositivo: solo se envía al endpoint `/api/componer`
 * el texto breve opcional que escriba la usuaria y el conteo anónimo de orientaciones.
 * Si no hay red, clave API o cuota, degrada en silencio al compositor local.
 */

const MAX_RESUMEN = 280;

export interface PropsModalAsistente {
  readonly abierto: boolean;
  readonly fotosActuales: readonly FotoLocalEntrada[];
  readonly utm?: ContextoUtm | undefined;
  readonly onAnadirFotos: (archivos: FileList) => Promise<void>;
  readonly onAplicarPropuesta: (
    propuesta: PropuestaComposicion,
    incluirMetasPlan: boolean,
    variacion: number,
  ) => void;
  readonly onCerrar: () => void;
}

export function ModalAsistente({
  abierto,
  fotosActuales,
  utm,
  onAnadirFotos,
  onAplicarPropuesta,
  onCerrar,
}: PropsModalAsistente) {
  const [resumen, setResumen] = useState('');
  const [incluirMetasPlan, setIncluirMetasPlan] = useState(true);
  const [cargando, setCargando] = useState(false);
  const [variacion, setVariacion] = useState(0);
  const [ultimaPropuesta, setUltimaPropuesta] = useState<PropuestaComposicion | null>(null);
  const inputFotosRef = useRef<HTMLInputElement | null>(null);
  const abiertoRef = useRef(abierto);
  abiertoRef.current = abierto;

  useEffect(() => {
    if (!abierto) return;
    const manejarEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCerrar();
    };
    window.addEventListener('keydown', manejarEscape);
    return () => window.removeEventListener('keydown', manejarEscape);
  }, [abierto, onCerrar]);

  if (!abierto) return null;

  const anio = obtenerAnioObjetivo();

  const solicitarPropuesta = async () => {
    const textoLimpio = resumen.trim().slice(0, MAX_RESUMEN);
    const orientaciones = resumirOrientaciones(fotosActuales);

    // Si no ha escrito resumen, componemos directamente en local sin llamadas de red.
    if (textoLimpio.length === 0) {
      const propuestaLocal = generarPropuestaLocal('', anio, variacion);
      setUltimaPropuesta(propuestaLocal);
      setVariacion((v) => v + 1);
      registrarEvento({ tipo: 'asistente_usado', modo: 'local', ...(utm ? { utm } : {}) });
      onAplicarPropuesta(propuestaLocal, incluirMetasPlan, variacion);
      return;
    }

    setCargando(true);
    let propuesta: PropuestaComposicion;
    try {
      const controlador = new AbortController();
      const temporizador = window.setTimeout(() => controlador.abort(), 6500);
      try {
        const res = await fetch('/api/componer', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            resumen: textoLimpio,
            orientaciones,
            anio,
          }),
          signal: controlador.signal,
        });
        if (!res.ok) {
          propuesta = generarPropuestaLocal(textoLimpio, anio, 0);
        } else {
          const datos = (await res.json()) as PropuestaComposicion;
          propuesta =
            datos && typeof datos.titulo === 'string' && Array.isArray(datos.frases)
              ? datos
              : generarPropuestaLocal(textoLimpio, anio, 0);
        }
      } finally {
        window.clearTimeout(temporizador);
      }
    } catch {
      // Fallback silencioso a Opción A (offline, sin endpoint o error temporal)
      propuesta = generarPropuestaLocal(textoLimpio, anio, 0);
    } finally {
      setCargando(false);
    }

    if (!abiertoRef.current) return;

    setUltimaPropuesta(propuesta);
    setVariacion(1);
    registrarEvento({
      tipo: 'asistente_usado',
      modo: propuesta.modo,
      ...(utm ? { utm } : {}),
    });
    onAplicarPropuesta(propuesta, incluirMetasPlan, 0);
  };

  const probarOtraComposicion = () => {
    const siguiente = variacion + 1;
    setVariacion(siguiente);
    const base = ultimaPropuesta ?? generarPropuestaLocal(resumen, anio, siguiente);
    const propuestaRotada: PropuestaComposicion =
      ultimaPropuesta !== null ? base : generarPropuestaLocal(resumen, anio, siguiente);
    onAplicarPropuesta(propuestaRotada, false, siguiente);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-modal-asistente"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCerrar();
      }}
    >
      <div className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-[var(--color-borde)] bg-[var(--color-superficie)] shadow-xl sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-[var(--color-borde)] px-5 py-3.5">
          <div>
            <h2
              id="titulo-modal-asistente"
              className="font-[family-name:var(--font-serif-editorial)] text-lg text-[var(--color-tinta)]"
            >
              Montar con tus fotos
            </h2>
            <p className="text-xs text-[var(--color-tinta-suave)]">
              Cuéntame qué quieres en {anio} y te propongo plantilla, frases editables y metas.
            </p>
          </div>
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar asistente"
            className="min-h-[36px] min-w-[36px] rounded-md border border-[var(--color-borde)] text-sm text-[var(--color-tinta)]"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <input
            ref={inputFotosRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            multiple
            data-testid="input-fotos-asistente"
            className="sr-only"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                void onAnadirFotos(e.target.files);
                e.target.value = '';
              }
            }}
          />

          <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--color-borde)] bg-[var(--color-fondo)] p-3">
            <div className="text-xs">
              <p className="font-medium text-[var(--color-tinta)]">
                1. Tus fotos ({fotosActuales.length} en el tablero)
              </p>
              <p className="mt-0.5 text-[var(--color-tinta-suave)]">
                Se quedan solo en tu dispositivo; las colocamos según su formato.
              </p>
            </div>
            <button
              type="button"
              onClick={() => inputFotosRef.current?.click()}
              className="shrink-0 rounded-md border border-[var(--color-acento)] px-3 py-1.5 text-xs font-medium text-[var(--color-acento)]"
            >
              + Subir fotos
            </button>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="resumen-asistente"
                className="text-xs font-medium text-[var(--color-tinta)]"
              >
                2. ¿En qué quieres centrarte en {anio}?
              </label>
              <span className="font-[family-name:var(--font-mono-editorial)] text-[11px] text-[var(--color-tinta-suave)]">
                {resumen.length}/{MAX_RESUMEN}
              </span>
            </div>
            <textarea
              id="resumen-asistente"
              rows={3}
              maxLength={MAX_RESUMEN}
              value={resumen}
              onChange={(e) => setResumen(e.target.value)}
              placeholder="Ej. Viajar a Japón en otoño, ahorrar cada mes y salir a correr 3 mañanas a la semana"
              className="mt-1.5 w-full rounded-lg border border-[var(--color-borde)] bg-[var(--color-fondo)] px-3 py-2 text-sm text-[var(--color-tinta)]"
            />
            <p className="mt-1 text-[11px] leading-relaxed text-[var(--color-tinta-suave)]">
              Tus fotos nunca salen de aquí. Si escribes un resumen, solo enviamos ese texto para
              sugerir frases y metas (no incluyas datos personales).
            </p>
          </div>

          <label className="flex items-start gap-2.5 text-xs text-[var(--color-tinta)]">
            <input
              type="checkbox"
              checked={incluirMetasPlan}
              onChange={(e) => setIncluirMetasPlan(e.target.checked)}
              className="mt-0.5 accent-[var(--color-acento)]"
            />
            <span>Añadir también las metas sugeridas al Plan de 12 meses (editables)</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-borde)] bg-[var(--color-superficie)] px-5 py-3">
          {ultimaPropuesta ? (
            <button
              type="button"
              onClick={probarOtraComposicion}
              className="min-h-[40px] rounded-md border border-[var(--color-borde)] bg-[var(--color-fondo)] px-3 py-2 text-xs font-medium text-[var(--color-tinta)]"
            >
              Probar otra composición
            </button>
          ) : (
            <span className="text-[11px] text-[var(--color-tinta-suave)]">
              Siempre editable y deshacible (↶)
            </span>
          )}
          <button
            type="button"
            disabled={cargando}
            onClick={() => void solicitarPropuesta()}
            className="min-h-[42px] rounded-md bg-[var(--color-acento)] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[var(--color-acento-hover)] disabled:opacity-50"
          >
            {cargando ? 'Montando tablero…' : 'Montar mi tablero'}
          </button>
        </div>
      </div>
    </div>
  );
}
