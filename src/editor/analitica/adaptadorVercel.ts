import { inject, track } from '@vercel/analytics';
import {
  configurarAdaptadorMedicion,
  type AdaptadorMedicion,
  type EventoMedicion,
} from './medicion';

/**
 * Adaptador de medición sin cookies para Vercel Web Analytics (ADR-013).
 *
 * Se carga exclusivamente dentro de la isla React del editor (`/crear`), manteniendo
 * 0 KB de JS en portada, temáticas, guías y legales. En entornos locales (`localhost` /
 * `127.0.0.1`) no inyecta ni emite eventos para no ensuciar métricas ni romper E2E offline.
 */

export type PropiedadesEventoPlano = Record<string, string>;

/**
 * Traduce un evento cerrado del dominio a pares clave-valor planos sin datos personales.
 * Garantiza que nunca viajan textos escritos por el usuario ni nombres de archivo.
 */
export function serializarEventoParaVercel(evento: EventoMedicion): {
  nombre: EventoMedicion['tipo'];
  propiedades: PropiedadesEventoPlano;
} {
  const propiedades: PropiedadesEventoPlano = {};

  switch (evento.tipo) {
    case 'tablero_iniciado':
      propiedades.origen = evento.origen;
      break;
    case 'tablero_exportado':
      propiedades.formatoId = evento.formatoId;
      propiedades.tipoArchivo = evento.tipoArchivo;
      propiedades.via = evento.via;
      break;
    case 'clic_pro':
      propiedades.origen = evento.origen;
      if (evento.detalle) propiedades.detalle = evento.detalle;
      break;
    case 'meta_creada':
      propiedades.origen = evento.origen;
      break;
    case 'fondo_plan_exportado':
      propiedades.alcance = evento.alcance;
      break;
    case 'compartido_copiado':
      propiedades.objetivo = evento.objetivo;
      break;
    case 'asistente_usado':
      propiedades.modo = evento.modo;
      break;
  }

  if (evento.utm?.source) propiedades.utm_source = evento.utm.source;
  if (evento.utm?.medium) propiedades.utm_medium = evento.utm.medium;
  if (evento.utm?.campaign) propiedades.utm_campaign = evento.utm.campaign;

  return { nombre: evento.tipo, propiedades };
}

export function esEntornoLocal(hostname: string): boolean {
  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '[::1]' ||
    hostname.endsWith('.local')
  );
}

export function crearAdaptadorVercel(
  emitir: (nombre: string, propiedades: PropiedadesEventoPlano) => void = track,
): AdaptadorMedicion {
  return {
    enviar(evento) {
      const { nombre, propiedades } = serializarEventoParaVercel(evento);
      emitir(nombre, propiedades);
    },
  };
}

let inicializado = false;

/**
 * Activa Vercel Web Analytics únicamente en despliegues reales (no en localhost/E2E)
 * y conecta el adaptador de eventos tipados.
 */
export function activarAnaliticaVercelSiCorresponde(): boolean {
  if (inicializado || typeof window === 'undefined') return false;
  if (esEntornoLocal(window.location.hostname)) return false;

  inicializado = true;
  try {
    inject({ mode: 'production' });
    configurarAdaptadorMedicion(crearAdaptadorVercel());
    return true;
  } catch {
    return false;
  }
}
