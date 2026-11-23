import { expect, test } from './fixtures';
import { LANGS, alternatesFor, slugRoutes, type PageRef } from '../src/config/routes';
import { SITE } from '../src/config/site';
import da from '../src/i18n/da.json' with { type: 'json' };
import { expectState } from './helpers';

// Det gamle navn sammensættes, så en søgning efter det i koden kun finder historik i docs/.
const OLD_NAME = ['lokal', 'kit'].join('');

const pages: { path: string; ref: PageRef; lang: string }[] = [
  ...LANGS.map((lang) => ({ path: `/${lang}/`, ref: { kind: 'home' } as PageRef, lang })),
  ...slugRoutes().map((r) => ({ path: `/${r.lang}/${r.slug}/`, ref: r.ref, lang: r.lang })),
];

test.describe('fælles sider', () => {
  for (const p of pages) {
    test(`${p.path} svarer 200 med h1, canonical og hreflang`, async ({ page }) => {
      const res = await page.goto(p.path);
      expect(res?.status()).toBe(200);
      // Ingen vandret rulning (fx fra et lukket menupanel), heller ikke på mobil.
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
      // Navneskiftet: det gamle navn må ikke forekomme nogen steder i den byggede side.
      expect((await res!.text()).toLowerCase()).not.toContain(OLD_NAME);
      await expect(page.locator('html')).toHaveAttribute('lang', p.lang);
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', new URL(p.path, SITE.url).href);
      const alts = alternatesFor(p.ref);
      for (const l of LANGS) {
        await expect(page.locator(`link[rel="alternate"][hreflang="${l}"]`)).toHaveAttribute('href', new URL(alts[l], SITE.url).href);
      }
      // x-default: forsiderne peger på sprogvalget (/), alle andre sider på den engelske udgave af samme side.
      const xDefault = p.ref.kind === 'home' ? '/' : alts.en;
      await expect(page.locator('link[rel="alternate"][hreflang="x-default"]')).toHaveAttribute('href', new URL(xDefault, SITE.url).href);
    });
  }

  test('forsiden viser Web & Biz, ClassKit og DevKit med værktøjer', async ({ page }) => {
    await page.goto('/da/');
    const main = page.locator('main');
    // Alle 7 Web & Biz-værktøjer er færdige og står som links; intet i Web & Biz er "kommer snart".
    const webBiz = main.locator('section.suite').filter({ has: page.getByRole('heading', { name: da.suites['web-biz'].name }) });
    for (const id of ['qr', 'vcard', 'barcode', 'favicon', 'csv', 'signature', 'invoice'] as const) {
      await expect(webBiz.getByRole('link', { name: da.tools[id].name }).first()).toBeVisible();
    }
    // ClassKit: alle 7 værktøjer er links.
    const classkit = main.locator('section.suite').filter({ has: page.getByRole('heading', { name: da.suites.classkit.name }) });
    for (const id of ['wheel', 'teams', 'timer', 'dice', 'random-number', 'bingo', 'word-bingo'] as const) await expect(classkit.getByRole('link', { name: da.tools[id].name })).toBeVisible();
    // DevKit D1: JSON, Base64 og JWT er links; hash, UUID og Unix-tid (D2) vises ikke.
    const devkit = main.locator('section.suite').filter({ has: page.getByRole('heading', { name: da.suites.devkit.name }) });
    for (const id of ['json', 'base64', 'jwt'] as const) await expect(devkit.getByRole('link', { name: da.tools[id].name })).toBeVisible();
    await expect(devkit.locator('a[href*="hash-generator"], a[href*="uuid-generator"], a[href*="unix-timestamp"]')).toHaveCount(0);
    // Fordelene gentager ikke "intet uploades" fra lead og mærke.
    for (const b of da.home.benefits) expect(b.toLowerCase()).not.toContain('upload');
    await expect(main.locator('.benefits li')).toHaveCount(da.home.benefits.length);
  });

  test('sprogskift fører til samme side på engelsk', async ({ page, mobile }) => {
    await page.goto('/da/qr-kode-generator/');
    if (mobile) await page.getByText(da.common.menuOpen, { exact: true }).click();
    await page.getByRole('link', { name: new RegExp(da.common.langSwitchLabel) }).click();
    await expect(page).toHaveURL(/\/en\/qr-code-generator\/$/);
  });

  test('ukendt adresse giver 404-siden', async ({ page }) => {
    const res = await page.goto('/da/findes-ikke/');
    expect(res?.status()).toBe(404);
    await expect(page.locator('h1')).toHaveText(da.notFound.h1);
  });

  test('værktøjssiden har JSON-LD WebApplication, badge, trin og FAQ', async ({ page }) => {
    await page.goto('/da/qr-kode-generator/');
    const ld = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent()) ?? '{}');
    expect(ld['@type']).toBe('WebApplication');
    expect(ld.url).toBe(new URL('/da/qr-kode-generator/', SITE.url).href);
    await expect(page.getByText(da.common.localBadge)).toBeVisible();
    await expect(page.locator('.howto li')).toHaveCount(da.tools.qr.howTo.length);
    await expect(page.locator('.faq details')).toHaveCount(da.tools.qr.faq.length);
  });

  for (const path of ['/da/qr-kode-generator/', '/da/vcard-visitkort/', '/da/stregkode-generator/']) test(`alle felter på ${path} har et tilgængeligt navn`, async ({ page }) => {
    await page.goto(path);
    for (const d of await page.locator('details.tool-settings').all()) {
      if (!(await d.evaluate((el: HTMLDetailsElement) => el.open))) await d.locator('summary').click();
    }
    const unnamed = await page.$$eval('input, select, textarea', (els) =>
      els
        .filter((el) => !(el as HTMLElement).closest('[hidden]'))
        .filter((el) => {
          const id = el.id;
          const byFor = id && document.querySelector(`label[for="${id}"]`);
          return !byFor && !el.closest('label') && !el.getAttribute('aria-label');
        })
        .map((el) => el.outerHTML),
    );
    expect(unnamed).toEqual([]);
  });

  test('værktøjet kan betjenes med tastaturet', async ({ page, browserName, mobile }) => {
    test.skip(mobile, 'Tastatur testes på desktop');
    test.skip(browserName === 'webkit', 'Safari springer links over med Tab som standard');
    await page.goto('/da/qr-kode-generator/');
    await page.locator('#qr-url').fill('');
    await expectState(page, 'empty');
    await page.locator('#qr-url').focus();
    await page.keyboard.type('nocloudkit.example');
    await expectState(page, 'verified');
    // Typevælgeren er en radiogruppe: pil skifter type.
    await page.getByRole('radio', { name: da.tools.qr.ui.types.url }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('radio', { name: da.tools.qr.ui.types.text, exact: true })).toBeChecked();
    await expect(page.locator('#qr-text')).toBeVisible();
  });

  test('værktøjet er synligt uden at scrolle', async ({ page }) => {
    await page.goto('/da/qr-kode-generator/');
    const viewport = page.viewportSize()!;
    const box = await page.locator('#qr-url').boundingBox();
    expect(box).not.toBeNull();
    expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height);
  });
});

