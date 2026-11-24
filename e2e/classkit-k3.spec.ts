import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import da from '../src/i18n/da.json' with { type: 'json' };
import { readDownload } from './helpers';
import { SITE } from '../src/config/site';

const bui = da.tools.bingo.ui;
const wui = da.tools['word-bingo'].ui;
const lists = { ...da.classkit, ...da.classkit.lists };

async function ready(page: Page, sel: string) {
  await expect(page.locator(sel)).toHaveAttribute('data-ready', 'true');
}

async function pdfText(bytes: Buffer): Promise<string[]> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(bytes), isEvalSupported: false, standardFontDataUrl: 'node_modules/pdfjs-dist/standard_fonts/' }).promise;
  const out: string[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const content = await (await pdf.getPage(i)).getTextContent();
    out.push(content.items.map((it) => ('str' in it ? it.str : '')).join('\n'));
  }
  return out;
}

async function downloadPdf(page: Page): Promise<{ name: string; pages: string[] }> {
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('[data-pdf]').click()]);
  return { name: download.suggestedFilename(), pages: await pdfText(await readDownload(download)) };
}

/** Trækker `n` gange og returnerer det, der blev vist. */
async function drawMany(page: Page, n: number): Promise<string[]> {
  const shown: string[] = [];
  for (let i = 0; i < n; i++) {
    await page.locator('[data-draw]').click();
    shown.push((await page.locator('[data-current]').textContent()) ?? '');
  }
  return shown;
}

