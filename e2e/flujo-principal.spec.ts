import { expect, test, type Download } from '@playwright/test';
import { contieneMarcadorExifJpeg } from '../src/editor/lienzo/procesarImagen';

async function leerBytesDescarga(descarga: Download): Promise<Uint8Array> {
  const stream = await descarga.createReadStream();
  const fragmentos: Uint8Array[] = [];
  let longitudTotal = 0;

  for await (const trozo of stream) {
    const vista = trozo instanceof Uint8Array ? trozo : new Uint8Array(trozo as ArrayBuffer);
    fragmentos.push(vista);
    longitudTotal += vista.byteLength;
  }

  const resultado = new Uint8Array(longitudTotal);
  let offset = 0;
  for (const fragmento of fragmentos) {
    resultado.set(fragmento, offset);
    offset += fragmento.byteLength;
  }
  return resultado;
}

function leerDimensionesPng(bytes: Uint8Array): { ancho: number; alto: number } {
  const vista = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return {
    ancho: vista.getUint32(16, false),
    alto: vista.getUint32(20, false),
  };
}

function leerDimensionesJpeg(bytes: Uint8Array): { ancho: number; alto: number } {
  let offset = 2;
  while (offset + 9 < bytes.length) {
    if (bytes[offset] !== 0xff) break;
    const marcador = bytes[offset + 1]!;
    const longitud = (bytes[offset + 2]! << 8) | bytes[offset + 3]!;
    if (marcador === 0xc0 || marcador === 0xc1 || marcador === 0xc2) {
      const alto = (bytes[offset + 5]! << 8) | bytes[offset + 6]!;
      const ancho = (bytes[offset + 7]! << 8) | bytes[offset + 8]!;
      return { ancho, alto };
    }
    offset += 2 + longitud;
  }
  throw new Error('No se encontró cabecera SOF válida en el JPEG exportado.');
}

test('flujo completo: subir foto, persistencia tras recarga, exportar sin EXIF y borrar datos', async ({
  page,
}) => {
  const peticionesExternas: string[] = [];
  page.on('request', (req) => {
    const url = req.url();
    if (url.startsWith('http://') || url.startsWith('https://')) {
      if (!url.startsWith('http://127.0.0.1:4322')) {
        peticionesExternas.push(url);
      }
    }
  });

  await page.goto('/crear');
  await expect(page.getByRole('heading', { name: 'Tu vision board' })).toBeVisible();

  // 1. Subir foto sintética desde fixtures/ y añadir una frase sugerida
  const inputFoto = page.locator('input[type="file"][accept*="image/jpeg"][multiple]');
  await inputFoto.setInputFiles('fixtures/muestra/viaje.jpg');
  // El editor abre precargado con 7 piezas de ejemplo (4 fotos + 3 textos); al subir 1 foto pasa a 8
  await expect(page.getByRole('button', { name: /Capas \(8\)/ }).first()).toBeVisible();

  await page
    .getByRole('button', { name: /\+ Conocer la costa en otoño sin prisas/ })
    .first()
    .click();
  await expect(page.getByRole('button', { name: /Capas \(9\)/ }).first()).toBeVisible();

  // Esperamos el debounce de autoguardado (400 ms) y recargamos la página
  await page.waitForTimeout(600);
  await page.reload();
  await expect(page.getByRole('button', { name: /Capas \(9\)/ }).first()).toBeVisible();

  // 2. Abrir modal de exportación y descargar PNG y JPG verificando dimensiones y ausencia de EXIF
  await page.getByRole('button', { name: 'Exportar' }).click();
  await expect(page.getByRole('dialog', { name: 'Exportar vision board' })).toBeVisible();
  await expect(page.getByText(/1170 × 2532 px/)).toBeVisible();

  const [descargaPng] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /Descargar fondo de pantalla/ }).click(),
  ]);
  const bytesPng = await leerBytesDescarga(descargaPng);
  expect(leerDimensionesPng(bytesPng)).toEqual({ ancho: 1170, alto: 2532 });

  // Cambiar a JPG y comprobar dimensiones exactas + ausencia de bloque EXIF
  await page.getByRole('button', { name: 'JPG (ligero)' }).click();
  await expect(page.getByText(/1170 × 2532 px/)).toBeVisible();
  const [descargaJpg] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /Descargar fondo de pantalla/ }).click(),
  ]);
  const bytesJpg = await leerBytesDescarga(descargaJpg);
  expect(leerDimensionesJpeg(bytesJpg)).toEqual({ ancho: 1170, alto: 2532 });
  expect(contieneMarcadorExifJpeg(bytesJpg)).toBe(false);

  // Cambiar a Escritorio (1920x1080), descargar y verificar que el modal no vuelve a iPhone (B1/B2)
  await page.getByRole('button', { name: 'PNG (nítido)' }).click();
  const botonEscritorio = page.getByRole('button', { name: /Escritorio 1920×1080/ });
  await botonEscritorio.click();
  await expect(page.getByText(/1920 × 1080 px/)).toBeVisible();
  const [descargaEscritorio] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /Descargar imagen/ }).click(),
  ]);
  const bytesEscritorio = await leerBytesDescarga(descargaEscritorio);
  expect(leerDimensionesPng(bytesEscritorio)).toEqual({ ancho: 1920, alto: 1080 });
  await expect(botonEscritorio).toHaveAttribute('aria-pressed', 'true');

  await page.getByRole('button', { name: /Cerrar/ }).click();

  // 3. Borrar todos los datos locales y verificar que localStorage queda vacío tras esperar >400ms
  await page.getByRole('button', { name: 'Copia' }).last().click();
  await page.getByRole('button', { name: 'Borrar todos los datos locales' }).click();
  await page.getByRole('button', { name: 'Sí, borrar todo' }).click();
  await expect(page.getByRole('button', { name: /Capas \(0\)/ }).first()).toBeVisible();

  await page.waitForTimeout(600);
  const claveLocal = await page.evaluate(() =>
    window.localStorage.getItem('vision-board:tablero:v1'),
  );
  expect(claveLocal).toBeNull();

  // 4. Ninguna petición salió hacia dominios externos
  expect(peticionesExternas).toEqual([]);
});

test('asistente "Montar con tus fotos": compone en fallback local, añade metas al plan y no envía fotos', async ({
  page,
}) => {
  const peticionesComponer: string[] = [];
  page.on('request', (req) => {
    if (req.url().includes('/api/componer')) {
      peticionesComponer.push(req.postData() ?? '');
    }
  });

  await page.goto('/crear');
  await page.getByRole('button', { name: 'Montar', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Montar con tus fotos' })).toBeVisible();

  await page
    .getByLabel(/¿En qué quieres centrarte/i)
    .fill('Viajar a Japón en otoño y ahorrar cada mes');
  await page.getByRole('button', { name: 'Montar mi tablero' }).click();

  await expect(page.getByRole('dialog', { name: 'Montar con tus fotos' })).toBeHidden();
  await expect(page.getByRole('button', { name: /Plan 12 meses \(3\)/i })).toBeVisible();

  // Verificar que el payload enviado a /api/componer nunca contiene imágenes ni base64
  for (const cuerpo of peticionesComponer) {
    expect(cuerpo).not.toContain('data:image');
    expect(cuerpo.length).toBeLessThan(1024);
  }
});
