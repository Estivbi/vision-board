import type { Paleta } from '../composicion/tipos';
import { DOMINIO_MARCA_AGUA, RUTA_CORTA_MARCA_AGUA } from '../exportacion/constantes';
import { obtenerFormatoPorId } from '../exportacion/formatos';
import {
  compartirODescargarBlob,
  type ResultadoExportacion,
} from '../exportacion/renderExportacion';
import { calcularMarcaAgua, calcularZonaSegura } from '../exportacion/zonaSegura';
import { MESES_ANO, type NumeroMes, type PlanAnual } from './estadoPlanificador';

function cargarImagen(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new window.Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function dibujarMarcaAgua(
  ctx: CanvasRenderingContext2D,
  formato: NonNullable<ReturnType<typeof obtenerFormatoPorId>>,
  paleta: Paleta,
) {
  const marca = calcularMarcaAgua(formato, {
    dominio: DOMINIO_MARCA_AGUA,
    rutaCorta: RUTA_CORTA_MARCA_AGUA,
    esFondoOscuro: paleta.esOscura,
  });
  ctx.save();
  ctx.globalAlpha = marca.opacidad;
  ctx.fillStyle = marca.tono === 'claro' ? '#DCD4C7' : '#3D362F';
  ctx.font = `${marca.tamanoFuente}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textAlign = marca.alineacion;
  ctx.textBaseline = marca.lineaBase;
  ctx.fillText(marca.texto, marca.x, marca.y, formato.ancho * 0.88);
  ctx.restore();
}

function canvasABlobPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('No se pudo generar el fondo del planificador.'));
    }, 'image/png');
  });
}

/**
 * Genera el fondo de pantalla de bloqueo (1170 × 2532) de un mes concreto:
 * respeta la zona superior del reloj (27 %), muestra una foto asociada opcional
 * y las metas del mes con estética editorial + marca de agua discreta sin EXIF.
 */
export async function renderizarFondoMes(params: {
  readonly plan: PlanAnual;
  readonly mes: NumeroMes;
  readonly paleta: Paleta;
  readonly urlsImagenes: Readonly<Record<string, string>>;
}): Promise<ResultadoExportacion> {
  const { plan, mes, paleta, urlsImagenes } = params;
  const formato = obtenerFormatoPorId('movil-iphone')!;
  const { areaUtil } = calcularZonaSegura(formato, { mantenerZonaReloj: true });
  const defMes = MESES_ANO[mes - 1]!;
  const metasMes = plan.metas.filter((m) => m.mes === mes);

  const canvas = document.createElement('canvas');
  canvas.width = formato.ancho;
  canvas.height = formato.alto;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo inicializar el canvas del planificador.');

  try {
    ctx.fillStyle = paleta.fondo;
    ctx.fillRect(0, 0, formato.ancho, formato.alto);

    let cursorY = areaUtil.y + 16;

    // Cabecera editorial del mes
    ctx.fillStyle = paleta.acento;
    ctx.font = '26px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`${plan.ano} · PLAN DEL MES`, areaUtil.x, cursorY);
    cursorY += 44;

    ctx.fillStyle = paleta.tinta;
    ctx.font = '84px Georgia, serif';
    ctx.fillText(defMes.nombre, areaUtil.x, cursorY);
    cursorY += 108;

    ctx.strokeStyle = paleta.borde;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(areaUtil.x, cursorY);
    ctx.lineTo(areaUtil.x + areaUtil.ancho, cursorY);
    ctx.stroke();
    cursorY += 36;

    // Foto destacada del mes (primera meta con imagen o primera foto disponible del tablero)
    const imagenId =
      metasMes.find((m) => m.imagenId && urlsImagenes[m.imagenId])?.imagenId ??
      Object.keys(urlsImagenes)[0];
    if (imagenId && urlsImagenes[imagenId]) {
      const img = await cargarImagen(urlsImagenes[imagenId]!);
      if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
        const altoFoto = 460;
        const ratioImg = img.naturalWidth / img.naturalHeight;
        const ratioCaja = areaUtil.ancho / altoFoto;
        const sw = ratioImg > ratioCaja ? img.naturalHeight * ratioCaja : img.naturalWidth;
        const sh = ratioImg > ratioCaja ? img.naturalHeight : img.naturalWidth / ratioCaja;
        const sx = (img.naturalWidth - sw) / 2;
        const sy = (img.naturalHeight - sh) / 2;

        ctx.save();
        ctx.beginPath();
        ctx.roundRect(areaUtil.x, cursorY, areaUtil.ancho, altoFoto, 16);
        ctx.clip();
        ctx.drawImage(img, sx, sy, sw, sh, areaUtil.x, cursorY, areaUtil.ancho, altoFoto);
        ctx.restore();
        cursorY += altoFoto + 44;
      }
    }

    // Lista editorial de metas del mes
    if (metasMes.length === 0) {
      ctx.fillStyle = paleta.tintaSuave;
      ctx.font = 'italic 38px Georgia, serif';
      ctx.fillText('Un mes con espacio para decidir a tu ritmo.', areaUtil.x, cursorY);
    } else {
      const maxVisibles = Math.min(metasMes.length, 8);
      for (let i = 0; i < maxVisibles; i++) {
        const meta = metasMes[i]!;
        const yFila = cursorY + i * 116;
        if (yFila + 96 > areaUtil.y + areaUtil.alto) break;

        ctx.fillStyle = paleta.superficie;
        ctx.strokeStyle = paleta.borde;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(areaUtil.x, yFila, areaUtil.ancho, 94, 14);
        ctx.fill();
        ctx.stroke();

        // Indicador de completada
        ctx.fillStyle = meta.completada ? paleta.acento : paleta.tintaSuave;
        ctx.font = '32px ui-sans-serif, -apple-system, sans-serif';
        ctx.textBaseline = 'middle';
        ctx.fillText(meta.completada ? '✓' : '○', areaUtil.x + 28, yFila + 47);

        ctx.fillStyle = meta.completada ? paleta.tintaSuave : paleta.tinta;
        ctx.font = '34px Georgia, serif';
        ctx.fillText(meta.titulo, areaUtil.x + 78, yFila + 47, areaUtil.ancho - 108);
      }
    }

    dibujarMarcaAgua(ctx, formato, paleta);

    const blob = await canvasABlobPng(canvas);
    return {
      blob,
      ancho: formato.ancho,
      alto: formato.alto,
      nombreArchivo: `plan-${plan.ano}-${defMes.nombre.toLowerCase()}-1170x2532.png`,
    };
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

/**
 * Genera el fondo de pantalla de bloqueo (1170 × 2532) con los 12 meses de un vistazo
 * en cuadrícula 3×4 limpia, respetando la zona del reloj y con marca de agua discreta.
 */
export async function renderizarFondoAno(params: {
  readonly plan: PlanAnual;
  readonly paleta: Paleta;
}): Promise<ResultadoExportacion> {
  const { plan, paleta } = params;
  const formato = obtenerFormatoPorId('movil-iphone')!;
  const { areaUtil } = calcularZonaSegura(formato, { mantenerZonaReloj: true });

  const canvas = document.createElement('canvas');
  canvas.width = formato.ancho;
  canvas.height = formato.alto;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo inicializar el canvas anual.');

  try {
    ctx.fillStyle = paleta.fondo;
    ctx.fillRect(0, 0, formato.ancho, formato.alto);

    ctx.fillStyle = paleta.tinta;
    ctx.font = '56px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`Plan ${plan.ano}`, areaUtil.x, areaUtil.y + 8);

    const inicioGridY = areaUtil.y + 92;
    const altoGrid = areaUtil.alto - 96;
    const cols = 3;
    const filas = 4;
    const gap = 18;
    const anchoCelda = Math.floor((areaUtil.ancho - gap * (cols - 1)) / cols);
    const altoCelda = Math.floor((altoGrid - gap * (filas - 1)) / filas);

    for (let i = 0; i < MESES_ANO.length; i++) {
      const defMes = MESES_ANO[i]!;
      const col = i % cols;
      const fila = Math.floor(i / cols);
      const x = areaUtil.x + col * (anchoCelda + gap);
      const y = inicioGridY + fila * (altoCelda + gap);
      const metasMes = plan.metas.filter((m) => m.mes === defMes.numero);

      ctx.fillStyle = paleta.superficie;
      ctx.strokeStyle = paleta.borde;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(x, y, anchoCelda, altoCelda, 14);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = paleta.acento;
      ctx.font = '22px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textBaseline = 'top';
      ctx.fillText(defMes.corto, x + 18, y + 18);

      const maxPorCelda = 4;
      for (let j = 0; j < Math.min(metasMes.length, maxPorCelda); j++) {
        const meta = metasMes[j]!;
        ctx.fillStyle = meta.completada ? paleta.tintaSuave : paleta.tinta;
        ctx.font = '24px ui-sans-serif, -apple-system, sans-serif';
        const prefijo = meta.completada ? '✓ ' : '· ';
        ctx.fillText(`${prefijo}${meta.titulo}`, x + 18, y + 58 + j * 42, anchoCelda - 34);
      }

      if (metasMes.length > maxPorCelda) {
        ctx.fillStyle = paleta.tintaSuave;
        ctx.font = '20px ui-monospace, Menlo, monospace';
        ctx.fillText(`+${metasMes.length - maxPorCelda} más`, x + 18, y + altoCelda - 36);
      }
    }

    dibujarMarcaAgua(ctx, formato, paleta);

    const blob = await canvasABlobPng(canvas);
    return {
      blob,
      ancho: formato.ancho,
      alto: formato.alto,
      nombreArchivo: `plan-anual-${plan.ano}-1170x2532.png`,
    };
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

export async function exportarYCompartirFondoMes(params: {
  readonly plan: PlanAnual;
  readonly mes: NumeroMes;
  readonly paleta: Paleta;
  readonly urlsImagenes: Readonly<Record<string, string>>;
}): Promise<'compartido' | 'descargado' | 'cancelado'> {
  const resultado = await renderizarFondoMes(params);
  return compartirODescargarBlob(resultado.blob, resultado.nombreArchivo, true);
}

export async function exportarYCompartirFondoAno(params: {
  readonly plan: PlanAnual;
  readonly paleta: Paleta;
}): Promise<'compartido' | 'descargado' | 'cancelado'> {
  const resultado = await renderizarFondoAno(params);
  return compartirODescargarBlob(resultado.blob, resultado.nombreArchivo, true);
}
