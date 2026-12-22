import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  limpiarCacheAlertasEnMemoria,
  procesarSolicitudComponer,
  sanitizarPropuestaIA,
  validarEntradaComponer,
  type ConfigEntornoComponer,
} from './componerIA';

describe('componerIA (endpoint híbrido con fallback silencioso y alertas)', () => {
  beforeEach(() => {
    limpiarCacheAlertasEnMemoria();
  });
  it('valida la entrada y recorta resúmenes largos sin aceptar payloads vacíos', () => {
    expect(validarEntradaComponer(null)).toBeNull();
    expect(validarEntradaComponer({ resumen: '   ' })).toBeNull();

    const valida = validarEntradaComponer({
      resumen: 'Viajar a Japón y ahorrar cada mes',
      orientaciones: { verticales: 2, horizontales: 1, cuadradas: 0, total: 3 },
      anio: 2027,
    });
    expect(valida).toEqual({
      resumen: 'Viajar a Japón y ahorrar cada mes',
      orientaciones: { verticales: 2, horizontales: 1, cuadradas: 0, total: 3 },
      anio: 2027,
    });
  });

  it('hace fallback silencioso al compositor local cuando no hay GEMINI_API_KEY', async () => {
    const entrada = validarEntradaComponer({
      resumen: 'Ahorrar una parte fija cada mes',
      anio: 2027,
    })!;
    const resultado = await procesarSolicitudComponer(entrada, {});
    expect(resultado.modo).toBe('local');
    expect(resultado.area).toBe('dinero');
    expect(resultado.frases.length).toBeGreaterThanOrEqual(1);
  });

  it('sanitiza la propuesta devuelta por Gemini y mantiene invariantes de dominio', () => {
    const limpia = sanitizarPropuestaIA(
      {
        plantillaId: 'polaroid-diario',
        area: 'viajes',
        titulo: 'JAPÓN 2027',
        frases: ['Reservar billetes en primavera', 'Aprender frases básicas'],
        metasPlan: [
          { titulo: 'Ahorrar para el vuelo', mes: 2, area: 'viajes' },
          { titulo: 'Dato inválido', mes: 99, area: 'viajes' },
        ],
      },
      'Viajar a Japón',
      2027,
    );

    expect(limpia.modo).toBe('ia');
    expect(limpia.plantillaId).toBe('polaroid-diario');
    expect(limpia.titulo).toBe('JAPÓN 2027');
    expect(limpia.metasPlan).toEqual([{ titulo: 'Ahorrar para el vuelo', mes: 2, area: 'viajes' }]);
  });

  it('envía alerta a Telegram y stibios-agents al cruzar 90 % y sigue respondiendo con IA', async () => {
    const llamadasFetch: { url: string; body: string }[] = [];
    const fetchMock = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const urlStr = String(url);
      llamadasFetch.push({ url: urlStr, body: String(init?.body ?? '') });
      if (urlStr.endsWith('/pipeline') && String(init?.body).includes('INCR')) {
        return new Response(JSON.stringify([{ result: 90 }, { result: 1 }]), { status: 200 });
      }
      if (urlStr.endsWith('/pipeline') && String(init?.body).includes('SET')) {
        return new Response(JSON.stringify([{ result: 'OK' }]), { status: 200 });
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }) as unknown as typeof fetch;

    const env: ConfigEntornoComponer = {
      geminiApiKey: 'test-key',
      limiteDiario: 100,
      upstashRedisUrl: 'https://redis.ejemplo.test',
      upstashRedisToken: 'token-redis',
      telegramBotToken: 'bot-token',
      telegramChatId: '12345',
      stibiosWebhookUrl: 'https://agents.stibios.test/v1/alerts',
      stibiosWebhookSecret: 'secreto-webhook',
    };

    const entrada = validarEntradaComponer({ resumen: 'Correr 3 días a la semana', anio: 2027 })!;
    const resultado = await procesarSolicitudComponer(entrada, env, {
      fetchFn: fetchMock,
      llamarGeminiFn: async () => ({
        plantillaId: 'editorial-papel',
        area: 'salud',
        titulo: 'RITMO 2027',
        frases: ['Salir a correr lunes, miércoles y viernes', 'Dormir ocho horas'],
        metasPlan: [{ titulo: 'Completar 5 km sin parar', mes: 3, area: 'salud' }],
      }),
      ahoraFn: () => new Date('2026-12-22T10:00:00Z'),
    });

    expect(resultado.modo).toBe('ia');
    expect(llamadasFetch.some((l) => l.url.includes('api.telegram.org'))).toBe(true);
    expect(llamadasFetch.some((l) => l.url.includes('agents.stibios.test'))).toBe(true);
  });

  it('degrada en silencio a local y dispara alerta ante un 429 de Google Gemini', async () => {
    const urlsLlamadas: string[] = [];
    const fetchMock = vi.fn(async (url: string | URL | Request) => {
      urlsLlamadas.push(String(url));
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    }) as unknown as typeof fetch;

    const entrada = validarEntradaComponer({ resumen: 'Estudiar oposiciones', anio: 2027 })!;
    const resultado = await procesarSolicitudComponer(
      entrada,
      {
        geminiApiKey: 'test-key',
        telegramBotToken: 'bot-token',
        telegramChatId: '12345',
      },
      {
        fetchFn: fetchMock,
        llamarGeminiFn: async () => {
          throw { status: 429, message: 'RESOURCE_EXHAUSTED' };
        },
      },
    );

    expect(resultado.modo).toBe('local');
    expect(resultado.area).toBe('aprendizaje');
    expect(urlsLlamadas.some((u) => u.includes('api.telegram.org'))).toBe(true);

    // Un segundo 429 en la misma instancia y día no vuelve a disparar alerta (sin spam)
    const llamadasAntes = urlsLlamadas.length;
    await procesarSolicitudComponer(
      entrada,
      {
        geminiApiKey: 'test-key',
        telegramBotToken: 'bot-token',
        telegramChatId: '12345',
      },
      {
        fetchFn: fetchMock,
        llamarGeminiFn: async () => {
          throw { status: 429, message: 'RESOURCE_EXHAUSTED' };
        },
      },
    );
    expect(urlsLlamadas.length).toBe(llamadasAntes);
  });
});
