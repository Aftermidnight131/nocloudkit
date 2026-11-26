import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { QR_TYPES, buildPayload } from '../src/lib/qr/payload';
import { QR_CASES } from '../tests/unit/fixtures';
import da from '../src/i18n/da.json' with { type: 'json' };
import { SITE } from '../src/config/site';
import { PNG } from 'pngjs';
import { toUtf8ByteString } from '../src/lib/qr/payload';
import { makeQr, minPrintSizeMm } from '../src/lib/qr/matrix';
import { LOGO_SVG, afterRecheck, clickOutcome, decodePng, downloadPng, downloadVia, expectState, expectVerified, fillQr, makeLogoPng, openDesign, readDownload, settled, simulateRestoredFields } from './helpers';

const ui = da.tools.qr.ui;
const QR_PATH = '/da/qr-kode-generator/';

test.describe('Evigheds-QR ved første visning', () => {
  test('viser en verificeret eksempelkode uden brugerinput', { tag: '@smoke' }, async ({ page }) => {
    await page.goto(QR_PATH);
    await expect(page.locator('#qr-url')).toHaveValue(SITE.exampleUrl);
    await expectVerified(page);
    await expect(page.locator('[data-preview] canvas')).toHaveCount(1);
    await expect(page.locator('[data-ec]')).toBeHidden();
    await expect(page.getByRole('button', { name: ui.exportPng })).toBeEnabled();
    await expect(page.locator('#qr-png-size')).toHaveValue('1024');
    const png = await downloadVia(page, page.getByRole('button', { name: ui.exportPng }));
    expect(decodePng(png)).toBe(SITE.exampleUrl);
  });

  test('Design er åben på desktop og lukket på mobil', async ({ page, mobile }) => {
    await page.goto(QR_PATH);
    const open = await page.locator('[data-design]').evaluate((el: HTMLDetailsElement) => el.open);
    expect(open).toBe(!mobile);
  });

  test('logo kan trækkes ind og vises som forhåndsvisning', async ({ page }) => {
    await page.goto(QR_PATH);
    await expectVerified(page);
    await openDesign(page);
    const dropzone = page.locator('[data-dropzone]');
    await expect(dropzone).toContainText(ui.design.logoDrop);
    await expect(page.locator('[data-logo-preview]')).toBeHidden();
    const dataTransfer = await page.evaluateHandle((b64) => {
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      const dt = new DataTransfer();
      dt.items.add(new File([bytes], 'logo.png', { type: 'image/png' }));
      return dt;
    }, makeLogoPng().toString('base64'));
    await dropzone.dispatchEvent('dragenter', { dataTransfer });
    await expect(dropzone).toHaveClass(/dragover/);
    await dropzone.dispatchEvent('drop', { dataTransfer });
    await expect(dropzone).not.toHaveClass(/dragover/);
    await expect(page.locator('[data-ec]')).toHaveText(ui.msg.ecAuto);
    await expect(page.locator('[data-logo-preview]')).toBeVisible();
    await expect(page.locator('[data-logo-preview]')).toHaveAttribute('src', /^data:image\/png/);
    await expectVerified(page);
  });
});

test.describe('Evigheds-QR rundtur', () => {
  for (const type of QR_TYPES) {
    const { input, expected } = QR_CASES[type];

    test(`${type} uden logo: PNG afkodes til præcis input`, async ({ page }) => {
      expect(buildPayload(type, input as never)).toBe(expected);
      await page.goto(QR_PATH);
      await fillQr(page, type, input as never);
      await expectVerified(page);
      await expect(page.locator('[data-ec]')).toBeHidden();
      const png = await downloadPng(page, 1024);
      expect(decodePng(png)).toBe(expected);
    });

    test(`${type} med logo: PNG afkodes til præcis input`, async ({ page }) => {
      await page.goto(QR_PATH);
      await fillQr(page, type, input as never);
      await expectVerified(page);
      await openDesign(page);
      await page.locator('#qr-logo').setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: makeLogoPng() });
      await expect(page.locator('[data-ec]')).toHaveText(ui.msg.ecAuto);
      // Med logo kan stresstesten med rette melde "svær at læse" (fx Wi-Fi, der giver en stor kode); eksport er tilladt i begge tilfælde.
      await expectState(page, /^(verified|fragile)$/);
      const png = await downloadPng(page, 1024);
      expect(decodePng(png)).toBe(expected);
    });
  }
});

