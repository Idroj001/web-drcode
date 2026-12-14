import { test as base, expect, gotoReady } from './support/fixtures.mjs';

// Emulación de teléfono: `hasTouch` + `isMobile` hacen que `(hover: none)`
// coincida, que es de lo que depende el carrusel de skills.
const MOBILE = { viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true };

const test = base.extend({
  page: async ({ browser }, use) => {
    const context = await browser.newContext(MOBILE);
    const page = await context.newPage();
    const pageErrors = [];
    page.on('pageerror', (error) => pageErrors.push(error));
    await page.addInitScript(() => {
      window.__openedUrls = [];
      window.open = (url) => {
        window.__openedUrls.push(String(url));
        return null;
      };
    });
    await page.route(/^https?:\/\/(?!127\.0\.0\.1|localhost)/, async (route) => {
      const type = route.request().resourceType();
      if (type === 'stylesheet') {
        return route.fulfill({ status: 200, contentType: 'text/css', body: '' });
      }
      if (type === 'image') {
        return route.fulfill({
          status: 200,
          contentType: 'image/svg+xml',
          body: '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"></svg>',
        });
      }
      return route.fulfill({ status: 204, body: '' });
    });

    await use(page);
    await context.close();
    expect(pageErrors, `Errores JS no capturados: ${pageErrors.map(String).join('; ')}`).toEqual([]);
  },
});

