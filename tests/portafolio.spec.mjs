import { test, expect, gotoReady } from './support/fixtures.mjs';

const SKILLS = [
  'HTML5',
  'CSS3',
  'JavaScript',
  'OpenCode',
  'Warp',
  'Obsidian',
  'Hostinger',
  'GitHub',
];

async function openSkills(page) {
  await gotoReady(page, '/portafolio.html');
  await expect(page.locator('.carousel-slide')).toHaveCount(SKILLS.length);
}

test.describe('carrusel de skills', () => {
  test('muestra las 8 habilidades y arranca en la primera', async ({ page }) => {
    await openSkills(page);

    await expect(page.locator('.carousel-name')).toHaveText(SKILLS);
    await expect(page.locator('.carousel-dot')).toHaveCount(SKILLS.length);
    await expect(page.locator('.carousel-slide.active')).toHaveCount(1);
    await expect(page.locator('.carousel-slide').first()).toHaveClass(/active/);
    await expect(page.locator('.carousel-slide').first()).toHaveAttribute('aria-hidden', 'false');
  });

  test('no hay botones de control, solo los puntos', async ({ page }) => {
    await openSkills(page);

    await expect(page.locator('.carousel-controls')).toHaveCount(0);
    await expect(page.locator('.carousel-btn')).toHaveCount(0);
    await expect(page.locator('button[data-carousel]')).toHaveCount(0);
  });

  test('los puntos cambian de habilidad y actualizan los aria', async ({ page }) => {
    await openSkills(page);
    const slides = page.locator('.carousel-slide');
    const dots = page.locator('.carousel-dot');

    await dots.nth(4).click();
    await expect(slides.nth(4)).toHaveClass(/active/);
    await expect(slides.nth(4)).toHaveAttribute('aria-hidden', 'false');
    await expect(dots.nth(4)).toHaveAttribute('aria-current', 'true');

    await dots.nth(2).click();
    await expect(slides.nth(2)).toHaveClass(/active/);
    await expect(dots.nth(2)).toHaveAttribute('aria-current', 'true');
    await expect(dots.nth(4)).toHaveAttribute('aria-current', 'false');
  });

  test('avanza solo cada 3 segundos', async ({ page }) => {
    await page.clock.install();
    await openSkills(page);
    await page.locator('#skills-carousel').scrollIntoViewIfNeeded();
    const slides = page.locator('.carousel-slide');

    await expect(slides.nth(0)).toHaveClass(/active/);

    await page.clock.fastForward(3100);
    await expect(slides.nth(1)).toHaveClass(/active/);

    await page.clock.fastForward(3000);
    await expect(slides.nth(2)).toHaveClass(/active/);
  });
});

test.describe('movimiento reducido', () => {
  test.use({ reducedMotion: 'reduce' });

  test('arranca pausado y no avanza solo', async ({ page }) => {
    await page.clock.install();
    await openSkills(page);
    const slides = page.locator('.carousel-slide');

    await expect(slides.first()).toHaveClass(/active/);

    await page.clock.fastForward(9000);
    await expect(slides.first()).toHaveClass(/active/);
  });
});

test.describe('portafolio: proyectos', () => {
  test('la página arranca en Skills y sigue con Proyectos', async ({ page }) => {
    await gotoReady(page, '/portafolio.html');

    await expect(page.locator('h1')).toHaveText('Skills & Herramientas');
    const headings = await page.locator('main h2').allTextContents();
    expect(headings[0]).toBe('Proyectos publicados');
  });

  test('cada tarjeta muestra su captura y enlaza al sitio real', async ({ page }) => {
    await gotoReady(page, '/portafolio.html');

    const cards = page.locator('.work-card');
    await expect(cards).toHaveCount(6);
    await expect(page.getByRole('button', { name: 'Vista previa' })).toHaveCount(6);
    await expect(page.getByRole('link', { name: 'Visitar sitio' })).toHaveCount(5);
    await expect(page.locator('.work-card .work-link--muted')).toHaveCount(1);

    await page.locator('#proyectos').scrollIntoViewIfNeeded();

    for (let i = 0; i < 6; i++) {
      const card = cards.nth(i);
      const shot = card.locator('.work-demo--shot');
      const img = shot.locator('img');

      await expect(shot).toHaveAttribute('aria-label', /^Vista previa de /);
      await expect(img).toHaveAttribute('src', /-pc\.jpg$/);
      await expect
        .poll(() => img.evaluate((el) => el.naturalWidth), { message: `captura ${i + 1} sin cargar` })
        .toBeGreaterThan(0);
    }
  });

  test('Vista previa abre el visor con la captura y cierra con Escape', async ({ page }) => {
    await gotoReady(page, '/portafolio.html');

    const preview = page.locator('.work-demo').first();
    const modal = page.locator('#workModal');

    await expect(modal).toBeHidden();
    await preview.click();

    await expect(modal).toBeVisible();
    await expect(modal).toHaveAttribute('aria-hidden', 'false');
    await expect(page.locator('.work-modal-img--pc')).toHaveAttribute('src', /landing-pc\.jpg/);
    await expect(page.getByRole('dialog', { name: /Landing page/ })).toBeVisible();
    await expect(preview).toHaveAttribute('aria-expanded', 'true');

    await page.keyboard.press('Escape');
    await expect(modal).toBeHidden();
    await expect(preview).toHaveAttribute('aria-expanded', 'false');
    await expect(preview).toBeFocused();
  });

  test('en móvil el visor usa la captura vertical', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await gotoReady(page, '/portafolio.html');

    await page.locator('.work-demo').first().click();

    await expect(page.locator('.work-modal-img--movil')).toBeVisible();
    await expect(page.locator('.work-modal-img--pc')).toBeHidden();
  });
});