test.describe('Evigheds-QR eksport og advarsler', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(QR_PATH);
    await fillQr(page, 'url', { url: 'https://offsky.example/' });
    await expectVerified(page);
  });

  test('SVG-logo uden størrelse virker', async ({ page }) => {
    await openDesign(page);
    await expect(page.getByRole('button', { name: ui.design.removeLogo })).toBeHidden();
    await page.locator('#qr-logo').setInputFiles({ name: 'logo.svg', mimeType: 'image/svg+xml', buffer: LOGO_SVG });
    await expect(page.locator('[data-ec]')).toHaveText(ui.msg.ecAuto);
    await expectVerified(page);
    await page.getByRole('button', { name: ui.design.removeLogo }).click();
    await expect(page.locator('[data-ec]')).toBeHidden();
    await expect(page.getByRole('button', { name: ui.design.removeLogo })).toBeHidden();
  });

  test('PNG i 512, 1024 og 2048 px, SVG og PDF', { tag: '@smoke' }, async ({ page }) => {
    for (const size of [512, 1024, 2048]) {
      const png = await downloadPng(page, size);
      expect(png.readUInt32BE(16)).toBe(size);
      expect(decodePng(png)).toBe('https://offsky.example/');
    }
    const svg = (await downloadVia(page, page.getByRole('button', { name: ui.exportSvg, exact: true }))).toString('utf8');
    expect(svg).toMatch(/^<\?xml[\s\S]*<svg/);
    const pdf = await downloadVia(page, page.getByRole('button', { name: ui.exportPdf, exact: true }));
    expect(pdf.subarray(0, 8).toString('latin1')).toBe('%PDF-1.4');
    expect(pdf.subarray(-8).toString('latin1')).toContain('%%EOF');
  });

  test('advarer ved lav kontrast og når koden ikke kan scannes', async ({ page }) => {
    await openDesign(page);
    await page.locator('#qr-fg').fill('#f4f4f4');
    await expect(page.locator('[data-warning="contrast"]')).toBeVisible();
    await expectState(page, 'unscannable');
    await expect(page.locator('[data-status]')).toHaveText(ui.msg.unscannableNoLogo);
  });

  test('kode der ikke kan scannes: eksport er spærret, indtil brugeren vælger "Hent alligevel"', async ({ page }) => {
    const png = page.getByRole('button', { name: ui.exportPng });
    const anyway = page.getByRole('button', { name: ui.downloadAnyway });
    await expect(anyway).toBeHidden();
    await openDesign(page);
    await page.locator('#qr-fg').fill('#f4f4f4');
    await expectState(page, 'unscannable');
    for (const b of await page.locator('[data-export]').all()) await expect(b).toBeDisabled();
    await anyway.click();
    await expect(anyway).toBeHidden();
    await expect(png).toBeEnabled();
    const file = await downloadVia(page, png);
    expect(file.subarray(1, 4).toString('latin1')).toBe('PNG');
    // Ny ændring nulstiller valget.
    await page.locator('#qr-fg').fill('#f0f0f0');
    await expectState(page, 'unscannable');
    await expect(png).toBeDisabled();
    await expect(anyway).toBeVisible();
  });

  test('stort logo og lav kontrast rammer mellemtrinnet eller fejler', async ({ page }) => {
    await openDesign(page);
    await page.locator('#qr-logo').setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: makeLogoPng() });
    await expect(page.locator('[data-ec]')).toHaveText(ui.msg.ecAuto);
    await page.getByLabel(ui.design.logoSize).evaluate((el: HTMLInputElement) => {
      el.value = '0.7';
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await page.locator('#qr-fg').fill('#9a9a9a');
    const status = page.locator('[data-status]');
    await expectState(page, /^(fragile|unscannable)$/);
    if ((await status.getAttribute('data-state')) === 'fragile') {
      await expect(status).toHaveText(ui.msg.fragile);
      await expect(page.getByRole('button', { name: ui.exportPng })).toBeEnabled();
    }
  });

  /** Gør scan-tjekket langsomt, så et klik med sikkerhed lander, mens det kører. */
  async function slowCheck(page: Page) {
    await page.evaluate(() => {
      const orig = window.createImageBitmap.bind(window);
      window.createImageBitmap = (async (...args: Parameters<typeof createImageBitmap>) => {
        await new Promise((r) => setTimeout(r, 600));
        return orig(...args);
      }) as typeof createImageBitmap;
    });
  }

  test('klik under scan-tjekket venter på tjekket og henter den nye kode', async ({ page }) => {
    await slowCheck(page);
    await page.locator('#qr-url').fill('https://offsky.example/ny');
    await expect(page.locator('[data-status]')).toHaveAttribute('data-state', 'checking');
    // Knappen bevarer sin tilstand under tjekket, så klikket ikke rammer en knap, der lige er slået fra.
    const [download] = await Promise.all([page.waitForEvent('download'), page.locator('[data-export="png"]').click()]);
    expect(decodePng(await readDownload(download))).toBe('https://offsky.example/ny');
  });

  test('klik under scan-tjekket på en kode, der ikke kan scannes: ingen fil, men en synlig besked', async ({ page }) => {
    let downloads = 0;
    page.on('download', () => downloads++);
    await openDesign(page);
    await slowCheck(page);
    await page.locator('#qr-fg-hex').fill('#f4f4f4');
    await expect(page.locator('[data-status]')).toHaveAttribute('data-state', 'checking');
    const result = await clickOutcome(page, page.locator('[data-export="png"]'));
    expect(result.kind).toBe('message');
    await expectState(page, 'unscannable');
    expect(downloads).toBe(0);
  });

  test('for langt indhold rydder forhåndsvisningen', async ({ page }) => {
    await expect(page.locator('[data-preview] canvas')).toHaveCount(1);
    await page.locator('#qr-url').fill(`https://offsky.example/${'æ'.repeat(1500)}`);
    await expectState(page, 'too-long');
    await expect(page.locator('[data-preview] canvas, [data-preview] svg')).toHaveCount(0);
    await expect(page.getByRole('button', { name: ui.exportPng })).toBeDisabled();
  });

  test('lys kode på mørk baggrund: advarsel og højst gul status', async ({ page }) => {
    await openDesign(page);
    await page.locator('#qr-fg').fill('#ffffff');
    await page.locator('#qr-bg').fill('#000000');
    await expect(page.locator('[data-warning="inverted"]')).toBeVisible();
    // jsQR kan læse den inverterede kode, men mange telefonscannere kan ikke: aldrig grønt flueben.
    await expectState(page, 'fragile');
    // Uden logo nævner teksten ikke logoet (besked 032).
    await expect(page.locator('[data-status]')).toHaveText(ui.msg.fragileNoLogo);
    await expect(page.getByRole('button', { name: ui.exportPng })).toBeEnabled();
  });

  test('eksport-lås: ændres koden under eksporten, hentes intet, og det siges', async ({ page }) => {
    let downloads = 0;
    page.on('download', () => downloads++);
    await page.locator('#qr-png-size').selectOption('2048');
    // Gør billedbehandlingen langsom, så ændringen sker midt i eksporten uanset maskinens hastighed.
    await page.evaluate(() => {
      const orig = window.createImageBitmap.bind(window);
      window.createImageBitmap = (async (...args: Parameters<typeof createImageBitmap>) => {
        await new Promise((r) => setTimeout(r, 800));
        return orig(...args);
      }) as typeof createImageBitmap;
    });
    await page.getByRole('button', { name: ui.exportPng }).click();
    // Alle knapper er låst, mens filen laves.
    await expect(page.getByRole('button', { name: ui.exportSvg, exact: true })).toBeDisabled();
    await afterRecheck(page, () => page.locator('#qr-url').fill('https://offsky.example/ny'));
    await expect(page.locator('[data-export-note]')).toHaveText(ui.msg.exportChanged, { timeout: 5_000 });
    await page.waitForTimeout(1000);
    expect(downloads).toBe(0);
    // Næste eksport virker, indeholder den nye kode, og beskeden forsvinder.
    expect(decodePng(await downloadPng(page, 512))).toBe('https://offsky.example/ny');
    await expect(page.locator('[data-export-note]')).toBeHidden();
  });

  test('klik på "Hent PNG" lige efter en ændring giver den nye kode eller en synlig besked – aldrig ingenting', async ({ page }) => {
    // Straks (før pausen på 150 ms) og midt i det nye tjek: i begge tilfælde skal klikket give et resultat.
    for (const [i, wait] of [0, 170, 0, 170].entries()) {
      const url = `https://offsky.example/straks-${i}`;
      await page.locator('#qr-url').fill(url);
      if (wait) await page.waitForTimeout(wait);
      const result = await clickOutcome(page, page.locator('[data-export="png"]'));
      if (result.kind === 'download') expect(decodePng(result.file)).toBe(url);
      else expect(result.text).not.toBe('');
      await settled(page);
    }
  });

  test('blur efter skrivning afbryder ikke eksporten', async ({ page }) => {
    await page.locator('#qr-url').fill('https://offsky.example/blur');
    await expectState(page, 'verified');
    // Klik direkte fra feltet: blur udløser "change", men intet er ændret.
    expect(decodePng(await downloadVia(page, page.getByRole('button', { name: ui.exportPng })))).toBe('https://offsky.example/blur');
  });

  test('hex-felt ved farvevælgeren synkroniserer begge veje', async ({ page }) => {
    await openDesign(page);
    const hex = page.locator('#qr-fg-hex');
    await hex.fill('#0b6b4e');
    await expect(page.locator('#qr-fg')).toHaveValue('#0b6b4e');
    await expectState(page, 'verified');
    await hex.fill('123');
    await expect(page.locator('#qr-fg')).toHaveValue('#112233');
    await hex.fill('zz');
    await expect(hex).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#qr-fg-hex-error')).toHaveText(ui.design.hexInvalid);
    await expect(page.locator('#qr-fg')).toHaveValue('#112233');
    await page.locator('#qr-fg').fill('#000000');
    await expect(hex).toHaveValue('#000000');
    await expect(hex).toHaveAttribute('aria-invalid', 'false');
    await expect(page.locator('#qr-fg-hex-error')).toBeHidden();
  });

  test('SVG-logo renses for script, on*-attributter, foreignObject og eksterne links, men forbliver vektor', async ({ page }) => {
    const evil = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 100 100" onload="alert(1)">' +
        '<script>alert(2)</script>' +
        '<foreignObject width="100" height="100"><div xmlns="http://www.w3.org/1999/xhtml">hej</div></foreignObject>' +
        '<a href="javascript:alert(3)"><circle cx="50" cy="50" r="45" fill="#0b6b4e" onclick="alert(4)"/></a>' +
        '<image xlink:href="https://evil.example/x.png" width="10" height="10"/>' +
        '<text x="50" y="62" font-size="36" text-anchor="middle" fill="#fff">LK</text></svg>',
    );
    await openDesign(page);
    await page.locator('#qr-logo').setInputFiles({ name: 'logo.svg', mimeType: 'image/svg+xml', buffer: evil });
    // getAttribute venter ikke på indlæsningen; det gør toHaveAttribute.
    await expect(page.locator('[data-logo-preview]')).toHaveAttribute('src', /^data:image\/svg\+xml;base64,/, { timeout: 10_000 });
    const src = (await page.locator('[data-logo-preview]').getAttribute('src')) ?? '';
    const logo = Buffer.from(src.split(',')[1], 'base64').toString('utf8');
    for (const bad of ['<script', 'onload', 'onclick', 'foreignObject', 'javascript:', 'evil.example']) expect(logo, bad).not.toContain(bad);
    expect(logo).toContain('<circle');
    expect(logo).toContain('>LK<');
    await expectState(page, /^(verified|fragile)$/);
    // SVG-eksporten indeholder logoet som renset vektor.
    const svg = (await downloadVia(page, page.getByRole('button', { name: ui.exportSvg, exact: true }))).toString('utf8');
    expect(svg).toContain('data:image/svg+xml;base64,');
    const embedded = /data:image\/svg\+xml;base64,([A-Za-z0-9+/=]+)/.exec(svg)![1];
    const embeddedSvg = Buffer.from(embedded, 'base64').toString('utf8');
    for (const bad of ['<script', 'onload', 'foreignObject', 'javascript:']) expect(embeddedSvg, bad).not.toContain(bad);
  });

  test('gennemsigtig baggrund: PNG med alfa, scan-tjek på hvidt, note og slået-fra baggrundsvælger', async ({ page }) => {
    await openDesign(page);
    // Vent på det nye tjek: ellers kan klikket på "Hent PNG" ramme knappen i det øjeblik, tjekket slår den fra
    // (set i WebKit mobil på Linux, hvor knappen først skal rulles frem).
    await afterRecheck(page, () => page.getByLabel(ui.design.transparent).check());
    await expect(page.locator('#qr-bg')).toBeDisabled();
    await expect(page.locator('#qr-bg-hex')).toBeDisabled();
    await expect(page.getByText(ui.design.transparentNote)).toBeVisible();
    await expectState(page, 'verified');
    const file = await downloadPng(page, 512);
    const png = PNG.sync.read(file);
    expect(png.data[3]).toBe(0); // øverste venstre pixel (stillezonen) er gennemsigtig
    expect(decodePng(file)).toBe('https://offsky.example/');
    const svg = (await downloadVia(page, page.getByRole('button', { name: ui.exportSvg, exact: true }))).toString('utf8');
    expect(svg).toContain('transparent');
  });

  test('anbefalet trykstørrelse vises under status', async ({ page }) => {
    const n = minPrintSizeMm(makeQr(toUtf8ByteString('https://offsky.example/'), 'M').getModuleCount());
    await expect(page.locator('[data-print-size]')).toHaveText(ui.msg.printSize.replaceAll('{n}', String(n)));
  });

  test('test-hint vises under en verificeret kode på desktop, ikke på mobil', async ({ page, mobile }) => {
    const hint = page.getByText(ui.testHint);
    if (mobile) await expect(hint).toBeHidden();
    else await expect(hint).toBeVisible();
  });

  test('"Kopiér billede" uden udklipsholder-tilladelse: skjult eller med en synlig besked', async ({ page, browserName }) => {
    test.skip(browserName === 'chromium', 'Chromium testes med tilladelse nedenfor');
    const copy = page.getByRole('button', { name: ui.copyImage });
    if (!(await copy.isVisible())) return; // ClipboardItem mangler: knappen er skjult, som den skal.
    await copy.click();
    await expect(page.locator('[data-copied]:not([hidden]), [data-status][data-state="copy-error"]')).toHaveCount(1, { timeout: 10_000 });
  });

  test('"Kopiér billede" lægger en PNG, der kan scannes, i udklipsholderen', async ({ page, context, browserName }) => {
    test.skip(browserName !== 'chromium', 'Udklipsholder-tilladelser kan kun gives i Chromium under test');
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.getByRole('button', { name: ui.copyImage }).click();
    await expect(page.locator('[data-copied]')).toHaveText(ui.msg.copied);
    const b64 = await page.evaluate(async () => {
      const [item] = await navigator.clipboard.read();
      const blob = await item.getType('image/png');
      const bytes = new Uint8Array(await blob.arrayBuffer());
      let bin = '';
      for (const b of bytes) bin += String.fromCharCode(b);
      return btoa(bin);
    });
    expect(decodePng(Buffer.from(b64, 'base64'))).toBe('https://offsky.example/');
  });

  test('tomt felt slår eksport fra', async ({ page }) => {
    await page.getByLabel(ui.fields.url).fill('');
    await expectState(page, 'empty');
    await expect(page.getByRole('button', { name: ui.exportPng })).toBeDisabled();
  });
});

