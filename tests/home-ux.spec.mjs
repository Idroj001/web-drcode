import { test, expect, gotoReady } from './support/fixtures.mjs';

test.describe('portada: hero, precios y llamadas a la acción', () => {
  test('las seis tarjetas de servicio enlazan a su detalle, sin botones dentro', async ({ page }) => {
    await gotoReady(page, '/index.html');

    const cards = page.locator('.service-carousel .service-card');
    await expect(cards).toHaveCount(6);
    await expect(page.locator('#precios button')).toHaveCount(0);
    await expect(page.locator('.service-ask')).toHaveCount(0);

    const hrefs = await cards.evaluateAll((els) => els.map((el) => el.getAttribute('href')));
    expect(hrefs).toEqual([
      'servicios.html#svc-landing',
      'servicios.html#svc-corporativa',
      'servicios.html#svc-catalogo',
      'servicios.html#svc-menu',
      'servicios.html#svc-tarjeta',
      'servicios.html#svc-automatizaciones',
    ]);
  });

  test('los precios arrancan en $30 y lo que usa base de datos vale $40', async ({ page }) => {
    await gotoReady(page, '/index.html');

    const prices = await page
      .locator('.service-carousel .service-card')
      .evaluateAll((els) =>
        els.map((card) => ({
          compact: Number(card.querySelector('.service-price-compact').textContent.replace(/\D/g, '')),
          full: Number(card.querySelector('.service-price-full').textContent.replace(/\D/g, '')),
        })),
      );

    // Landing, Páginas Web, Carritos, Menús, Tarjetas, Automatizaciones.
    expect(prices.map((p) => p.compact)).toEqual([30, 40, 30, 30, 30, 40]);
    prices.forEach((p) => expect(p.full).toBe(p.compact));
    expect(Math.min(...prices.map((p) => p.compact))).toBe(30);
  });

  test('la tarjeta elegida enseña su ventana y respeta el 60/40', async ({ page }) => {
    await gotoReady(page, '/index.html');

    const active = page.locator('.service-item.is-active');
    await expect(active).toHaveCount(1);
    await expect(active.locator('.service-title')).toHaveText('Landing Pages');
    await expect(active.locator('.service-card')).toHaveAttribute('aria-current', 'true');

    const shot = active.locator('.service-window img');
    await expect(shot).toHaveAttribute('src', /assets\/trabajos\/landing-pc\.jpg$/);
    await expect
      .poll(() => shot.evaluate((el) => el.naturalWidth), { message: 'la captura no cargó' })
      .toBeGreaterThan(0);

    const ratio = await active.locator('.service-card').evaluate((el) => {
      const window = el.querySelector('.service-window').getBoundingClientRect();
      return window.height / el.getBoundingClientRect().height;
    });
    expect(ratio).toBeGreaterThan(0.55);
    expect(ratio).toBeLessThan(0.65);
  });

  test('elegir un servicio lo sube a la primera posición con su vista previa', async ({ page }) => {
    await gotoReady(page, '/index.html');

    const menu = page.locator('[data-service="menu"]');
    await menu.locator('.service-card').click();

    await expect(menu).toHaveClass(/is-active/);
    await expect(menu.locator('.service-card')).toHaveAttribute('aria-current', 'true');
    await expect(menu.locator('.service-window-body--term')).toContainText('drcode new --tipo=menu');
    await expect(menu.locator('.service-window img')).toHaveCount(0);

    // "Jalar a primera" es el orden visual, no un reordenado del DOM.
    await expect(menu).toHaveCSS('order', '0');
    await expect(page.locator('[data-service="landing"]')).toHaveCSS('order', '1');
    await expect(page.locator('[data-service="landing"]')).not.toHaveClass(/is-active/);
    await expect(page.locator('.service-item.is-active')).toHaveCount(1);

    // El clic no navega: sigue en la portada.
    expect(new URL(page.url()).pathname).toBe('/index.html');
  });

  test('la portada ya no repite el portafolio: eso vive en el nav', async ({ page }) => {
    await gotoReady(page, '/index.html');

    await expect(page.locator('#proyectos')).toHaveCount(0);
    await expect(page.locator('.home-work')).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Portafolio' })).toHaveAttribute(
      'href',
      'portafolio.html',
    );
  });

  test('solo una tarjeta lleva la etiqueta "Más pedido"', async ({ page }) => {
    await gotoReady(page, '/index.html');

    const badges = page.locator('.service-badge');
    await expect(badges).toHaveCount(1);
    await expect(badges).toHaveText(/más pedido/i);

    const card = page.locator('.service-card').filter({ has: badges });
    await expect(card.locator('.service-title')).toHaveText('Landing Pages');
  });

  test('el cierre lleva a WhatsApp y deja la agenda como alternativa', async ({ page }) => {
    await gotoReady(page, '/index.html');

    const primary = page.locator('#empezar .btn-primary');
    await expect(primary).toHaveAttribute('href', /^https:\/\/wa\.me\/593999806465\?text=/);
    await expect(primary).toHaveText(/WhatsApp/i);

    await expect(page.locator('#empezar .btn-secondary')).toHaveAttribute(
      'href',
      'https://agenda.jordy-kombi.workers.dev',
    );
  });

  test('el hero abre con el logo, la promesa y el precio sobre el pliegue', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await gotoReady(page, '/index.html');

    await expect(page.locator('h1')).toHaveText('Tu negocio o presencia digital');
    await expect(page.locator('.hero-claim')).toHaveText('En 2–3 días hábiles, al mejor costo');
    await expect(page.locator('.hero-price')).toHaveText('Desde $30 · pago único');

    // El logo del hero pasó de 72px a ~205px: es el primer golpe de vista.
    const heroFont = await page
      .locator('.hero-logo')
      .evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(heroFont).toBeGreaterThanOrEqual(190);

    // Y sin el párrafo ni los tres chips, los botones siguen sobre el pliegue.
    const cta = await page.locator('.hero .hero-cta').boundingBox();
    expect(cta.y + cta.height).toBeLessThan(800);
  });

  test('el hero llena la primera pantalla y los precios empiezan al hacer scroll', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await gotoReady(page, '/index.html');

    const geo = await page.evaluate(() => ({
      heroBottom: Math.round(document.querySelector('.hero').getBoundingClientRect().bottom),
      pricesTop: Math.round(document.querySelector('#precios').getBoundingClientRect().top),
    }));

    // El bloque queda centrado en el alto disponible y la sección siguiente
    // arranca justo en el pliegue, nunca cortada a media altura.
    expect(Math.abs(geo.heroBottom - 900)).toBeLessThanOrEqual(2);
    expect(Math.abs(geo.pricesTop - 900)).toBeLessThanOrEqual(2);

    // Y todo el bloque comparte el eje: logo, titular y botones centrados.
    const offCenter = await page.evaluate(() => {
      const offset = (selector) => {
        const r = document.querySelector(selector).getBoundingClientRect();
        return Math.round(r.left + r.width / 2 - window.innerWidth / 2);
      };
      return {
        logo: offset('.hero-logo'),
        title: offset('.hero-title'),
        cta: offset('.hero .hero-cta'),
      };
    });
    expect(Math.abs(offCenter.logo), 'logo descentrado').toBeLessThanOrEqual(1);
    expect(Math.abs(offCenter.title), 'titular descentrado').toBeLessThanOrEqual(1);
    expect(Math.abs(offCenter.cta), 'botones descentrados').toBeLessThanOrEqual(1);
  });

  test('en móvil el logo del hero se queda, más pequeño que en escritorio', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await gotoReady(page, '/index.html');

    const logo = page.locator('.hero-logo');
    await expect(logo).toBeVisible();
    await expect(page.locator('.logo')).toBeVisible();
    await expect(page.locator('h1')).toBeVisible();

    const width = await logo.evaluate((el) => el.getBoundingClientRect().width);
    expect(width).toBeGreaterThan(180);
    expect(width).toBeLessThan(340);

    const cta = await page.locator('.hero .hero-cta').boundingBox();
    expect(cta.y + cta.height).toBeLessThan(812);
  });

  test('la portada no desborda en tablet ni en móvil', async ({ page }) => {
    for (const width of [768, 375, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await gotoReady(page, '/index.html');

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `desbordamiento horizontal a ${width}px`).toBe(0);

      // La tarjeta más ancha del carrusel, ya expandida, tampoco desborda.
      await page.locator('[data-service="tarjeta"] .service-card').click();
      await page.waitForTimeout(350);
      const expanded = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(expanded, `desbordamiento con «Tarjetas» expandida a ${width}px`).toBe(0);
    }
  });
});
