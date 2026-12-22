import type { APIRoute } from 'astro';
import {
  LIMITE_DIARIO_POR_DEFECTO,
  procesarSolicitudComponer,
  validarEntradaComponer,
  type ConfigEntornoComponer,
} from '../../servidor/componerIA';

/**
 * Única ruta serverless del proyecto (Vercel Function).
 * Solo recibe un resumen breve de texto y conteo de orientaciones — nunca fotos.
 */
export const prerender = false;

const MAX_BYTES_CUERPO = 4096;

function leerEntorno(): ConfigEntornoComponer {
  const limiteCrudo = Number(process.env.GEMINI_DAILY_SOFT_LIMIT ?? LIMITE_DIARIO_POR_DEFECTO);
  return {
    geminiApiKey: process.env.GEMINI_API_KEY,
    limiteDiario:
      Number.isFinite(limiteCrudo) && limiteCrudo > 0 ? limiteCrudo : LIMITE_DIARIO_POR_DEFECTO,
    upstashRedisUrl: process.env.UPSTASH_REDIS_REST_URL,
    upstashRedisToken: process.env.UPSTASH_REDIS_REST_TOKEN,
    telegramBotToken: process.env.TELEGRAM_BOT_TOKEN,
    telegramChatId: process.env.TELEGRAM_CHAT_ID,
    stibiosWebhookUrl: process.env.STIBIOS_ALERT_WEBHOOK_URL,
    stibiosWebhookSecret: process.env.STIBIOS_ALERT_WEBHOOK_SECRET,
  };
}

export const POST: APIRoute = async ({ request }) => {
  const contentLength = Number(request.headers.get('content-length') ?? 0);
  if (contentLength > MAX_BYTES_CUERPO) {
    return new Response(JSON.stringify({ error: 'Payload demasiado grande' }), {
      status: 413,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }

  let cuerpo: unknown;
  try {
    const texto = await request.text();
    if (texto.length > MAX_BYTES_CUERPO) {
      return new Response(JSON.stringify({ error: 'Payload demasiado grande' }), {
        status: 413,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      });
    }
    cuerpo = JSON.parse(texto);
  } catch {
    return new Response(JSON.stringify({ error: 'JSON inválido' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }

  const entrada = validarEntradaComponer(cuerpo);
  if (!entrada) {
    return new Response(JSON.stringify({ error: 'Resumen vacío o inválido' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    });
  }

  const ipCruda =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    request.headers.get('x-real-ip')?.trim() ??
    undefined;

  const propuesta = await procesarSolicitudComponer(entrada, leerEntorno(), {
    ipCliente: ipCruda,
  });

  return new Response(JSON.stringify(propuesta), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
};