test.describe('Scan-tjek i Web Worker', () => {
  test('tjekket kører i en worker, ikke i hovedtråden', async ({ page }) => {
    const worker = page.waitForEvent('worker', { predicate: (w) => w.url().includes('scan-worker'), timeout: 15_000 });
    await page.goto(QR_PATH);
    await worker;
    await expectVerified(page);
  });

  for (const [name, init] of [
    [
      'uden Worker i browseren',
      () => Object.defineProperty(window, 'Worker', { value: undefined, configurable: true }),
    ],
    [
      'når workeren fejler',
      () => {
        // En worker, der ikke kan indlæses (som en browser uden modul-workers). Samme oprindelse, så CSP tillader den.
        const Orig = window.Worker;
        Object.defineProperty(window, 'Worker', {
          configurable: true,
          value: class extends Orig {
            constructor() {
              super('/findes-ikke-worker.js', { type: 'module' });
            }
          },
        });
      },
    ],
  ] as const) {
    test(`fallback ${name}: tjek og eksport virker i hovedtråden`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.addInitScript(init);
      await page.goto(QR_PATH);
      await expectVerified(page);
      await fillQr(page, 'url', { url: 'https://offsky.example/fallback' });
      await expectVerified(page);
      expect(decodePng(await downloadPng(page, 512))).toBe('https://offsky.example/fallback');
      // En kode, der ikke kan scannes, fanges også uden worker.
      await openDesign(page);
      await page.locator('#qr-fg-hex').fill('#f4f4f4');
      await expectState(page, 'unscannable');
      expect(errors).toEqual([]);
    });
  }
});

