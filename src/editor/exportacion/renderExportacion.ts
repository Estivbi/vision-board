import type {
  FormatoExportacion,
  Paleta,
  PiezaImagen,
  PiezaTexto,
  Plantilla,
  Tablero,
} from '../composicion/tipos';
import {
  adaptarPiezasAFormato,
  calcularEscalaSeguraCanvas,
  construirNombreArchivoExportacion,
} from './adaptarFormato';
import { DOMINIO_MARCA_AGUA, RUTA_CORTA_MARCA_AGUA } from './constantes';
import { calcularMarcaAgua } from './zonaSegura';

export type TipoArchivoExportacion = 'png' | 'jpg';

export interface ResultadoExportacion {
  readonly blob: Blob;
  readonly ancho: number;
  readonly alto: number;
  readonly nombreArchivo: string;
}

function cargarImagenHtml(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new window.Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function trazarRectanguloRedondeado(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  ancho: number,
  alto: number,
  radio: number,
) {
  const r = Math.max(0, Math.min(radio, ancho / 2, alto / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + ancho - r, y);
  ctx.quadraticCurveTo(x + ancho, y, x + ancho, y + r);
  ctx.lineTo(x + ancho, y + alto - r);
  ctx.quadraticCurveTo(x + ancho, y + alto, x + ancho - r, y + alto);
  ctx.lineTo(x + r, y + alto);
  ctx.quadraticCurveTo(x, y + alto, x, y + alto - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function calcularRecorteCover(
  imgAncho: number,
  imgAlto: number,
  cajaAncho: number,
  cajaAlto: number,
) {
  const ratioImg = imgAncho / imgAlto;
  const ratioCaja = cajaAncho / cajaAlto;

  if (ratioImg > ratioCaja) {
    const anchoRecorte = imgAlto * ratioCaja;
    return {
      sx: (imgAncho - anchoRecorte) / 2,
      sy: 0,
      sw: anchoRecorte,
      sh: imgAlto,
    };
  }
  const altoRecorte = imgAncho / ratioCaja;
  return {
    sx: 0,
    sy: (imgAlto - altoRecorte) / 2,
    sw: imgAncho,
    sh: altoRecorte,
  };
}

function dividirLineas(
  ctx: CanvasRenderingContext2D,
  texto: string,
  anchoMaximo: number,
): string[] {
  const palabras = texto.trim().split(/\s+/);
  if (palabras.length === 0 || (palabras.length === 1 && palabras[0] === '')) return [];

  const lineas: string[] = [];
  let lineaActual = palabras[0]!;

  for (let i = 1; i < palabras.length; i++) {
    const candidata = `${lineaActual} ${palabras[i]!}`;
    if (ctx.measureText(candidata).width <= anchoMaximo) {
      lineaActual = candidata;
    } else {
      lineas.push(lineaActual);
      lineaActual = palabras[i]!;
    }
  }
  lineas.push(lineaActual);
  return lineas;
}

function dibujarPiezaImagen(
  ctx: CanvasRenderingContext2D,
  pieza: PiezaImagen,
  img: HTMLImageElement | null,
  plantilla: Plantilla,
  paleta: Paleta,
  armonizar: boolean,
) {
  const esPolaroid = plantilla.marco === 'polaroid';
  const padLateral = esPolaroid ? Math.max(10, Math.round(pieza.ancho * 0.045)) : 0;
  const padInferior = esPolaroid ? Math.max(36, Math.round(pieza.alto * 0.14)) : 0;
  const fotoAncho = Math.max(10, pieza.ancho - padLateral * 2);
  const fotoAlto = Math.max(10, pieza.alto - padLateral - padInferior);
  const radioMarco = plantilla.radioEsquina * 2;
  const radioFoto = esPolaroid ? 2 : radioMarco;

  ctx.save();
  ctx.translate(pieza.x + pieza.ancho / 2, pieza.y + pieza.alto / 2);
  ctx.rotate((pieza.rotacion * Math.PI) / 180);
  ctx.translate(-pieza.ancho / 2, -pieza.alto / 2);

  // Marco con sombra suave
  ctx.save();
  ctx.shadowColor = 'rgba(30, 27, 24, 0.22)';
  ctx.shadowBlur = esPolaroid ? 22 : 10;
  ctx.shadowOffsetY = esPolaroid ? 10 : 4;
  trazarRectanguloRedondeado(ctx, 0, 0, pieza.ancho, pieza.alto, radioMarco);
  ctx.fillStyle = esPolaroid ? '#FFFDF9' : paleta.superficie;
  ctx.fill();
  ctx.restore();

  // Foto recortada sin deformación (cover)
  ctx.save();
  trazarRectanguloRedondeado(ctx, padLateral, padLateral, fotoAncho, fotoAlto, radioFoto);
  ctx.clip();

  if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
    if (armonizar) {
      const a = plantilla.armonizacion;
      ctx.filter = `sepia(${a.sepia}) saturate(${a.saturacion}) contrast(${a.contraste}) brightness(${a.brillo})`;
    }
    const { sx, sy, sw, sh } = calcularRecorteCover(
      img.naturalWidth,
      img.naturalHeight,
      fotoAncho,
      fotoAlto,
    );
    ctx.drawImage(img, sx, sy, sw, sh, padLateral, padLateral, fotoAncho, fotoAlto);
    ctx.filter = 'none';

    if (armonizar) {
      ctx.fillStyle = paleta.esOscura ? 'rgba(19, 18, 17, 0.14)' : 'rgba(184, 93, 59, 0.06)';
      ctx.fillRect(padLateral, padLateral, fotoAncho, fotoAlto);
    }
  } else {
    ctx.fillStyle = paleta.borde;
    ctx.fillRect(padLateral, padLateral, fotoAncho, fotoAlto);
  }
  ctx.restore();

  if (esPolaroid && pieza.pie) {
    const tamanoPie = Math.max(16, Math.round(pieza.ancho * 0.055));
    ctx.fillStyle = '#4F463D';
    ctx.font = `italic ${tamanoPie}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(pieza.pie, pieza.ancho / 2, pieza.alto - padInferior + 6, fotoAncho);
  }

  ctx.restore();
}

function dibujarPiezaTexto(
  ctx: CanvasRenderingContext2D,
  pieza: PiezaTexto,
  plantilla: Plantilla,
  paleta: Paleta,
) {
  ctx.save();
  ctx.translate(pieza.x + pieza.ancho / 2, pieza.y + pieza.alto / 2);
  ctx.rotate((pieza.rotacion * Math.PI) / 180);
  ctx.translate(-pieza.ancho / 2, -pieza.alto / 2);

  trazarRectanguloRedondeado(ctx, 0, 0, pieza.ancho, pieza.alto, plantilla.radioEsquina * 2);
  ctx.save();
  ctx.globalAlpha = pieza.variante === 'cita' ? 0.92 : 0.78;
  ctx.fillStyle = paleta.superficie;
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = paleta.borde;
  ctx.lineWidth = 2;
  ctx.stroke();

  const tamanoBase = pieza.variante === 'titulo' ? 64 : pieza.variante === 'cita' ? 48 : 32;
  const fuente =
    pieza.variante === 'etiqueta'
      ? `${tamanoBase}px ui-monospace, Menlo, monospace`
      : `${pieza.variante === 'cita' ? 'italic ' : ''}${tamanoBase}px Georgia, serif`;

  ctx.font = fuente;
  ctx.fillStyle = pieza.color ?? paleta.tinta;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const padding = 24;
  const lineas = dividirLineas(ctx, pieza.contenido, Math.max(40, pieza.ancho - padding * 2));
  const interlineado = Math.round(tamanoBase * 1.25);
  const altoTotal = lineas.length * interlineado;
  const inicioY = (pieza.alto - altoTotal) / 2 + interlineado / 2;

  for (let i = 0; i < lineas.length; i++) {
    ctx.fillText(
      lineas[i]!,
      pieza.ancho / 2,
      inicioY + i * interlineado,
      pieza.ancho - padding * 2,
    );
  }

  ctx.restore();
}

/**
 * Renderiza el tablero en un `<canvas>` offscreen limpio (sin guías ni reloj),
 * aplica obligatoriamente la marca de agua discreta en la zona inferior segura
 * y genera un Blob PNG o JPEG sin metadatos EXIF.
 */
export async function renderizarTableroAExportar(params: {
  readonly tablero: Tablero;
  readonly formatoOrigen: FormatoExportacion;
  readonly formatoDestino: FormatoExportacion;
  readonly plantilla: Plantilla;
  readonly paleta: Paleta;
  readonly urlsImagenes: Readonly<Record<string, string>>;
  readonly tipoArchivo: TipoArchivoExportacion;
  readonly mantenerZonaRelojDestino?: boolean;
}): Promise<ResultadoExportacion> {
  const {
    tablero,
    formatoOrigen,
    formatoDestino,
    plantilla,
    paleta,
    urlsImagenes,
    tipoArchivo,
    mantenerZonaRelojDestino,
  } = params;

  const escalaSegura = calcularEscalaSeguraCanvas(formatoDestino.ancho, formatoDestino.alto);
  const anchoFinal = Math.floor(formatoDestino.ancho * escalaSegura);
  const altoFinal = Math.floor(formatoDestino.alto * escalaSegura);

  const canvas = document.createElement('canvas');
  canvas.width = anchoFinal;
  canvas.height = altoFinal;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('No se pudo inicializar el canvas de exportación en este navegador.');
  }

  ctx.scale(escalaSegura, escalaSegura);

  // 1. Fondo del tablero
  if (tablero.fondo.tipo === 'degradado') {
    const grad = ctx.createLinearGradient(0, 0, 0, formatoDestino.alto);
    grad.addColorStop(0, tablero.fondo.desde);
    grad.addColorStop(1, tablero.fondo.hasta);
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = tablero.fondo.tipo === 'color' ? tablero.fondo.color : paleta.fondo;
  }
  ctx.fillRect(0, 0, formatoDestino.ancho, formatoDestino.alto);

  // 2. Adaptación de piezas al formato destino sin mutar el tablero del editor
  const piezasExport = adaptarPiezasAFormato(tablero.piezas, formatoOrigen, formatoDestino, {
    mantenerZonaRelojOrigen: tablero.mantenerZonaReloj,
    mantenerZonaRelojDestino: mantenerZonaRelojDestino ?? formatoDestino.esPantallaBloqueo,
  });

  // Precargamos imágenes referenciadas en paralelo
  const imagenesCargadas = new Map<string, HTMLImageElement | null>();
  await Promise.all(
    piezasExport
      .filter((p): p is PiezaImagen => p.tipo === 'imagen')
      .map(async (pieza) => {
        if (imagenesCargadas.has(pieza.imagenId)) return;
        const url = urlsImagenes[pieza.imagenId];
        imagenesCargadas.set(pieza.imagenId, url ? await cargarImagenHtml(url) : null);
      }),
  );

  for (const pieza of piezasExport) {
    if (pieza.tipo === 'imagen') {
      dibujarPiezaImagen(
        ctx,
        pieza,
        imagenesCargadas.get(pieza.imagenId) ?? null,
        plantilla,
        paleta,
        tablero.armonizarColor,
      );
    } else if (pieza.tipo === 'texto') {
      dibujarPiezaTexto(ctx, pieza, plantilla, paleta);
    } else {
      ctx.save();
      ctx.translate(pieza.x + pieza.ancho / 2, pieza.y + pieza.alto / 2);
      ctx.rotate((pieza.rotacion * Math.PI) / 180);
      ctx.translate(-pieza.ancho / 2, -pieza.alto / 2);
      ctx.fillStyle = pieza.relleno;
      if (pieza.forma === 'circulo') {
        ctx.beginPath();
        ctx.arc(
          pieza.ancho / 2,
          pieza.alto / 2,
          Math.min(pieza.ancho, pieza.alto) / 2,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      } else if (pieza.forma === 'linea') {
        trazarRectanguloRedondeado(ctx, 0, pieza.alto / 2 - 4, pieza.ancho, 8, 4);
        ctx.fill();
      } else {
        trazarRectanguloRedondeado(ctx, 0, 0, pieza.ancho, pieza.alto, plantilla.radioEsquina * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // 3. Marca de agua discreta obligatoria en exportación (opacidad 60 %, zona inferior segura)
  const marca = calcularMarcaAgua(formatoDestino, {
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
  ctx.fillText(marca.texto, marca.x, marca.y, formatoDestino.ancho * 0.88);
  ctx.restore();

  // 4. Codificación sin metadatos EXIF
  const mime = tipoArchivo === 'jpg' ? 'image/jpeg' : 'image/png';
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (resultado) => {
        if (resultado) resolve(resultado);
        else reject(new Error('No se pudo generar el archivo de imagen en local.'));
      },
      mime,
      tipoArchivo === 'jpg' ? 0.92 : undefined,
    );
  });

  return {
    blob,
    ancho: anchoFinal,
    alto: altoFinal,
    nombreArchivo: construirNombreArchivoExportacion(formatoDestino, tipoArchivo),
  };
}

export function soportaCompartirArchivos(): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') return false;
  if (typeof navigator.canShare !== 'function') return false;
  try {
    const prueba = new File([''], 'prueba.png', { type: 'image/png' });
    return navigator.canShare({ files: [prueba] });
  } catch {
    return false;
  }
}

export function descargarBlobDirectamente(blob: Blob, nombreArchivo: string): void {
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombreArchivo;
  enlace.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * Abre la hoja nativa de compartir en móvil (Web Share con archivos) para
 * guardar directo en Fotos; si no está disponible o se solicita descarga directa,
 * descarga el archivo localmente.
 */
export async function compartirODescargarBlob(
  blob: Blob,
  nombreArchivo: string,
  preferirCompartir: boolean,
): Promise<'compartido' | 'descargado' | 'cancelado'> {
  if (preferirCompartir && soportaCompartirArchivos()) {
    const archivo = new File([blob], nombreArchivo, { type: blob.type });
    try {
      await navigator.share({
        files: [archivo],
        title: 'Mi vision board',
      });
      return 'compartido';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'cancelado';
      }
      // Si la hoja de compartir falla por otro motivo, caemos a descarga directa.
    }
  }

  descargarBlobDirectamente(blob, nombreArchivo);
  return 'descargado';
}