test.describe('Bankoplader', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/da/bankoplader/');
    await ready(page, '[data-bingo-tool]');
  });

  test('PDF med 30 danske plader: 3 pr. side, overskrift og numre, og teksten kan udtrækkes', { tag: '@smoke' }, async ({ page }) => {
    await page.locator('#bingo-heading').fill('Julebanko 2026 – Ærø');
    const { name, pages } = await downloadPdf(page);
    const series = await page.locator('[data-bingo-tool]').getAttribute('data-series');
    expect(name).toBe(`bankoplader-${series}.pdf`);
    expect(pages).toHaveLength(10);
    expect(pages[0]).toContain('Julebanko 2026 – Ærø');
    expect(pages[0]).toContain(`Plade ${series}-001`);
    expect(pages[9]).toContain(`Plade ${series}-030`);
    await expect(page.locator('[data-made]')).toContainText(`${series}-001`);
  });

  test('kildelinje nederst på pladerne – til som standard, kan slås fra, og valget huskes (besked 027)', async ({ page }) => {
    const credit = `${da.classkit.credit} · ${new URL(SITE.url).host}`;
    await page.locator('#bingo-count').fill('3');
    let { pages } = await downloadPdf(page);
    expect(pages[0]).toContain(credit);
    await page.getByLabel(da.classkit.creditLabel).uncheck();
    ({ pages } = await downloadPdf(page));
    expect(pages[0]).not.toContain(da.classkit.credit);
    await page.reload();
    await expect(page.getByLabel(da.classkit.creditLabel)).not.toBeChecked();
    // Valget deles med ord-bingo.
    await page.goto('/da/ordbingo/');
    await expect(page.getByLabel(da.classkit.creditLabel)).not.toBeChecked();
  });

  test('bingo 75 med 2 pr. side', async ({ page }) => {
    await page.getByLabel(bui.kindBingo).check({ force: true });
    await page.locator('#bingo-count').fill('5');
    await page.locator('#bingo-per-page').selectOption('2');
    const { pages } = await downloadPdf(page);
    expect(pages).toHaveLength(3);
    expect(pages[0].split('\n').filter((t) => t === 'FRI')).toHaveLength(2);
  });

  test('for mange plader giver en besked', async ({ page }) => {
    await page.locator('#bingo-count').fill('501');
    await page.locator('[data-pdf]').click();
    await expect(page.locator('[data-error]')).toHaveText(bui.badCount.replace('{max}', '500'));
  });

  test('opråber: alle 90 tal uden gentagelser; runden huskes ved genindlæsning; "Ny runde" kræver to klik', async ({ page }) => {
    const first = await drawMany(page, 10);
    await page.reload();
    await ready(page, '[data-bingo-tool]');
    await expect(page.locator('[data-progress]')).toHaveText(bui.drawn.replace('{n}', '10').replace('{total}', '90'));
    await expect(page.locator('[data-current]')).toHaveText(first.at(-1)!);
    const rest = await drawMany(page, 80);
    const all = [...first, ...rest];
    expect(new Set(all).size).toBe(90);
    await expect(page.locator('[data-called-board] li.hit')).toHaveCount(90);
    await expect(page.locator('[data-draw]')).toBeDisabled();
    await expect(page.locator('[data-progress]')).toHaveText(bui.allDrawn);
    await page.locator('[data-new-round]').click();
    await expect(page.locator('[data-draw]')).toBeDisabled();
    await page.getByRole('button', { name: bui.newRoundConfirm }).click();
    await expect(page.locator('[data-draw]')).toBeEnabled();
    await expect(page.locator('[data-called-board] li.hit')).toHaveCount(0);
  });

  test('pladetjek: rækker og fuld plade efter opråbte tal; ukendt plade giver besked', async ({ page }) => {
    await page.locator('#bingo-count').fill('3');
    await downloadPdf(page);
    const series = await page.locator('[data-bingo-tool]').getAttribute('data-series');
    await page.locator('#bingo-check').fill(`${series}2`);
    await page.getByRole('button', { name: bui.check }).click();
    await expect(page.locator('[data-bingo-tool]')).toHaveAttribute('data-check', '0');
    await expect(page.locator('[data-check-result]')).toContainText('Mangler:');
    await drawMany(page, 90);
    await page.getByRole('button', { name: bui.check }).click();
    await expect(page.locator('[data-check-result]')).toHaveText(bui.result.full.replace('{id}', `${series}-002`));
    await page.locator('#bingo-check').fill('Z-999');
    await page.getByRole('button', { name: bui.check }).click();
    await expect(page.locator('[data-bingo-tool]')).toHaveAttribute('data-check', 'unknown');
  });

  test('bingo 75: tavlen har 75 tal og bogstav foran; tavletilstand med mellemrum', async ({ page }) => {
    await page.getByLabel(bui.kindBingo).check({ force: true });
    await expect(page.locator('[data-called-board] li')).toHaveCount(75);
    await page.locator('h1').click();
    await page.keyboard.press('f');
    await expect(page.locator('[data-stage]')).toHaveClass(/board-mode/);
    await page.locator('body').press('Space');
    await expect(page.locator('[data-current]')).toHaveText(/^[BINGO] \d{1,2}$/);
    await expect(page.locator('html')).not.toHaveAttribute('data-fullscreen', 'pending');
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-stage]')).not.toHaveClass(/board-mode/);
  });
});

