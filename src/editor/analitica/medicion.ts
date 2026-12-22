/**
 * Contrato de medición sin cookies y sin datos personales (ADR-011).
 *
 * Todos los eventos aceptan únicamente enumerados, identificadores internos de producto
 * y parámetros UTM sanitizados (nunca textos del usuario ni nombres de archivo).
 * Por defecto usa `ADAPTADOR_MEDICION_NULO` (0 peticiones externas, 0 dependencias)
 * hasta que Carol active proveedor de analítica sin cookies en el Hito 8.
 */

export interface ContextoUtm {
  readonly source?: string;
  readonly medium?: string;
  readonly campaign?: string;
}

export type EventoMedicion =
  | {
      readonly tipo: 'tablero_iniciado';
      readonly origen: 'directo' | 'tematica' | 'portada';
      readonly utm?: ContextoUtm;
    }
  | {
      readonly tipo: 'tablero_exportado';
      readonly formatoId: string;
      readonly tipoArchivo: 'png' | 'jpg';
      readonly via: 'descarga' | 'compartir';
      readonly utm?: ContextoUtm;
    }
  | {
      readonly tipo: 'clic_pro';
      readonly origen: 'formato_pro' | 'banner_pro';
      readonly detalle?: string;
      readonly utm?: ContextoUtm;
    }
  | {
      readonly tipo: 'meta_creada';
      readonly origen: 'manual' | 'tablero';
      readonly utm?: ContextoUtm;
    }
  | {
      readonly tipo: 'fondo_plan_exportado';
      readonly alcance: 'mes' | 'anio';
      readonly utm?: ContextoUtm;
    }
  | {
      readonly tipo: 'compartido_copiado';
      readonly objetivo: 'enlace' | 'hashtags';
      readonly utm?: ContextoUtm;
    }
  | {
      readonly tipo: 'asistente_usado';
      readonly modo: 'ia' | 'local';
      readonly utm?: ContextoUtm;
    };

export interface AdaptadorMedicion {
  enviar(evento: EventoMedicion): void;
}

export const ADAPTADOR_MEDICION_NULO: AdaptadorMedicion = {
  enviar() {
    // Intencionadamente vacío: 0 peticiones de red mientras no haya proveedor activo.
  },
};

function sanitizarUtm(valor: string | null): string | undefined {
  if (!valor) return undefined;
  const limpio = valor
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 40);
  return limpio.length > 0 ? limpio : undefined;
}

/** Extrae y sanitiza parámetros UTM (Instagram, Pinterest, Google) sin usar cookies. */
export function extraerUtmDeUrl(search: string): ContextoUtm | undefined {
  const params = new URLSearchParams(search);
  const source = sanitizarUtm(params.get('utm_source'));
  const medium = sanitizarUtm(params.get('utm_medium'));
  const campaign = sanitizarUtm(params.get('utm_campaign'));
  if (!source && !medium && !campaign) return undefined;
  return {
    ...(source ? { source } : {}),
    ...(medium ? { medium } : {}),
    ...(campaign ? { campaign } : {}),
  };
}

let adaptadorActivo: AdaptadorMedicion = ADAPTADOR_MEDICION_NULO;

export function configurarAdaptadorMedicion(adaptador: AdaptadorMedicion): void {
  adaptadorActivo = adaptador;
}

/** Registra un evento de uso de forma segura: un error del adaptador nunca rompe la UI. */
export function registrarEvento(evento: EventoMedicion): void {
  try {
    adaptadorActivo.enviar(evento);
  } catch {
    // La medición es estrictamente best-effort y nunca debe interferir con el flujo offline.
  }
}
