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
    await page.locator('#tematicas a[href="/vision-board/dinero"]').first().click();
    await expect(page).toHaveURL(/\/vision-board\/dinero\/?$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('dinero');

    // Verificar JSON-LD de FAQPage presente en la página temática
    const jsonLd = await page.locator('script[type="application/ld+json"]').textContent();
    expect(jsonLd).toContain('FAQPage');

    // Abrir el editor con enlace profundo ?tema=dinero
    await page.getByRole('link', { name: 'Abrir editor con esta plantilla' }).click();
    await expect(page).toHaveURL(/\/crear\?tema=dinero$/);

    // En escritorio, comprobar que el tablero abre precargado (7 piezas: 4 fotos + 3 textos),
    // el área precarga "dinero" y la plantilla Nocturno OLED está seleccionada en Estilo.
    await expect(page.getByRole('button', { name: /Capas \(7\)/i }).first()).toBeVisible();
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

    // Volver con otra plantilla sugerida por URL: pregunta explícitamente y respeta el tablero guardado
    await page.goto('/crear?plantilla=nocturno-oled&area=dinero');
    await expect(page.getByRole('region', { name: 'Confirmar plantilla sugerida' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Seguir con el mío' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Empezar con esta plantilla' })).toBeVisible();
    await expect(page.locator('#selector-area')).toHaveValue('dinero');
    await page.getByRole('button', { name: 'Estilo', exact: true }).first().click();
    await expect(page.getByRole('button', { name: /Editorial Papel/i }).first()).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await page
      .getByRole('button', { name: /^Capas/i })
      .first()
      .click();
    await expect(page.getByText(/Conocer la costa/i).first()).toBeVisible();
  });

  test('P0 móvil (360×800): hero muestra tablero sin scroll y /crear?tema=viajes exporta Stories 9:16 con cierre', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/');

    const mockupHero = page.getByTestId('hero-mockup');
    await expect(mockupHero).toBeVisible();
    const box = await mockupHero.boundingBox();
    expect(box).not.toBeNull();
    // El tablero del hero debe empezar claramente dentro del primer pantallazo móvil (800 px)
    expect(box!.y).toBeLessThan(550);

    // Enlace profundo directo a /crear?tema=viajes
    await page.goto('/crear?tema=viajes');
    await expect(page.getByRole('button', { name: /Capas \(7\)/i }).first()).toBeVisible();

    // Abrir Exportar, seleccionar Stories / Reel 9:16 y descargar
    await page.getByRole('button', { name: 'Exportar' }).click();
    await page.getByRole('button', { name: /Stories \/ Reel 9:16/i }).click();
    const botonStories = page.getByRole('button', { name: /Descargar para Stories/i });
    await expect(botonStories).toBeVisible();

    const [descarga] = await Promise.all([page.waitForEvent('download'), botonStories.click()]);
    expect(descarga.suggestedFilename()).toContain('movil-generico');

    // Pantalla de cierre con @caroldev3 y botón "Haz otro tablero"
    const cierre = page.getByTestId('pantalla-cierre-compartido');
    await expect(cierre).toBeVisible();
    await expect(cierre).toContainText('@caroldev3');
    await expect(cierre.getByRole('button', { name: 'Haz otro tablero' })).toBeVisible();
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
