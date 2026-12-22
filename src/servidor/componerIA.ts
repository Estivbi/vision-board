import { createHash } from 'node:crypto';
import { GoogleGenAI } from '@google/genai';
import {
  generarPropuestaLocal,
  type MetaSugerida,
  type PlantillaSoportadaId,
  type PropuestaComposicion,
  type ResumenOrientaciones,
} from '../editor/composicion/compositorInteligente';
import type { AreaVida } from '../editor/composicion/tipos';
import { obtenerAnioObjetivo } from '../editor/exportacion/constantes';
import { esNumeroMes, type NumeroMes } from '../editor/planificador/estadoPlanificador';

/**
 * Orquestador de servidor para `POST /api/componer` (Opción B híbrida).
 *
 * Invariantes clave:
 * 1. Jamás recibe fotos: solo un resumen corto de texto (≤ 280 chars) y conteo anónimo de orientaciones.
 * 2. Usa `@google/genai` con `gemini-3.5-flash-lite`, `store: false` y salida JSON estricta.
 * 3. Lleva contador diario en Upstash Redis (HTTP REST, 0 deps) y dispara alertas deduplicadas
 *    a Telegram y al webhook opcional de `stibios-agents` al cruzar 70 %, 90 % o ante un 429.
 * 4. Si falta clave, se alcanza el tope o falla Gemini, degrada en silencio al compositor local (Opción A).
 */

export const MODELO_GEMINI_COMPOSICION = 'gemini-3.5-flash-lite';
export const MAX_CARACTERES_RESUMEN = 280;
export const LIMITE_DIARIO_POR_DEFECTO = 400;
export const LIMITE_ANTIBOT_HORA_POR_IP = 15;
const TIMEOUT_GEMINI_MS = 5000;
const TIMEOUT_REDIS_MS = 1200;
const TIMEOUT_ALERTA_MS = 2000;
const TTL_CLAVES_DIARIAS_SEG = 172_800; // 48 h
const TTL_CLAVES_HORA_SEG = 7200; // 2 h

/** Deduplicación en memoria por instancia para evitar spam de alertas si Redis no está disponible. */
const alertasEnviadasEnMemoria = new Set<string>();

/** Solo para pruebas unitarias. */
export function limpiarCacheAlertasEnMemoria(): void {
  alertasEnviadasEnMemoria.clear();
}

const PLANTILLAS_VALIDAS = new Set<PlantillaSoportadaId>([
  'editorial-papel',
  'polaroid-diario',
  'nocturno-oled',
]);

const AREAS_VALIDAS = new Set<AreaVida>([
  'salud',
  'dinero',
  'viajes',
  'carrera',
  'hogar',
  'relaciones',
  'aprendizaje',
  'ocio',
]);

export interface EntradaComponer {
  readonly resumen: string;
  readonly orientaciones: ResumenOrientaciones;
  readonly anio: number;
}

export interface ConfigEntornoComponer {
  readonly geminiApiKey?: string | undefined;
  readonly limiteDiario?: number | undefined;
  readonly upstashRedisUrl?: string | undefined;
  readonly upstashRedisToken?: string | undefined;
  readonly telegramBotToken?: string | undefined;
  readonly telegramChatId?: string | undefined;
  readonly stibiosWebhookUrl?: string | undefined;
  readonly stibiosWebhookSecret?: string | undefined;
}

export type NivelAlertaCuota = 'aviso_70' | 'aviso_90' | 'limite_diario' | 'cuota_429';

export interface DependenciasComponer {
  readonly fetchFn?: typeof fetch;
  readonly llamarGeminiFn?: (
    entrada: EntradaComponer,
    apiKey: string,
  ) => Promise<Record<string, unknown> | null>;
  readonly ahoraFn?: () => Date;
  readonly ipCliente?: string | undefined;
}

