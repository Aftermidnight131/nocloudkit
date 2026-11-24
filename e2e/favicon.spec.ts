import { type Page } from '@playwright/test';
import { PNG } from 'pngjs';
import { unzipSync, strFromU8 } from 'fflate';
import { expect, test } from './fixtures';
import { readIcoDirectory } from '../src/lib/ico';
import da from '../src/i18n/da.json' with { type: 'json' };
import { downloadVia, makeLogoPng } from './helpers';

const PATH = '/da/favicon-generator/';
const ui = da.tools.favicon.ui;
const status = (page: Page) => page.locator('[data-status]');

async function openSettings(page: Page) {
  const s = page.locator('[data-settings]');
  if (!(await s.evaluate((el: HTMLDetailsElement) => el.open))) await s.locator('summary').click();
}

/** Ensfarvet kvadrat (fylder hele billedet) – ligger med garanti uden for den sikre zone uden afstand. */
function solidPng(size: number): Buffer {
  const png = new PNG({ width: size, height: size });
  for (let i = 0; i < png.data.length; i += 4) png.data.set([20, 60, 200, 255], i);
  return PNG.sync.write(png);
}

test.describe('favicon-generator', () => {
  test('eksemplet giver en færdig pakke med forhåndsvisning og uden advarsler', { tag: '@smoke' }, async ({ page }) => {
    await page.goto(PATH);
    await expect(status(page)).toHaveAttribute('data-state', 'ready', { timeout: 15_000 });
    await expect(status(page)).toHaveText(ui.msg.ready);
    for (const sel of ['[data-tab-icon]', '[data-app-icon]', '[data-maskable]']) {
      await expect(page.locator(sel).first()).toHaveAttribute('src', /^data:image\/png/);
    }
    await expect(page.locator('[data-warning]')).toHaveCount(0);
    await expect(page.locator('[data-html]')).toContainText('<link rel="manifest" href="/site.webmanifest">');
  });

  test('ZIP indeholder alle filer; ICO har 16/32/48 px; manifest er gyldig JSON med de rigtige stier', { tag: '@smoke' }, async ({ page }) => {
    await page.goto(PATH);
    await expect(status(page)).toHaveAttribute('data-state', 'ready', { timeout: 15_000 });
    await page.locator('#fav-name').fill('Blåbær Café');
    await page.locator('#fav-short').fill('Blåbær');
    const zip = unzipSync(new Uint8Array(await downloadVia(page, page.getByRole('button', { name: /Hent ZIP/ }))));
    expect(Object.keys(zip).sort()).toEqual(
      [
        'android-chrome-192x192.png',
        'android-chrome-512x512.png',
        'apple-touch-icon.png',
        'favicon-16x16.png',
        'favicon-32x32.png',
        'favicon.ico',
        'head-snippet.html',
        'maskable-512x512.png',
        'site.webmanifest',
      ].sort(),
    );
    const ico = readIcoDirectory(zip['favicon.ico']);
    expect(ico.map((d) => d.width)).toEqual([16, 32, 48]);
    for (const d of ico) {
      const png = PNG.sync.read(Buffer.from(zip['favicon.ico'].subarray(d.offset, d.offset + d.length)));
      expect(png.width).toBe(d.width);
    }
    for (const [name, size] of [
      ['favicon-16x16.png', 16],
      ['favicon-32x32.png', 32],
      ['apple-touch-icon.png', 180],
      ['android-chrome-192x192.png', 192],
      ['android-chrome-512x512.png', 512],
      ['maskable-512x512.png', 512],
    ] as const) {
      expect(PNG.sync.read(Buffer.from(zip[name])).width, name).toBe(size);
    }
    // Maskable og Apple-ikonet har fuld baggrund (ingen gennemsigtighed i hjørnet).
    expect(PNG.sync.read(Buffer.from(zip['maskable-512x512.png'])).data[3]).toBe(255);
    expect(PNG.sync.read(Buffer.from(zip['apple-touch-icon.png'])).data[3]).toBe(255);
    const manifest = JSON.parse(strFromU8(zip['site.webmanifest']));
    expect(manifest).toMatchObject({ name: 'Blåbær Café', short_name: 'Blåbær', display: 'standalone' });
    for (const icon of manifest.icons) expect(Object.keys(zip)).toContain(icon.src.replace(/^\//, ''));
    expect(strFromU8(zip['head-snippet.html'])).toContain('href="/apple-touch-icon.png"');
  });

  test('advarer ved lille kildebillede og indhold uden for den sikre zone', async ({ page }) => {
    await page.goto(PATH);
    await expect(status(page)).toHaveAttribute('data-state', 'ready', { timeout: 15_000 });
    await page.locator('#fav-source').setInputFiles({ name: 'lille.png', mimeType: 'image/png', buffer: makeLogoPng(240) });
    await expect(page.locator('[data-warning="small"]')).toHaveText(ui.msg.smallSource.replace('{w}', '240').replace('{h}', '240'));
    await expect(page.locator('[data-example-note]')).toBeHidden();
    // Et billede, der fylder hele kvadratet, uden afstand: ligger uden for den sikre zone.
    await page.locator('#fav-source').setInputFiles({ name: 'fuld.png', mimeType: 'image/png', buffer: solidPng(600) });
    await openSettings(page);
    await page.locator('#fav-padding').evaluate((el: HTMLInputElement) => {
      el.value = '0';
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await expect(page.locator('[data-warning="safe-zone"]')).toBeVisible();
    await expect(page.locator('[data-warning="small"]')).toHaveCount(0);
    // Med 30 % afstand ligger kvadratet inden for cirklen.
    await page.locator('#fav-padding').evaluate((el: HTMLInputElement) => {
      el.value = '0.3';
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await expect(page.locator('[data-warning="safe-zone"]')).toHaveCount(0);
  });

  test('SVG-kilde renses som QR-logoet', async ({ page }) => {
    await page.goto(PATH);
    await expect(status(page)).toHaveAttribute('data-state', 'ready', { timeout: 15_000 });
    const evil =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10" onload="alert(1)"><script>alert(2)</script>' +
      '<foreignObject width="10" height="10"><div xmlns="http://www.w3.org/1999/xhtml">x</div></foreignObject><rect width="10" height="10" fill="#0b6b4e"/></svg>';
    await page.locator('#fav-source').setInputFiles({ name: 'ikon.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(evil) });
    await expect(page.locator('[data-source-preview]')).toHaveAttribute('src', /^data:image\/svg\+xml;base64,/);
    const src = (await page.locator('[data-source-preview]').getAttribute('src'))!;
    const svg = Buffer.from(src.split(',')[1], 'base64').toString('utf8');
    for (const bad of ['<script', 'onload', 'foreignObject']) expect(svg).not.toContain(bad);
    await expect(status(page)).toHaveAttribute('data-state', 'ready');
  });

  test('ugyldig fil giver en forklaring', async ({ page }) => {
    await page.goto(PATH);
    await expect(status(page)).toHaveAttribute('data-state', 'ready', { timeout: 15_000 });
    await page.locator('#fav-source').setInputFiles({ name: 'ikke.png', mimeType: 'image/png', buffer: Buffer.from('ikke et billede') });
    await expect(status(page)).toHaveText(ui.msg.imageError);
    await expect(page.getByRole('button', { name: /Hent ZIP/ })).toBeDisabled();
  });

  test('"Kopiér HTML-kode" kopierer eller forklarer, hvorfor det ikke gik', async ({ page, context, browserName }) => {
    if (browserName === 'chromium') await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto(PATH);
    await expect(status(page)).toHaveAttribute('data-state', 'ready', { timeout: 15_000 });
    await page.getByRole('button', { name: ui.copyHtml }).click();
    const copied = page.locator('[data-copied]');
    await expect(copied).toBeVisible();
    // Aldrig stille: enten "Kopieret!" eller en forklaring.
    await expect(copied).toHaveText(new RegExp(`^(${ui.msg.copied}|${ui.msg.copyError.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})$`));
    if (browserName === 'chromium') {
      await expect(copied).toHaveText(ui.msg.copied);
      expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('<link rel="manifest"');
    }
  });

  test('Indstillinger er åben på desktop og lukket på mobil', async ({ page, mobile }) => {
    await page.goto(PATH);
    expect(await page.locator('[data-settings]').evaluate((el: HTMLDetailsElement) => el.open)).toBe(!mobile);
  });
});
