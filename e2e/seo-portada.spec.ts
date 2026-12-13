import { expect, test } from '@playwright/test';

test.describe('Portada editorial, páginas temáticas y SEO técnico', () => {
  test('navega desde portada a una temática y abre /crear con plantilla y área precargadas', async ({
    page,
    baseURL,
  }) => {
    const origenPermitido = new URL(baseURL ?? 'http://127.0.0.1:4322').origin;
    const peticionesExternas: string[] = [];
    page.on('request', (req) => {
      const url = req.url();
      if (
        !url.startsWith(origenPermitido) &&
        !url.startsWith('blob:') &&
        !url.startsWith('data:')
      ) {
        peticionesExternas.push(url);
      }
    });

    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('vision board');
    await expect(page.getByRole('link', { name: 'Crea tu tablero' }).first()).toHaveAttribute(
      'href',
      '/crear',
    );

    // Ir a la página temática de dinero (usa plantilla nocturno-oled y área dinero,
    // distintas de los valores por defecto editorial-papel / viajes).
    await page.locator('#tematicas a[href="/vision-board/dinero"]').click();
    await expect(page).toHaveURL(/\/vision-board\/dinero\/?$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('dinero');

    // Verificar JSON-LD de FAQPage presente en la página temática
    const jsonLd = await page.locator('script[type="application/ld+json"]').textContent();
    expect(jsonLd).toContain('FAQPage');

    // Abrir el editor con plantilla y área precargadas
    await page.getByRole('link', { name: 'Abrir editor con esta plantilla' }).click();
    await expect(page).toHaveURL(/\/crear\?plantilla=nocturno-oled&area=dinero$/);

    // En escritorio, comprobar que el selector de área precarga "dinero"
    // y que la plantilla Nocturno OLED está seleccionada en Estilo.
    await expect(page.locator('#selector-area')).toHaveValue('dinero');
    await page.getByRole('button', { name: 'Estilo', exact: true }).first().click();
    await expect(page.getByRole('button', { name: /Nocturno OLED/i }).first()).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    expect(peticionesExternas).toEqual([]);
  });

  test('no sobrescribe un tablero guardado con piezas al abrir /crear?plantilla=...', async ({
    page,
  }) => {
    await page.goto('/crear');
    // Añadir una frase sugerida para que el tablero tenga piezas y esperar al debounce en localStorage
    await page.getByRole('button', { name: /Conocer la costa en otoño/i }).click();
    await page.waitForFunction(() =>
      (window.localStorage.getItem('vision-board:tablero:v1') ?? '').includes(
        'Conocer la costa en otoño',
      ),
    );

    // Volver con otra plantilla sugerida por URL: debe respetar Editorial Papel y la pieza guardada
    await page.goto('/crear?plantilla=nocturno-oled&area=dinero');
    await expect(page.locator('#selector-area')).toHaveValue('dinero');
    await page.getByRole('button', { name: 'Estilo', exact: true }).first().click();
    await expect(page.getByRole('button', { name: /Editorial Papel/i }).first()).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.getByRole('status')).toContainText('Has vuelto a tu tablero guardado');
    await page
      .getByRole('button', { name: /^Capas/i })
      .first()
      .click();
    await expect(page.getByText(/Conocer la costa/i)).toBeVisible();
  });

  test('expone sitemap.xml, robots.txt, noindex en preview y páginas legales accesibles', async ({
    request,
    page,
  }) => {
    const sitemap = await request.get('/sitemap.xml');
    expect(sitemap.ok()).toBe(true);
    const xml = await sitemap.text();
    expect(xml).toContain('/vision-board/2027');
    expect(xml).toContain('/vision-board/viajes');
    expect(xml).toContain('/privacidad');
    expect(xml).not.toContain('/preview-plantillas');

    const robots = await request.get('/robots.txt');
    expect(robots.ok()).toBe(true);
    expect(await robots.text()).toContain('Sitemap:');

    await page.goto('/preview-plantillas');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex, nofollow',
    );

    await page.goto('/privacidad');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Política de privacidad');

    await page.goto('/terminos');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Términos de uso');
  });
});
