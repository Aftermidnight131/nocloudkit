import { expect, type Download, type Page } from '@playwright/test';
import { PNG } from 'pngjs';
import jsQR from 'jsqr';
import type { QrInput, QrType } from '../src/lib/qr/payload';
import da from '../src/i18n/da.json' with { type: 'json' };

const ui = da.tools.qr.ui;

export async function readDownload(download: Download): Promise<Buffer> {
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks);
}

/** Afkoder en PNG i Node med jsQR – uafhængigt af værktøjets eget scan-tjek. */
export function decodePng(buffer: Buffer): string | null {
  const png = PNG.sync.read(buffer);
  // Gennemsigtige pixels lægges på hvidt (som på papir); jsQR ignorerer ellers alfa og ser dem som sort.
  const data = new Uint8ClampedArray(png.data);
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3] / 255;
    for (let c = 0; c < 3; c++) data[i + c] = data[i + c] * a + 255 * (1 - a);
    data[i + 3] = 255;
  }
  const result = jsQR(data, png.width, png.height);
  return result ? result.data : null;
}

/**
 * Udfylder en QR-type. Siden starter med et verificeret eksempel, så linkfeltet ryddes først;
 * ellers kunne testen læse den gamle "verificeret" status, før den nye kode er tjekket.
 */
export async function fillQr<T extends QrType>(page: Page, type: T, input: QrInput[T]) {
  await settled(page);
  await page.locator('#qr-url').fill('');
  await expectState(page, 'empty');
  await page.getByRole('radio', { name: ui.types[type], exact: true }).check();
  const v = input as Record<string, string | boolean>;
  switch (type) {
    case 'url':
      await page.locator('#qr-url').fill(v.url as string);
      break;
    case 'text':
      await page.locator('#qr-text').fill(v.text as string);
      break;
    case 'wifi':
      await page.locator('#qr-ssid').fill(v.ssid as string);
      await page.locator('#qr-encryption').selectOption(v.encryption as string);
      if (v.encryption !== 'nopass') await page.locator('#qr-password').fill(v.password as string);
      await page.locator('input[name="hidden"]').setChecked(Boolean(v.hidden));
      break;
    case 'email':
      await page.locator('#qr-to').fill(v.to as string);
      await page.locator('#qr-subject').fill(v.subject as string);
      await page.locator('#qr-body').fill(v.body as string);
      break;
    case 'phone':
      await page.locator('#qr-phone').fill(v.phone as string);
      break;
    case 'sms':
      await page.locator('#qr-sms-phone').fill(v.phone as string);
      await page.locator('#qr-sms-message').fill(v.message as string);
      break;
  }
}

/**
 * Venter, til QR-status gælder koden på skærmen. Efter en ændring står den gamle status (fx "verificeret") i en
 * kort pause, før det nye tjek starter; studiet markerer den som forældet med `data-settled="false"` imens.
 * Alle tests, der læser QR-status eller eksporterer efter en ændring, skal gå gennem denne (eller expectState).
 */
export async function settled(page: Page) {
  await expect(page.locator('[data-status]')).toHaveAttribute('data-settled', 'true', { timeout: 15_000 });
}

/** Venter på et færdigt tjek af koden på skærmen og forventer `state`. */
export async function expectState(page: Page, state: string | RegExp) {
  await settled(page);
  await expect(page.locator('[data-status]')).toHaveAttribute('data-state', state);
}

export async function expectVerified(page: Page, text: string = ui.msg.verified) {
  await expectState(page, 'verified');
  await expect(page.locator('[data-status]')).toHaveText(text);
}

/** Åbner Design-sektionen, hvis den er lukket (den er åben som standard på desktop). */
export async function openDesign(page: Page) {
  const design = page.locator('[data-design]');
  if (!(await design.evaluate((el: HTMLDetailsElement) => el.open))) await design.locator('summary').click();
}

export async function downloadPng(page: Page, size: 512 | 1024 | 2048 | number): Promise<Buffer> {
  await page.locator('#qr-png-size').selectOption(String(size));
  return downloadVia(page, page.locator('[data-export="png"]'));
}

