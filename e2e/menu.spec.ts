import { expect, test } from './fixtures';
import { TOOLS, pathFor, visibleSuites } from '../src/config/routes';
import da from '../src/i18n/da.json' with { type: 'json' };

const qrHref = pathFor({ kind: 'tool', id: 'qr' }, 'da');
const suiteHref = pathFor({ kind: 'suite', id: 'web-biz' }, 'da');

test.describe('menu på desktop', () => {
  test.skip(({ mobile }) => mobile, 'Desktop-menu');

  test('dropdown viser færdige værktøjer pr. suite; ikke-byggede værktøjer står der slet ikke', { tag: '@smoke' }, async ({ page }) => {
    await page.goto('/da/');
    const nav = page.locator('.nav-desktop');
    const menu = nav.locator('details[data-menu]');
    await nav.getByText(da.common.menuTools).click();
    await expect(menu).toHaveAttribute('open', '');
    await expect(menu.getByRole('link', { name: da.suites['web-biz'].name })).toHaveAttribute('href', suiteHref);
    await expect(menu.getByRole('link', { name: da.tools.qr.name })).toHaveAttribute('href', qrHref);
    // Ikke-byggede værktøjer har endnu ingen tekster; tjek, at der ikke er links til dem.
    for (const t of TOOLS.filter((x) => !x.ready)) {
      await expect(menu.locator(`a[href="/da/${t.slug.da}/"]`)).toHaveCount(0);
    }
    await expect(menu.getByRole('link', { name: da.suites.devkit.name })).toBeVisible();
    // Klik udenfor lukker.
    await page.locator('h1').click();
    await expect(menu).not.toHaveAttribute('open', '');
  });

  test('tastatur: Enter åbner, Tab går ind i listen, Esc lukker og giver fokus tilbage', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'Safari springer links over med Tab som standard');
    await page.goto('/da/');
    const menu = page.locator('.nav-desktop details[data-menu]');
    const summary = menu.locator('summary');
    await summary.focus();
    await page.keyboard.press('Enter');
    await expect(menu).toHaveAttribute('open', '');
    await page.keyboard.press('Tab');
    await expect(menu.getByRole('link', { name: da.suites['web-biz'].name })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(menu.getByRole('link', { name: da.tools.qr.name })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(menu).not.toHaveAttribute('open', '');
    await expect(summary).toBeFocused();
    // Enter på et værktøj følger linket.
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(new RegExp(`${qrHref}$`));
  });

  test.describe('uden JavaScript', () => {
    test.use({ javaScriptEnabled: false });
    test('menuen åbner og linker til værktøjerne', async ({ page }) => {
      await page.goto('/da/');
      const nav = page.locator('.nav-desktop');
      await nav.getByText(da.common.menuTools).click();
      await nav.getByRole('link', { name: da.tools.qr.name }).click();
      await expect(page).toHaveURL(new RegExp(`${qrHref}$`));
    });
  });
});

test.describe('menu på mobil', () => {
  test.skip(({ mobile }) => !mobile, 'Mobilpanel');

  test('panelet er en modal: fokus bliver i panelet, og siden bag er inert', async ({ page, browserName }) => {
    await page.goto('/da/');
    const menu = page.locator('details[data-mobile]');
    const toggle = menu.locator('summary');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(await page.evaluate(() => (document.querySelector('main') as HTMLElement).inert)).toBe(true);
    expect(await page.evaluate(() => (document.querySelector('footer') as HTMLElement).inert)).toBe(true);
    const links = menu.locator('.mobile-panel a[href]');
    // Fokus flyttes til første link ved åbning.
    await expect(links.first()).toBeFocused();

    if (browserName === 'chromium') {
      // Shift+Tab fra første link går til "Luk menu", og videre baglæns til sidste link – aldrig ud på siden.
      await page.keyboard.press('Shift+Tab');
      await expect(toggle).toBeFocused();
      await page.keyboard.press('Shift+Tab');
      await expect(links.last()).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(toggle).toBeFocused();
    }

    await page.keyboard.press('Escape');
    await expect(menu).not.toHaveAttribute('open', '');
    await expect(toggle).toBeFocused();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(await page.evaluate(() => (document.querySelector('main') as HTMLElement).inert)).toBe(false);
  });

  test('"Menu" åbner et fuldskærmspanel med værktøjer, Om og sprogskift', { tag: '@smoke' }, async ({ page }) => {
    await page.goto('/da/');
    await expect(page.locator('.nav-desktop')).toBeHidden();
    const menu = page.locator('details[data-mobile]');
    await page.getByText(da.common.menuOpen, { exact: true }).click();
    await expect(menu).toHaveAttribute('open', '');
    const panel = menu.locator('.mobile-panel');
    const box = (await panel.boundingBox())!;
    const viewport = page.viewportSize()!;
    expect(box.width).toBeGreaterThanOrEqual(viewport.width - 1);
    expect(box.y + box.height).toBeGreaterThanOrEqual(viewport.height - 1);
    await expect(panel.getByRole('link', { name: da.tools.qr.name })).toBeVisible();
    await expect(panel.getByRole('link', { name: da.common.navAbout })).toBeVisible();
    await expect(panel.getByRole('link', { name: new RegExp(da.common.langSwitchLabel) })).toHaveAttribute('href', '/en/');
    // Lukker med knappen …
    await page.getByText(da.common.menuClose, { exact: true }).click();
    await expect(menu).not.toHaveAttribute('open', '');
    // … og med Esc.
    await page.getByText(da.common.menuOpen, { exact: true }).click();
    await expect(menu).toHaveAttribute('open', '');
    await page.keyboard.press('Escape');
    await expect(menu).not.toHaveAttribute('open', '');
  });

  test.describe('uden JavaScript', () => {
    test.use({ javaScriptEnabled: false });
    test('panelet åbner og linker videre', async ({ page }) => {
      await page.goto('/da/');
      await page.getByText(da.common.menuOpen, { exact: true }).click();
      await page.locator('.mobile-panel').getByRole('link', { name: da.tools.qr.name }).click();
      await expect(page).toHaveURL(new RegExp(`${qrHref}$`));
    });
  });
});

test('footeren linker til alle færdige værktøjer pr. suite', async ({ page }) => {
  await page.goto('/da/');
  const footer = page.locator('footer');
  for (const s of visibleSuites()) {
    await expect(footer.getByRole('link', { name: da.suites[s.id as keyof typeof da.suites].name })).toBeVisible();
  }
  for (const t of TOOLS.filter((x) => x.ready)) {
    await expect(footer.getByRole('link', { name: da.tools[t.id as keyof typeof da.tools].name })).toHaveAttribute(
      'href',
      pathFor({ kind: 'tool', id: t.id }, 'da'),
    );
  }
});
