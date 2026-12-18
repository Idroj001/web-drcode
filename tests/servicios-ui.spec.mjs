import { test, expect, gotoReady } from './support/fixtures.mjs';

test.describe('servicios: paneles de precios', () => {
  test('el botón + despliega y oculta los detalles del servicio', async ({ page }) => {
    await gotoReady(page, '/servicios.html');

    const toggle = page.locator('.term-toggle').first();
    const panel = page.locator('#svc-landing');

    await expect(panel).toBeHidden();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');

    await toggle.click();
    await expect(panel).toBeVisible();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(toggle.locator('span[aria-hidden="true"]')).toHaveText('\u2212');

    await toggle.click();
    await expect(panel).toBeHidden();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle.locator('span[aria-hidden="true"]')).toHaveText('+');
  });

  test('los precios empiezan en $30 y las webs dinámicas valen $40', async ({ page }) => {
    await gotoReady(page, '/servicios.html');

    const items = await page.locator('.term-item, .term-single-footer').evaluateAll((els) =>
      els.map((el) => ({
        name: el.querySelector('.term-name').textContent.trim(),
        price: Number(el.querySelector('.term-price').textContent.replace(/\D/g, '')),
        old: Number(el.querySelector('.term-price-old').textContent.replace(/\D/g, '')),
      })),
    );

    expect(items).toHaveLength(11);
    items.forEach((item) => {
      expect(item.price, `${item.name}: precio mínimo`).toBeGreaterThanOrEqual(30);
      // El 50% OFF real: el tachado es 2× lo que se paga.
      expect(item.old, `${item.name}: descuento`).toBe(item.price * 2);
    });

    const premium = [
      'web-corporativa',
      'web-de-estudios',
      'finanzas-personales',
      'gestion-profesional',
      'dashboard-datos',
      'automatizaciones',
    ];
    premium.forEach((name) => {
      expect(items.find((item) => item.name === name)?.price, `${name}: precio`).toBe(40);
    });
  });

  test('un enlace directo abre el detalle del servicio', async ({ page }) => {
    await gotoReady(page, '/servicios.html#svc-catalogo');

    const panel = page.locator('#svc-catalogo');
    const toggle = page.locator('.term-toggle[aria-controls="svc-catalogo"]');

    await expect(panel).toBeVisible();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(panel).toBeInViewport();
  });
});
