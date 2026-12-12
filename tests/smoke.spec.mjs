import { test, expect, gotoReady } from './support/fixtures.mjs';

const REAL_PAGES = [
  '/index.html',
  '/servicios.html',
  '/portafolio.html',
  '/contacto.html',
];

const DEMO_PAGES = [
  'demo-web',
  'demo-landing',
  'demo-carrito',
  'demo-menu',
  'demo-tarjeta',
  'demo-automatizacion',
];

test.describe('estructura compartida', () => {
  for (const path of REAL_PAGES) {
    test(`${path} carga con header, footer, canvas y WhatsApp`, async ({ page }) => {
      await gotoReady(page, path);

      await expect(page.locator('footer')).toBeVisible();
      await expect(page.locator('a.skip-link')).toHaveAttribute('href', '#main');
      await expect(page.locator('main#main')).toHaveAttribute('tabindex', '-1');

      const size = await page.locator('#matrix').evaluate((canvas) => ({
        width: canvas.width,
        height: canvas.height,
      }));
      expect(size.width).toBeGreaterThan(0);
      expect(size.height).toBeGreaterThan(0);

      await expect(page.locator('.whatsapp-float a')).toHaveAttribute(
        'href',
        'https://wa.me/593999806465',
      );
    });
  }

  test('el footer enlaza al inicio desde el logo y a las tres redes', async ({ page }) => {
    await gotoReady(page, '/index.html');

    const logo = page.locator('footer a.footer-logo');
    await expect(logo).toHaveAttribute('href', 'index.html');
    await expect(logo).toContainText('Code');
    await expect(page.locator('footer .footer-home')).toHaveCount(0);

    const social = page.locator('footer .footer-social a');
    await expect(social).toHaveCount(3);

    const expected = [
      ['Facebook', 'https://www.facebook.com/profile.php?id=61596009542212'],
      ['GitHub', 'https://github.com/Idroj001'],
      ['LinkedIn', 'https://www.linkedin.com/in/jordy-morales-abaa66243/'],
    ];

    for (const [name, href] of expected) {
      const link = page.getByRole('link', { name, exact: true });
      await expect(link).toHaveAttribute('href', href);
      await expect(link).toHaveAttribute('target', '_blank');
      await expect(link).toHaveAttribute('rel', 'noopener');
    }
  });

  test('ninguna página real tiene IDs duplicados', async ({ page }) => {
    for (const path of REAL_PAGES) {
      await gotoReady(page, path);
      const duplicates = await page.evaluate(() => {
        const ids = Array.from(document.querySelectorAll('[id]'), (el) => el.id);
        return [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))];
      });
      expect(duplicates, `IDs duplicados en ${path}`).toEqual([]);
    }
  });

  test('el modal no se inyecta en las páginas con formulario propio', async ({ page }) => {
    // index.html no tiene #modal-container: el modal no se inyecta.
    await gotoReady(page, '/index.html');
    await expect(page.locator('#contactModal')).toHaveCount(0);

    // contacto.html ya trae su propio formulario: no se inyecta el modal.
    await gotoReady(page, '/contacto.html');
    await expect(page.locator('#contactModal')).toHaveCount(0);
    await expect(page.locator('main form#contactForm')).toHaveCount(1);

  });

  test('servicios.html muestra paneles de precios sin portafolio ni botones Solicitar', async ({ page }) => {
    await gotoReady(page, '/servicios.html');

    await expect(page.locator('.term-panel')).toHaveCount(4);
    await expect(page.locator('.term-cta')).toHaveCount(0);
    await expect(page.locator('#contactModal')).toHaveCount(0);
    await expect(page.locator('.work-card')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Vista previa' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Ver los 6 proyectos del portafolio' })).toHaveAttribute(
      'href',
      'portafolio.html',
    );
  });

  test('los paneles de servicios no desbordan en tablet ni en móvil', async ({ page }) => {
    for (const width of [768, 375, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await gotoReady(page, '/servicios.html');

      const overflow = await page.evaluate(() =>
        document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `desbordamiento horizontal a ${width}px`).toBe(0);
    }
  });

  test('404.html carga con la estructura compartida y vuelve al inicio', async ({ page }) => {
    await gotoReady(page, '/404.html');

    await expect(page.locator('h1')).toContainText('no existe');
    await expect(page.locator('footer')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Ir al inicio' })).toHaveAttribute(
      'href',
      'index.html',
    );
  });

  test('las páginas demo cargan y marcan Servicios como activo', async ({ page }) => {
    for (const name of DEMO_PAGES) {
      await gotoReady(page, `/${name}.html`);
      await expect(page.locator('h1')).toContainText('Demo:');
      await expect(page.locator('.nav-link[aria-current="page"]')).toHaveAttribute(
        'href',
        'servicios.html',
      );
    }
  });
});
