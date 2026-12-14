import { expect, test, type Download } from '@playwright/test';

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

test('planificador de 12 meses: convertir pieza en meta, mover de mes, persistir y exportar fondo', async ({
  page,
}) => {
  await page.goto('/crear');
  await expect(page.getByRole('heading', { name: 'Tu vision board' })).toBeVisible();

  // 1. Añadir una frase al tablero y convertirla en meta del planificador
  await page
    .getByRole('button', { name: /\+ Conocer la costa en otoño sin prisas/ })
    .first()
    .click();
  await page.getByRole('button', { name: 'Convertir en meta del planificador' }).click();
  await expect(page.getByRole('button', { name: /Plan 12 meses \(1\)/ })).toBeVisible();

  // 2. Entrar al planificador, mover la meta de Enero a Marzo y marcarla como hecha
  await page.getByRole('button', { name: /Plan 12 meses \(1\)/ }).click();
  await expect(page.getByRole('heading', { name: /Planificador/ })).toBeVisible();

  const selectorMes = page.getByRole('combobox', {
    name: /Mover Conocer la costa en otoño sin prisas a otro mes/,
  });
  await selectorMes.selectOption('3');
  await page
    .getByRole('checkbox', { name: /Marcar como hecha: Conocer la costa en otoño sin prisas/ })
    .check();
  await expect(page.getByText(/1 de 1 metas completadas \(100 %\)/)).toBeVisible();

  // 3. Recargar y confirmar que la meta persiste en Marzo, con área Viajes y completada
  await page.reload();
  await page.getByRole('button', { name: /Plan 12 meses \(1\)/ }).click();
  await expect(page.getByText(/1 de 1 metas completadas \(100 %\)/)).toBeVisible();
  await expect(
    page.getByRole('combobox', {
      name: /Mover Conocer la costa en otoño sin prisas a otro mes/,
    }),
  ).toHaveValue('3');
  await expect(
    page.getByRole('region', { name: 'Mes de Marzo' }).getByText('Viajes', { exact: true }),
  ).toBeVisible();

  // 4. Descargar fondo del mes y fondo del año verificando 1170 x 2532 PNG
  const [descargaMes] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /Fondo de Enero/ }).click(),
  ]);
  const bytesMes = await leerBytesDescarga(descargaMes);
  expect(leerDimensionesPng(bytesMes)).toEqual({ ancho: 1170, alto: 2532 });

  const [descargaAno] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Fondo del año' }).click(),
  ]);
  const bytesAno = await leerBytesDescarga(descargaAno);
  expect(leerDimensionesPng(bytesAno)).toEqual({ ancho: 1170, alto: 2532 });
});

test('cabecera móvil (360×800): conmutador Tablero / Plan accesible sin desbordamiento', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/crear');

  const botonPlan = page.getByRole('button', { name: /Plan 12 meses \(0\)/ });
  await expect(botonPlan).toBeVisible();
  const caja = await botonPlan.boundingBox();
  expect(caja).not.toBeNull();
  expect(caja!.x).toBeGreaterThanOrEqual(0);
  expect(caja!.x + caja!.width).toBeLessThanOrEqual(360);

  await botonPlan.click();
  await expect(page.getByRole('heading', { name: /Planificador/ })).toBeVisible();
});