test.describe('Ord-bingo', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/da/ordbingo/');
    await ready(page, '[data-word-bingo-tool]');
  });

  const setWords = (page: Page, words: string[]) => page.locator('#wb-words').fill(words.join('\n'));

  test('PDF: plader med eksemplets ord, 2 pr. side og en opråberliste til sidst', { tag: '@smoke' }, async ({ page }) => {
    await page.locator('#wb-count').fill('4');
    await page.locator('#wb-heading').fill('Frugt på dansk');
    const { pages } = await downloadPdf(page);
    expect(pages).toHaveLength(3);
    expect(pages[2]).toContain('Opråberliste – Frugt på dansk');
    for (const w of da.tools['word-bingo'].example) expect(pages[2]).toContain(w);
    expect(pages[0]).toContain('Frugt på dansk');
    expect(pages[0].split('\n')).toContain('FRI');
    // Kildelinjen står på pladesiderne, ikke på opråberlisten (besked 027).
    expect(pages[0]).toContain(da.classkit.credit);
    expect(pages[2]).not.toContain(da.classkit.credit);
  });

  test('for få ord: besked og ingen PDF; præcis nok ord: advarsel om ens plader', async ({ page }) => {
    await setWords(page, ['en', 'to', 'tre']);
    await expect(page.locator('[data-error]')).toHaveText(wui.tooFew.replace('{need}', '24'));
    await expect(page.locator('[data-pdf]')).toBeDisabled();
    await page.getByLabel('3 × 3').check({ force: true });
    await expect(page.locator('[data-error]')).toHaveText(wui.tooFew.replace('{need}', '9'));
    await setWords(page, ['én', 'to', 'tre', 'fire', 'fem', 'seks', 'syv', 'otte', 'ni']);
    await expect(page.locator('[data-error]')).toBeHidden();
    await expect(page.locator('[data-warning]')).toHaveText(wui.sameWords);
    await expect(page.locator('[data-pdf]')).toBeEnabled();
  });

  test('lange ord og æøå kommer med i PDF’en; ord over 40 tegn forkortes med en besked', async ({ page }) => {
    const words = ['Rødgrødmedfløde', 'Æblekage', 'Ørkenrotte', 'Ålekvabbe', 'blåbærsyltetøj og flødeskum', '7 × 8', 'hund', 'kat', 'mus', 'x'.repeat(45)];
    await setWords(page, words);
    await page.getByLabel('3 × 3').check({ force: true });
    await expect(page.locator('[data-warning]')).toContainText(wui.tooLong.split(' {words}')[0].replace('{len}', '40'));
    await page.locator('#wb-count').fill('2');
    const { pages } = await downloadPdf(page);
    const list = pages.at(-1)!;
    for (const w of words.slice(0, 9)) expect(list).toContain(w);
    expect(list).toContain('x'.repeat(40));
    expect(list).not.toContain('x'.repeat(41));
  });

  test('opråber med ordene: alle én gang; pladetjek med fuld plade', async ({ page }) => {
    await page.getByLabel('3 × 3').check({ force: true });
    await page.locator('#wb-count').fill('2');
    await downloadPdf(page);
    const series = await page.locator('[data-word-bingo-tool]').getAttribute('data-series');
    const called = await drawMany(page, 30);
    expect(new Set(called).size).toBe(30);
    expect([...called].sort()).toEqual([...da.tools['word-bingo'].example].sort());
    await page.locator('#wb-check').fill(`${series}-001`);
    await page.getByRole('button', { name: wui.check }).click();
    await expect(page.locator('[data-check-result]')).toHaveText(wui.result.full.replace('{id}', `${series}-001`));
  });

  test('ordlisten gemmes som liste – i samme lager som klasserne, men ikke i klassevælgeren', async ({ page }) => {
    await setWords(page, ['hund', 'kat', 'mus', 'hest', 'ko', 'gris', 'får', 'ged', 'høne']);
    await page.getByRole('button', { name: lists.saveAsClass }).click();
    await page.getByLabel(lists.className).fill('Dyr');
    await page.getByRole('button', { name: lists.save, exact: true }).click();
    await expect(page.locator('[data-class-note]')).toHaveText(lists.saved.replace('{name}', 'Dyr'));
    const stored = JSON.parse((await page.evaluate(() => localStorage.getItem('nocloudkit:classes')))!);
    expect(stored.classes).toEqual([expect.objectContaining({ kind: 'list', name: 'Dyr' })]);
    await page.goto('/da/navnehjul/');
    await ready(page, '[data-wheel-tool]');
    await expect(page.locator('#wheel-class option')).toHaveCount(1);
    await page.goto('/da/ordbingo/');
    await ready(page, '[data-word-bingo-tool]');
    await expect(page.locator('#wb-words')).toHaveValue('hund\nkat\nmus\nhest\nko\ngris\nfår\nged\nhøne');
  });
});

test('mobil: de nye sider har ingen vandret rulning', async ({ page, mobile }) => {
  test.skip(!mobile, 'Kun mobil');
  for (const path of ['/da/bankoplader/', '/da/ordbingo/', '/da/holdinddeler/', '/da/timer/', '/da/kast-terning/']) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), path).toBe(true);
  }
});
