import { expect, test } from '@playwright/test';

const RUTAS_CONTENIDO = [
  '/',
  '/guias',
  '/guias/como-hacer-un-vision-board',
  '/vision-board/viajes',
  '/m',
  '/privacidad',
  '/terminos',
];

test.describe('Accesibilidad, Open Graph y ausencia de desbordamiento móvil', () => {
  test('las páginas de contenido cumplen jerarquía de encabezados, alt, OG, skip-link y sin scroll horizontal en 360px', async ({
    page,
    baseURL,
  }) => {
    const origenPermitido = new URL(baseURL ?? 'http://127.0.0.1:4322').origin;
    await page.setViewportSize({ width: 360, height: 800 });

    for (const ruta of RUTAS_CONTENIDO) {
      const erroresConsola: string[] = [];
      const peticionesExternas: string[] = [];

      const onConsoleError = (msg: { type(): string; text(): string }) => {
        if (msg.type() === 'error') erroresConsola.push(msg.text());
      };
      const onRequest = (req: { url(): string }) => {
        const url = req.url();
        if (
          !url.startsWith(origenPermitido) &&
          !url.startsWith('blob:') &&
          !url.startsWith('data:')
        ) {
          peticionesExternas.push(url);
        }
      };

      page.on('console', onConsoleError);
      page.on('request', onRequest);

      await page.goto(ruta);

      // 1. Exactamente un <h1> y sin saltos de nivel (ej. h1 -> h3 sin h2 previo)
      const niveles = await page
        .locator('h1, h2, h3, h4, h5, h6')
        .evaluateAll((els) => els.map((el) => Number(el.tagName.slice(1))));
      expect(
        niveles.filter((n) => n === 1),
        `h1 único en ${ruta}`,
      ).toHaveLength(1);
      for (let i = 1; i < niveles.length; i++) {
        expect(
          niveles[i]! - niveles[i - 1]!,
          `sin saltos de encabezado en ${ruta}: ${niveles.join('->')}`,
        ).toBeLessThanOrEqual(1);
      }

      // 2. Todas las imágenes tienen atributo alt presente
      const imgsSinAlt = await page.locator('img:not([alt])').count();
      expect(imgsSinAlt, `imágenes sin alt en ${ruta}`).toBe(0);

      // 3. Enlace "Saltar al contenido" presente y apuntando a #contenido-principal
      await expect(page.getByRole('link', { name: 'Saltar al contenido' })).toHaveAttribute(
        'href',
        '#contenido-principal',
      );
      await expect(page.locator('#contenido-principal')).toHaveCount(1);

      // 4. Metadatos Open Graph con imagen local en URL absoluta y 0 <script> ejecutables
      const ogImage = await page.locator('meta[property="og:image"]').getAttribute('content');
      expect(ogImage, `og:image absoluta en ${ruta}`).toMatch(
        /^https:\/\/.+\/og-visionboard\.png$/,
      );
      const scriptsEjecutables = await page
        .locator('script:not([type="application/ld+json"])')
        .count();
      expect(scriptsEjecutables, `0 scripts ejecutables en ${ruta}`).toBe(0);

      // 5. Sin desbordamiento horizontal en viewport móvil 360px
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow, `sin scroll horizontal en ${ruta}`).toBeLessThanOrEqual(1);

      expect(erroresConsola, `0 errores de consola en ${ruta}`).toEqual([]);
      expect(peticionesExternas, `0 peticiones externas en ${ruta}`).toEqual([]);

      page.off('console', onConsoleError);
      page.off('request', onRequest);
    }
  });

  test('la imagen Open Graph y /guias existen en el sitemap y responden correctamente', async ({
    request,
  }) => {
    const og = await request.get('/og-visionboard.png');
    expect(og.ok()).toBe(true);
    expect(og.headers()['content-type']).toContain('image/png');

    const sitemap = await request.get('/sitemap.xml');
    expect(sitemap.ok()).toBe(true);
    const xml = await sitemap.text();
    expect(xml).toContain('/guias/como-hacer-un-vision-board');
    expect(xml).toContain('/guias/como-ponerlo-de-fondo-en-el-movil');
    expect(xml).not.toContain('visionboard.app');
    expect(xml).not.toContain('/m</loc>');
  });
});
