import { expect, test } from '@playwright/test';

test.describe('Portada editorial, páginas temáticas y SEO técnico', () => {
  test('navega desde portada a una temática y abre /crear con plantilla y área precargadas', async ({
    page,
  }) => {
    const peticionesExternas: string[] = [];
    page.on('request', (req) => {
      const url = req.url();
      if (
        !url.startsWith('http://127.0.0.1:4322') &&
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

  test('expone sitemap.xml, robots.txt y páginas legales accesibles', async ({ request, page }) => {
    const sitemap = await request.get('/sitemap.xml');
    expect(sitemap.ok()).toBe(true);
    const xml = await sitemap.text();
    expect(xml).toContain('/vision-board/2027');
    expect(xml).toContain('/vision-board/viajes');
    expect(xml).toContain('/privacidad');
    expect(xml).not.toContain('/preview-plantillas');

    const robots = await request.get('/robots.txt');
    expect(robots.ok()).toBe(true);
    expect(await robots.text()).toContain('Disallow: /preview-plantillas');

    await page.goto('/privacidad');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Política de privacidad');

    await page.goto('/terminos');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Términos de uso');
  });
});