const ESQUEMA_PROPUESTA_GEMINI = {
  type: 'object',
  properties: {
    plantillaId: {
      type: 'string',
      enum: ['editorial-papel', 'polaroid-diario', 'nocturno-oled'],
    },
    area: {
      type: 'string',
      enum: ['salud', 'dinero', 'viajes', 'carrera', 'hogar', 'relaciones', 'aprendizaje', 'ocio'],
    },
    titulo: {
      type: 'string',
      description: 'Titular editorial corto en mayúsculas, máximo 24 caracteres, con el año.',
    },
    frases: {
      type: 'array',
      items: { type: 'string' },
      description: 'Exactamente 2 frases cortas, realistas y accionables en español de España.',
    },
    metasPlan: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          titulo: { type: 'string' },
          mes: { type: 'integer' },
          area: {
            type: 'string',
            enum: [
              'salud',
              'dinero',
              'viajes',
              'carrera',
              'hogar',
              'relaciones',
              'aprendizaje',
              'ocio',
            ],
          },
        },
        required: ['titulo', 'mes', 'area'],
      },
      description: 'Entre 2 y 4 metas concretas repartidas por meses del año (1 a 12).',
    },
  },
  required: ['plantillaId', 'area', 'titulo', 'frases', 'metasPlan'],
};

const INSTRUCCION_SISTEMA = [
  'Eres editor editorial de una app española de vision boards y planificación personal.',
  'A partir del breve resumen del usuario y el año objetivo, propón un diseño sobrio y realista en español de España.',
  'Reglas estrictas:',
  '- Nunca prometas resultados ni uses lenguaje de manifestación o atracción ("atrae", "universo", "garantiza").',
  '- Usa hábitos y acciones concretas, tono cercano y sereno.',
  '- Titular corto (máx. 24 caracteres). Frases cortas (máx. 65 caracteres cada una).',
  '- Devuelve solo JSON válido que cumpla el esquema indicado.',
].join('\n');

/** Valida y sanitiza la entrada JSON sin aceptar payloads grandes ni campos de imagen. */
export function validarEntradaComponer(cuerpo: unknown): EntradaComponer | null {
  if (!cuerpo || typeof cuerpo !== 'object') return null;
  const obj = cuerpo as Record<string, unknown>;

  if (typeof obj.resumen !== 'string') return null;
  const resumen = obj.resumen.trim().slice(0, MAX_CARACTERES_RESUMEN);
  if (resumen.length === 0) return null;

  const orientCrudas =
    obj.orientaciones && typeof obj.orientaciones === 'object'
      ? (obj.orientaciones as Record<string, unknown>)
      : {};

  const aEntero = (v: unknown): number =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(30, Math.round(v))) : 0;

  const verticales = aEntero(orientCrudas.verticales);
  const horizontales = aEntero(orientCrudas.horizontales);
  const cuadradas = aEntero(orientCrudas.cuadradas);
  const total = Math.max(aEntero(orientCrudas.total), verticales + horizontales + cuadradas);

  const anioDefecto = obtenerAnioObjetivo();
  const anio =
    typeof obj.anio === 'number' &&
    Number.isInteger(obj.anio) &&
    obj.anio >= 2025 &&
    obj.anio <= 2035
      ? obj.anio
      : anioDefecto;

  return {
    resumen,
    orientaciones: { verticales, horizontales, cuadradas, total },
    anio,
  };
}