test.describe('móvil: toque, anclajes y menú', () => {
  test('todo lo pulsable mide al menos 44px (los puntos del carrusel, 24)', async ({ page }) => {
    await gotoReady(page, '/index.html');

    const targets = await page.evaluate(() => {
      const out = [];
      for (const el of document.querySelectorAll('a, button, summary, input, select, textarea')) {
        const style = getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') continue;
        const box = el.getBoundingClientRect();
        if (!box.width || !box.height) continue;
        out.push({
          label: (el.textContent || el.getAttribute('aria-label') || el.id || el.className || el.tagName)
            .trim().slice(0, 40),
          width: Math.round(box.width),
          height: Math.round(box.height),
        });
      }
      return out;
    });

    expect(targets.length).toBeGreaterThan(10);
    const small = targets.filter((t) => t.width < 44 || t.height < 44);
    expect(small, `Objetivos por debajo de 44px: ${JSON.stringify(small)}`).toEqual([]);
  });

  test('los puntos del carrusel de skills miden al menos 24px', async ({ page }) => {
    await gotoReady(page, '/portafolio.html');

    // Swipe es el control principal y 8 puntos de 44px no caben en 320px;
    // WCAG 2.5.8 AA pide 24 como mínimo.
    const dots = await page.locator('.carousel-dot').evaluateAll((els) =>
      els.map((el) => {
        const box = el.getBoundingClientRect();
        return { width: Math.round(box.width), height: Math.round(box.height) };
      }));
    expect(dots).toHaveLength(8);
    dots.forEach((dot) => {
      expect(dot.width).toBeGreaterThanOrEqual(24);
      expect(dot.height).toBeGreaterThanOrEqual(24);
    });
  });

  test('el botón flotante de WhatsApp es un enlace de 48px enteros', async ({ page }) => {
    await gotoReady(page, '/index.html');

    const link = page.locator('.whatsapp-float a');
    const anchor = await link.boundingBox();
    expect(anchor.width).toBeGreaterThanOrEqual(44);
    expect(anchor.height).toBeGreaterThanOrEqual(44);

    const wrapper = await page.locator('.whatsapp-float').boundingBox();
    expect(Math.abs(anchor.width - wrapper.width)).toBeLessThan(2);
    expect(Math.abs(anchor.height - wrapper.height)).toBeLessThan(2);

    // El centro del círculo es enlace, no zona muerta del contenedor.
    const hits = await link.evaluate((el) => {
      const box = el.getBoundingClientRect();
      const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      return el.contains(hit) || hit === el;
    });
    expect(hits).toBe(true);
    await expect(link).toHaveAttribute('href', 'https://wa.me/593999806465');
  });

  test('el enlace a un servicio deja su cabecera visible bajo el header', async ({ page }) => {
    await page.goto('/servicios.html#svc-catalogo', { waitUntil: 'networkidle' });

    const panel = page.locator('.term-panel', { has: page.locator('#svc-catalogo') });
    await expect(panel.locator('#svc-catalogo')).toBeVisible();

    const read = () => page.evaluate(() => {
      const entry = [...document.querySelectorAll('.term-panel')]
        .find((el) => el.querySelector('#svc-catalogo'));
      return {
        headerBottom: document.querySelector('header').getBoundingClientRect().bottom,
        panelTop: entry.getBoundingClientRect().top,
        captionTop: entry.querySelector('.term-caption').getBoundingClientRect().top,
        hash: window.location.hash,
      };
    });

    // El hash se restaura después de anclar y Chromium reintenta su propio
    // salto al fragmento; el anclaje se repite en el frame siguiente.
    await expect
      .poll(async () => {
        const { headerBottom, captionTop } = await read();
        return captionTop >= headerBottom ? 'ok' : 'desplazado';
      }, { message: 'la cabecera del panel quedó bajo el header', timeout: 3000 })
      .toBe('ok');

    const { headerBottom, panelTop, hash } = await read();
    expect(panelTop).toBeGreaterThanOrEqual(Math.floor(headerBottom));
    expect(hash).toBe('#svc-catalogo');
  });

  test('en móvil un toque en una tarjeta de precio navega al detalle', async ({ page }) => {
    await gotoReady(page, '/index.html');

    const menu = page.locator('[data-service="menu"]');
    await expect(menu).not.toHaveClass(/is-active/);
    await menu.locator('.service-card').click();

    await expect(page).toHaveURL(/servicios\.html#svc-menu$/);
    await expect(page.locator('#svc-menu')).toBeVisible();
  });

  test('el carrusel de skills no avanza solo en táctil y responde al swipe', async ({ page }) => {
    await gotoReady(page, '/portafolio.html');

    const activeIndex = () => page.evaluate(() =>
      [...document.querySelectorAll('.carousel-slide')].findIndex((s) => s.classList.contains('active')));
    const first = await activeIndex();

    // Sin autoplay: 4 s (más que los 3 s del escritorio) no cambian de slide.
    await page.waitForTimeout(4000);
    expect(await activeIndex()).toBe(first);

    const box = await page.locator('#skills-carousel').boundingBox();
    await page.locator('#skills-carousel').dispatchEvent('pointerdown', {
      pointerType: 'touch',
      clientX: box.x + box.width - 40,
      clientY: box.y + box.height / 2,
      isPrimary: true,
    });
    await page.locator('#skills-carousel').dispatchEvent('pointerup', {
      pointerType: 'touch',
      clientX: box.x + 40,
      clientY: box.y + box.height / 2,
      isPrimary: true,
    });

    await expect
      .poll(activeIndex, { message: 'el swipe no cambió de slide' })
      .not.toBe(first);
    await expect(page.locator('.carousel-dot.active')).toHaveCount(1);
  });

  test('el menú móvil se cierra al tocar fuera del panel', async ({ page }) => {
    await gotoReady(page, '/index.html');

    const menu = page.locator('.nav-menu');
    await page.locator('.hamburger').click();
    await expect(menu).toHaveClass(/active/);

    await page.touchscreen.tap(187, 620);
    await expect(menu).not.toHaveClass(/active/);
  });

  test('el hero cabe en la primera pantalla y nada desborda a lo ancho', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await gotoReady(page, '/index.html');

    const metrics = await page.evaluate(() => ({
      ctaBottom: Math.round(document.querySelector('.hero-cta').getBoundingClientRect().bottom),
      preciosTop: Math.round(document.querySelector('#precios').getBoundingClientRect().top),
      fold: window.innerHeight,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }));

    expect(metrics.ctaBottom).toBeLessThanOrEqual(metrics.fold);
    expect(Math.abs(metrics.preciosTop - metrics.fold)).toBeLessThanOrEqual(2);
    expect(metrics.overflow).toBeLessThanOrEqual(0);

    await page.setViewportSize({ width: 320, height: 568 });
    await page.reload({ waitUntil: 'networkidle' });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth))
      .toBeLessThanOrEqual(0);
  });

  test('el portafolio sirve la captura vertical en el teléfono', async ({ page }) => {
    await gotoReady(page, '/portafolio.html');

    const shots = page.locator('.work-demo--shot img');
    await expect(shots).toHaveCount(6);

    const sources = await shots.evaluateAll((els) => els.map((el) => el.currentSrc.split('/').pop()));
    sources.slice(0, 5).forEach((src) => expect(src).toMatch(/-movil\.jpg$/));

    const ratio = await shots.first().evaluate((el) => {
      const box = el.getBoundingClientRect();
      return box.width / box.height;
    });
    expect(ratio).toBeLessThan(1);
  });
});