test.describe('Husk mit design', () => {
  test('gemmes på enheden, genbruges i vCard og slettes, når fluebenet fjernes', async ({ page }) => {
    await page.goto(QR_PATH);
    await expectVerified(page);
    await openDesign(page);
    await page.locator('#qr-fg-hex').fill('#0b6b4e');
    await page.locator('#qr-dots').selectOption('dots');
    await expectState(page, 'verified');
    await page.getByLabel(ui.design.remember).check();
    await page.reload();
    await openDesign(page);
    await expect(page.locator('#qr-fg')).toHaveValue('#0b6b4e');
    await expect(page.locator('#qr-fg-hex')).toHaveValue('#0b6b4e');
    await expect(page.locator('#qr-dots')).toHaveValue('dots');
    await expect(page.getByLabel(ui.design.remember)).toBeChecked();
    // Samme design på vCard-siden.
    await page.goto('/da/vcard-visitkort/');
    await expect(page.locator('#qr-fg')).toHaveValue('#0b6b4e');
    // Fjern fluebenet: de gemte værdier slettes.
    await openDesign(page);
    await page.getByLabel(ui.design.remember).uncheck();
    expect(await page.evaluate(() => localStorage.getItem('offsky:qr-design'))).toBeNull();
    await page.reload();
    // Intet er gemt: alle felter står på standard, også i Firefox, der ellers genskaber formularværdier.
    await openDesign(page);
    await expect(page.locator('#qr-fg')).toHaveValue('#000000');
    await expect(page.locator('#qr-fg-hex')).toHaveValue('#000000');
    await expect(page.locator('#qr-dots')).toHaveValue('square');
    await expect(page.getByLabel(ui.design.remember)).not.toBeChecked();
  });

  test('felter, browseren genskaber, overskrives af standard eller det gemte design', async ({ page }) => {
    await simulateRestoredFields(page, { '#qr-fg': '#0b6b4e', '#qr-fg-hex': '#0b6b4e', '#qr-dots': 'dots', '#qr-transparent': true, '#qr-remember': true });
    await page.goto(QR_PATH);
    await expectVerified(page);
    await openDesign(page);
    await expect(page.locator('#qr-fg')).toHaveValue('#000000');
    await expect(page.locator('#qr-fg-hex')).toHaveValue('#000000');
    await expect(page.locator('#qr-dots')).toHaveValue('square');
    await expect(page.getByLabel(ui.design.transparent)).not.toBeChecked();
    await expect(page.getByLabel(ui.design.remember)).not.toBeChecked();
    // Med et gemt design vinder det gemte over det genskabte.
    await page.evaluate(() =>
      localStorage.setItem('offsky:qr-design', JSON.stringify({ fg: '#222222', bg: '#ffffff', dots: 'rounded', corners: 'square', cornerDots: 'square', transparent: false })),
    );
    await page.reload();
    await expectVerified(page);
    await openDesign(page);
    await expect(page.locator('#qr-fg')).toHaveValue('#222222');
    await expect(page.locator('#qr-fg-hex')).toHaveValue('#222222');
    await expect(page.locator('#qr-dots')).toHaveValue('rounded');
    await expect(page.getByLabel(ui.design.remember)).toBeChecked();
  });

  test('blokeret lager giver ingen fejl', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new DOMException('Blokeret', 'SecurityError');
        },
      });
    });
    await page.goto(QR_PATH);
    await expectVerified(page);
    await openDesign(page);
    await page.getByLabel(ui.design.remember).check();
    await page.locator('#qr-fg-hex').fill('#222222');
    await expectState(page, 'verified');
    expect(errors).toEqual([]);
  });
});