/** Normaliza la respuesta cruda del modelo y garantiza invariantes del dominio. */
export function sanitizarPropuestaIA(
  cruda: Record<string, unknown>,
  resumen: string,
  anio: number,
): PropuestaComposicion {
  const respaldo = generarPropuestaLocal(resumen, anio, 0);

  const plantillaId =
    typeof cruda.plantillaId === 'string' &&
    PLANTILLAS_VALIDAS.has(cruda.plantillaId as PlantillaSoportadaId)
      ? (cruda.plantillaId as PlantillaSoportadaId)
      : respaldo.plantillaId;

  const area =
    typeof cruda.area === 'string' && AREAS_VALIDAS.has(cruda.area as AreaVida)
      ? (cruda.area as AreaVida)
      : respaldo.area;

  const titulo =
    typeof cruda.titulo === 'string' && cruda.titulo.trim().length > 0
      ? cruda.titulo.trim().slice(0, 32)
      : respaldo.titulo;

  const frases = Array.isArray(cruda.frases)
    ? cruda.frases
        .filter((f): f is string => typeof f === 'string' && f.trim().length > 0)
        .map((f) => f.trim().slice(0, 80))
        .slice(0, 2)
    : [];

  const metasPlan: MetaSugerida[] = Array.isArray(cruda.metasPlan)
    ? cruda.metasPlan
        .map((item): MetaSugerida | null => {
          if (!item || typeof item !== 'object') return null;
          const m = item as Record<string, unknown>;
          const t = typeof m.titulo === 'string' ? m.titulo.trim().slice(0, 80) : '';
          const mes = typeof m.mes === 'number' && esNumeroMes(m.mes) ? (m.mes as NumeroMes) : null;
          const a =
            typeof m.area === 'string' && AREAS_VALIDAS.has(m.area as AreaVida)
              ? (m.area as AreaVida)
              : area;
          if (!t || !mes) return null;
          return { titulo: t, mes, area: a };
        })
        .filter((m): m is MetaSugerida => m !== null)
        .slice(0, 4)
    : [];

  return {
    modo: 'ia',
    plantillaId,
    area,
    titulo,
    frases: frases.length > 0 ? frases : respaldo.frases,
    metasPlan: metasPlan.length > 0 ? metasPlan : respaldo.metasPlan,
  };
}

function formatearFechaUTC(fecha: Date): string {
  return fecha.toISOString().slice(0, 10);
}

async function fetchConTimeout(
  fetchFn: typeof fetch,
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controlador = new AbortController();
  const temporizador = setTimeout(() => controlador.abort(), timeoutMs);
  try {
    return await fetchFn(url, { ...init, signal: controlador.signal });
  } finally {
    clearTimeout(temporizador);
  }
}

async function incrementarContadoresRedis(
  fetchFn: typeof fetch,
  env: ConfigEntornoComponer,
  fecha: string,
  horaIso: string,
  ipCliente?: string,
): Promise<{ readonly usoDiario: number | null; readonly usoIpHora: number | null }> {
  if (!env.upstashRedisUrl || !env.upstashRedisToken) {
    return { usoDiario: null, usoIpHora: null };
  }
  const base = env.upstashRedisUrl.replace(/\/+$/, '');
  const claveDia = `vb:ia:dia:${fecha}`;
  const comandos: (string | number)[][] = [
    ['INCR', claveDia],
    ['EXPIRE', claveDia, TTL_CLAVES_DIARIAS_SEG],
  ];

  // Hasheamos la IP para no guardar direcciones IP en claro en Redis.
  if (ipCliente) {
    const hashIp = createHash('sha256').update(ipCliente).digest('hex').slice(0, 16);
    const claveIp = `vb:ia:ip:${hashIp}:${horaIso}`;
    comandos.push(['INCR', claveIp], ['EXPIRE', claveIp, TTL_CLAVES_HORA_SEG]);
  }

  try {
    const res = await fetchConTimeout(
      fetchFn,
      `${base}/pipeline`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.upstashRedisToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(comandos),
      },
      TIMEOUT_REDIS_MS,
    );
    if (!res.ok) return { usoDiario: null, usoIpHora: null };
    const datos = (await res.json()) as { result?: unknown }[];
    const usoDiario = typeof datos?.[0]?.result === 'number' ? datos[0].result : null;
    const usoIpHora = ipCliente && typeof datos?.[2]?.result === 'number' ? datos[2].result : null;
    return { usoDiario, usoIpHora };
  } catch {
    return { usoDiario: null, usoIpHora: null };
  }
}

/**
 * Reserva el envío de una alerta (máx. 1 vez por umbral y día).
 * Usa dedupe en memoria como primera barrera (protege si Redis falta o falla) y Redis SET NX
 * para coordinar entre instancias serverless.
 */