/**
 * Kører en handling og venter på et nyt scan-tjek bagefter. Uden dette kan en test læse status fra
 * før ændringen, fordi opdateringen først starter efter en kort pause (150 ms).
 */
export async function afterRecheck(page: Page, action: () => Promise<void>) {
  await page.evaluate(() => {
    const st = document.querySelector('[data-status]') as HTMLElement;
    const w = window as unknown as { __checks: number; __checkObs?: MutationObserver };
    w.__checks = 0;
    w.__checkObs?.disconnect();
    w.__checkObs = new MutationObserver(() => {
      if (st.dataset.state === 'checking') w.__checks++;
    });
    w.__checkObs.observe(st, { attributes: true, attributeFilter: ['data-state'] });
  });
  await action();
  await page.waitForTimeout(250);
  await expect.poll(() => page.evaluate(() => (window as unknown as { __checks: number }).__checks), { timeout: 15_000 }).toBeGreaterThan(0);
  await settled(page);
}

/**
 * Efterligner Firefox, der genskaber formularværdier ved genindlæsning: felterne får andre værdier, når HTML'en er
 * læst, men før sidens scripts kører (`interactive` kommer før modul-scripts). Virker i alle browsere.
 */
export async function simulateRestoredFields(page: Page, values: Record<string, string | boolean>) {
  await page.addInitScript((values: Record<string, string | boolean>) => {
    document.addEventListener('readystatechange', () => {
      if (document.readyState !== 'interactive') return;
      for (const [selector, value] of Object.entries(values)) {
        const el = document.querySelector<HTMLInputElement | HTMLSelectElement>(selector);
        if (!el) continue;
        if (typeof value === 'boolean') (el as HTMLInputElement).checked = value;
        else el.value = value;
      }
    });
  }, values);
}

/**
 * Klikker og venter på det første af: en download eller en synlig besked (eksport-note eller en fejlstatus).
 * Bruges til at vise, at et klik aldrig forsvinder uden resultat.
 */
export async function clickOutcome(
  page: Page,
  button: ReturnType<Page['locator']>,
): Promise<{ kind: 'download'; file: Buffer } | { kind: 'message'; text: string }> {
  const message = page.locator('[data-export-note]:not([hidden]), [data-status][data-state^="export-"], [data-status][data-state="unscannable"]');
  // 30 s: på CI's WebKit kan scan-tjekket tage over 15 s (#29); testen skal fange "intet sker", ikke langsomhed.
  const download = page.waitForEvent('download', { timeout: 30_000 });
  await button.click();
  const first = await Promise.race([
    download.then((d) => ({ kind: 'download' as const, d })),
    message.first().waitFor({ state: 'visible', timeout: 30_000 }).then(() => ({ kind: 'message' as const })),
  ]);
  if (first.kind === 'download') return { kind: 'download', file: await readDownload(first.d) };
  download.catch(() => {});
  return { kind: 'message', text: (await message.first().textContent()) ?? '' };
}

export async function downloadVia(page: Page, button: ReturnType<Page['locator']>): Promise<Buffer> {
  const [download] = await Promise.all([page.waitForEvent('download'), button.click()]);
  return readDownload(download);
}

/** Farverigt testlogo (PNG) lavet i hukommelsen. */
export function makeLogoPng(size = 240): Buffer {
  const png = new PNG({ width: size, height: size });
  const c = size / 2;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const inCircle = (x - c) ** 2 + (y - c) ** 2 < (size * 0.45) ** 2;
      const inSquare = Math.abs(x - c) < size * 0.2 && Math.abs(y - c) < size * 0.2;
      const [r, g, b] = inSquare ? [20, 60, 200] : inCircle ? [220, 40, 40] : [255, 255, 255];
      png.data[i] = r;
      png.data[i + 1] = g;
      png.data[i + 2] = b;
      png.data[i + 3] = 255;
    }
  return PNG.sync.write(png);
}

/** SVG-logo uden width/height – tester, at værktøjet selv giver det en størrelse. */
export const LOGO_SVG = Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="45" fill="#0b6b4e"/><text x="50" y="62" font-size="36" text-anchor="middle" fill="#fff">LK</text></svg>',
);