test('/, 404 og manifest indeholder heller ikke det gamle navn', async ({ request }) => {
  for (const path of ['/', '/404.html', '/manifest.webmanifest']) {
    expect((await (await request.get(path)).text()).toLowerCase(), path).not.toContain(OLD_NAME);
  }
});

test('badget viser offline-tilstand, når nettet forsvinder', async ({ page, context }) => {
  await page.goto('/da/qr-kode-generator/');
  const badge = page.locator('[data-local-badge]');
  await expect(badge).toHaveText(da.common.localBadge);
  await context.setOffline(true);
  await expect(badge).toHaveText(da.common.offlineBadge);
  await expect(badge).toHaveClass(/offline/);
  await context.setOffline(false);
  await expect(badge).toHaveText(da.common.localBadge);
});

test.describe('omdirigering fra /', () => {
  test.describe('dansk browser', () => {
    test.use({ locale: 'da-DK' });
    test('sendes til /da/', async ({ page }) => {
      await page.goto('/');
      await expect(page).toHaveURL(/\/da\/$/);
    });
  });
  test.describe('engelsk browser', () => {
    test.use({ locale: 'en-US' });
    test('sendes til /en/', async ({ page }) => {
      await page.goto('/');
      await expect(page).toHaveURL(/\/en\/$/);
    });
  });
  test.describe('uden JavaScript', () => {
    test.use({ javaScriptEnabled: false });
    test('viser links til begge sprog', async ({ page }) => {
      await page.goto('/');
      await expect(page.locator('a[href="/da/"]')).toBeVisible();
      await expect(page.locator('a[href="/en/"]')).toBeVisible();
    });
  });
});