async function reservarEnvioAlerta(
  fetchFn: typeof fetch,
  env: ConfigEntornoComponer,
  nivel: NivelAlertaCuota,
  fecha: string,
): Promise<boolean> {
  const claveMemoria = `${nivel}:${fecha}`;
  if (alertasEnviadasEnMemoria.has(claveMemoria)) return false;

  if (!env.upstashRedisUrl || !env.upstashRedisToken) {
    alertasEnviadasEnMemoria.add(claveMemoria);
    return true;
  }

  const base = env.upstashRedisUrl.replace(/\/+$/, '');
  const clave = `vb:ia:alerta:${nivel}:${fecha}`;

  try {
    const res = await fetchConTimeout(
      fetchFn,
      `${base}/pipeline`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.upstashRedisToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify([['SET', clave, '1', 'EX', TTL_CLAVES_DIARIAS_SEG, 'NX']]),
      },
      TIMEOUT_REDIS_MS,
    );
    if (!res.ok) {
      alertasEnviadasEnMemoria.add(claveMemoria);
      return true;
    }
    const datos = (await res.json()) as { result?: unknown }[];
    const reservada = datos?.[0]?.result === 'OK';
    alertasEnviadasEnMemoria.add(claveMemoria);
    return reservada;
  } catch {
    alertasEnviadasEnMemoria.add(claveMemoria);
    return true;
  }
}

/** Envía aviso en paralelo a Telegram y al webhook opcional de `stibios-agents` sin bloquear ni fallar. */
export async function enviarAlertasCuota(
  fetchFn: typeof fetch,
  env: ConfigEntornoComponer,
  datos: {
    readonly nivel: NivelAlertaCuota;
    readonly usoDiario: number | null;
    readonly limiteDiario: number;
    readonly fecha: string;
  },
): Promise<void> {
  const debeEnviar = await reservarEnvioAlerta(fetchFn, env, datos.nivel, datos.fecha);
  if (!debeEnviar) return;

  const etiquetas: Record<NivelAlertaCuota, string> = {
    aviso_70: '⚠️ Vision Board IA al 70 % de cuota diaria',
    aviso_90: '🔥 Vision Board IA al 90 % de cuota diaria',
    limite_diario: '🛑 Vision Board IA alcanzó el límite suave diario (fallback local activo)',
    cuota_429: '🛑 Google Gemini devolvió 429 (fallback local activo)',
  };

  const usoTexto =
    datos.usoDiario !== null ? `${datos.usoDiario}/${datos.limiteDiario}` : `sin contador Redis`;
  const mensaje = `${etiquetas[datos.nivel]}\nFecha: ${datos.fecha}\nUso hoy: ${usoTexto}\nSiguiente paso sugerido: valorar activar pago por uso o límite por IP.`;

  const tareas: Promise<unknown>[] = [];

  if (env.telegramBotToken && env.telegramChatId) {
    tareas.push(
      fetchConTimeout(
        fetchFn,
        `https://api.telegram.org/bot${env.telegramBotToken}/sendMessage`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: env.telegramChatId,
            text: mensaje,
          }),
        },
        TIMEOUT_ALERTA_MS,
      ),
    );
  }

  if (env.stibiosWebhookUrl) {
    const cabeceras: Record<string, string> = { 'Content-Type': 'application/json' };
    if (env.stibiosWebhookSecret) {
      cabeceras['x-api-key'] = env.stibiosWebhookSecret;
    }
    tareas.push(
      fetchConTimeout(
        fetchFn,
        env.stibiosWebhookUrl,
        {
          method: 'POST',
          headers: cabeceras,
          body: JSON.stringify({
            source: 'vision-board',
            nivel: datos.nivel,
            mensaje,
            usoDiario: datos.usoDiario,
            limiteDiario: datos.limiteDiario,
            fecha: datos.fecha,
            timestamp: new Date().toISOString(),
          }),
        },
        TIMEOUT_ALERTA_MS,
      ),
    );
  }

  if (tareas.length > 0) {
    await Promise.allSettled(tareas);
  }
}

