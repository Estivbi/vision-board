import { describe, expect, it } from 'vitest';
import { FORMATOS_EXPORTACION, obtenerFormatoPorId } from './formatos';
import { calcularMarcaAgua, calcularZonaSegura } from './zonaSegura';

describe('zona segura de exportación', () => {
  it('reserva el 27 % superior para el reloj y el 9 % inferior en pantalla de bloqueo por defecto', () => {
    const iphone = obtenerFormatoPorId('movil-iphone')!;
    const resultado = calcularZonaSegura(iphone);

    expect(resultado.zonaReloj).not.toBeNull();
    expect(resultado.zonaReloj?.y).toBe(0);
    expect(resultado.zonaReloj?.alto).toBe(Math.round(iphone.alto * 0.27));
    expect(resultado.zonaInferior.alto).toBe(Math.round(iphone.alto * 0.09));

    expect(resultado.areaUtil.y).toBe(resultado.zonaReloj!.alto);
    expect(resultado.areaUtil.y + resultado.areaUtil.alto).toBeLessThanOrEqual(
      resultado.zonaInferior.y,
    );
    expect(resultado.areaUtil.x).toBe(Math.round(iphone.ancho * 0.06));
  });

  it('permite desactivar la zona del reloj en móvil y recupera ese espacio para el área útil', () => {
    const iphone = obtenerFormatoPorId('movil-iphone')!;
    const conReloj = calcularZonaSegura(iphone, { mantenerZonaReloj: true });
    const sinReloj = calcularZonaSegura(iphone, { mantenerZonaReloj: false });

    expect(sinReloj.zonaReloj).toBeNull();
    expect(sinReloj.areaUtil.y).toBeLessThan(conReloj.areaUtil.y);
    expect(sinReloj.areaUtil.alto).toBeGreaterThan(conReloj.areaUtil.alto);
  });

  it('no activa la zona del reloj por defecto en formatos no pensados para pantalla de bloqueo', () => {
    const escritorio = obtenerFormatoPorId('escritorio')!;
    const resultado = calcularZonaSegura(escritorio);

    expect(resultado.zonaReloj).toBeNull();
    expect(resultado.areaUtil.x).toBeGreaterThan(0);
    expect(resultado.areaUtil.y).toBeGreaterThan(0);
  });

  it('mantiene el área útil dentro de los límites del lienzo para los 8 formatos', () => {
    for (const formato of FORMATOS_EXPORTACION) {
      const { areaUtil, zonaInferior } = calcularZonaSegura(formato);
      expect(areaUtil.x).toBeGreaterThanOrEqual(0);
      expect(areaUtil.y).toBeGreaterThanOrEqual(0);
      expect(areaUtil.ancho).toBeGreaterThan(0);
      expect(areaUtil.alto).toBeGreaterThan(0);
      expect(areaUtil.x + areaUtil.ancho).toBeLessThanOrEqual(formato.ancho);
      expect(areaUtil.y + areaUtil.alto).toBeLessThanOrEqual(zonaInferior.y);
      expect(zonaInferior.y + zonaInferior.alto).toBeLessThanOrEqual(formato.alto);
    }
  });
});

describe('marca de agua discreta', () => {
  it('se coloca centrada dentro de la zona inferior segura con opacidad 0.6 y ruta corta', () => {
    const iphone = obtenerFormatoPorId('movil-iphone')!;
    const { areaUtil, zonaInferior } = calcularZonaSegura(iphone);
    const marca = calcularMarcaAgua(iphone, { dominio: 'visionboard.app', rutaCorta: '/m' });

    expect(marca.texto).toBe('visionboard.app/m');
    expect(marca.opacidad).toBe(0.6);
    expect(marca.alineacion).toBe('center');
    expect(marca.lineaBase).toBe('middle');
    expect(marca.tono).toBe('oscuro');
    expect(marca.x).toBe(Math.round(iphone.ancho / 2));
    expect(marca.y - marca.tamanoFuente / 2).toBeGreaterThanOrEqual(areaUtil.y + areaUtil.alto);
    expect(marca.y - marca.tamanoFuente / 2).toBeGreaterThanOrEqual(zonaInferior.y);
    expect(marca.y + marca.tamanoFuente / 2).toBeLessThanOrEqual(iphone.alto);
  });

  it('adapta el tono sobre fondos oscuros y normaliza protocolo y barras del dominio', () => {
    const android = obtenerFormatoPorId('movil-android')!;
    const marca = calcularMarcaAgua(android, {
      dominio: 'https://visionboard.app/',
      rutaCorta: 'm',
      esFondoOscuro: true,
    });

    expect(marca.texto).toBe('visionboard.app/m');
    expect(marca.tono).toBe('claro');
  });

  it('coloca la firma de Stories 9:16 por encima de la barra inferior de Instagram (~300 px)', () => {
    const stories = obtenerFormatoPorId('movil-generico')!;
    const { areaUtil, zonaInferior } = calcularZonaSegura(stories);
    const marca = calcularMarcaAgua(stories, { dominio: 'stibios · @caroldev3', rutaCorta: '' });

    expect(marca.texto).toBe('stibios · @caroldev3');
    expect(marca.y).toBeGreaterThanOrEqual(areaUtil.y + areaUtil.alto);
    expect(marca.y).toBeGreaterThanOrEqual(zonaInferior.y);
    // Queda por encima de los ~300 px inferiores donde va la caja "Enviar mensaje" de Instagram
    expect(stories.alto - marca.y).toBeGreaterThanOrEqual(300);
  });

  it('rechaza un dominio vacío para no emitir una ruta huérfana', () => {
    const android = obtenerFormatoPorId('movil-android')!;
    expect(() => calcularMarcaAgua(android, { dominio: '   ' })).toThrow();
  });
});