async function llamarGeminiPorDefecto(
  entrada: EntradaComponer,
  apiKey: string,
): Promise<Record<string, unknown> | null> {
  const ai = new GoogleGenAI({ apiKey });
  const prompt = [
    `Año objetivo: ${entrada.anio}`,
    `Resumen del usuario: ${entrada.resumen}`,
    `Fotos locales disponibles (solo orientación): ${entrada.orientaciones.verticales} verticales, ${entrada.orientaciones.horizontales} horizontales, ${entrada.orientaciones.cuadradas} cuadradas.`,
  ].join('\n');

  const respuesta = await ai.interactions.create(
    {
      model: MODELO_GEMINI_COMPOSICION,
      input: prompt,
      system_instruction: INSTRUCCION_SISTEMA,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: ESQUEMA_PROPUESTA_GEMINI,
      },
    },
    { timeout: TIMEOUT_GEMINI_MS, maxRetries: 0 },
  );

  const texto = respuesta.output_text;
  if (!texto) return null;
  return JSON.parse(texto) as Record<string, unknown>;
}

function esErrorCuota429(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const e = error as { status?: unknown; code?: unknown; message?: unknown };
  if (e.status === 429 || e.code === 429) return true;
  if (typeof e.message === 'string') {
    const m = e.message.toUpperCase();
    return m.includes('429') || m.includes('RESOURCE_EXHAUSTED') || m.includes('QUOTA');
  }
  return false;
}

/**
 * Procesa una petición de composición:
 * - Si no hay clave o se alcanzó el límite suave diario → fallback silencioso local.
 * - Si hay clave → llama a Gemini con timeout y sanitiza la salida; ante error/429 → fallback silencioso local + alerta.
 */
export async function procesarSolicitudComponer(
  entrada: EntradaComponer,
  env: ConfigEntornoComponer,
  deps: DependenciasComponer = {},
): Promise<PropuestaComposicion> {
  const fetchFn = deps.fetchFn ?? fetch;
  const llamarGeminiFn = deps.llamarGeminiFn ?? llamarGeminiPorDefecto;
  const ahora = (deps.ahoraFn ?? (() => new Date()))();
  const fecha = formatearFechaUTC(ahora);
  const horaIso = ahora.toISOString().slice(0, 13);
  const limiteDiario =
    env.limiteDiario && env.limiteDiario > 0 ? env.limiteDiario : LIMITE_DIARIO_POR_DEFECTO;

  if (!env.geminiApiKey) {
    return generarPropuestaLocal(entrada.resumen, entrada.anio, 0);
  }

  const { usoDiario, usoIpHora } = await incrementarContadoresRedis(
    fetchFn,
    env,
    fecha,
    horaIso,
    deps.ipCliente,
  );

  // Techo silencioso anti-bot por IP (15/hora): invisible para usuarias reales, frena bucles curl.
  if (usoIpHora !== null && usoIpHora > LIMITE_ANTIBOT_HORA_POR_IP) {
    return generarPropuestaLocal(entrada.resumen, entrada.anio, 0);
  }

  if (usoDiario !== null) {
    if (usoDiario > limiteDiario) {
      await enviarAlertasCuota(fetchFn, env, {
        nivel: 'limite_diario',
        usoDiario,
        limiteDiario,
        fecha,
      });
      return generarPropuestaLocal(entrada.resumen, entrada.anio, 0);
    }
    const porcentaje = usoDiario / limiteDiario;
    if (porcentaje >= 0.9) {
      await enviarAlertasCuota(fetchFn, env, {
        nivel: 'aviso_90',
        usoDiario,
        limiteDiario,
        fecha,
      });
    } else if (porcentaje >= 0.7) {
      await enviarAlertasCuota(fetchFn, env, {
        nivel: 'aviso_70',
        usoDiario,
        limiteDiario,
        fecha,
      });
    }
  }

  try {
    const cruda = await llamarGeminiFn(entrada, env.geminiApiKey);
    if (!cruda) {
      return generarPropuestaLocal(entrada.resumen, entrada.anio, 0);
    }
    return sanitizarPropuestaIA(cruda, entrada.resumen, entrada.anio);
  } catch (error) {
    if (esErrorCuota429(error)) {
      await enviarAlertasCuota(fetchFn, env, {
        nivel: 'cuota_429',
        usoDiario,
        limiteDiario,
        fecha,
      });
    }
    return generarPropuestaLocal(entrada.resumen, entrada.anio, 0);
  }
}
