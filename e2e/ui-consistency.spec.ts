// Besked 023 (afsnit A og C): ens indtastningsfelter på alle værktøjssider, og hovedhandlingen er synlig uden at rulle.
import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { TOOLS } from '../src/config/routes';

const tools = TOOLS.filter((t) => t.ready);

/** Åbner alle foldede sektioner, så felterne i dem også tjekkes. */
const openAll = (page: Page) => page.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)));

test.describe('Indtastningsfelter har samme stil som tekstfelterne', () => {
  for (const tool of tools)
    test(tool.id, async ({ page }) => {
      await page.goto(`/da/${tool.slug.da}/`);
      await openAll(page);
      const bad = await page.evaluate(() => {
        const main = document.querySelector('main')!;
        const ref = document.createElement('input');
        ref.type = 'text';
        main.append(ref);
        const r = getComputedStyle(ref);
        // Skrifttypen tjekkes ikke: hex-felterne er bevidst monospace.
        const keys = ['borderTopWidth', 'borderTopStyle', 'borderTopColor', 'borderRadius', 'backgroundColor'] as const;
        const want = Object.fromEntries(keys.map((k) => [k, r[k]]));
        ref.remove();
        const skip = new Set(['checkbox', 'radio', 'range', 'color', 'file', 'hidden', 'button', 'submit', 'reset', 'image']);
        const out: string[] = [];
        for (const el of document.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>('main input, main select, main textarea')) {
          if (el instanceof HTMLInputElement && skip.has(el.type)) continue;
          const box = el.getBoundingClientRect();
          if (!box.width || !box.height || el.closest('.visually-hidden')) continue;
          // DevKit-editoren: feltet er en del af en ramme med linjenumre; rammen har kanten (se DevEditor.astro).
          if (el.matches('[data-ed-text]')) {
            const frame = getComputedStyle(el.closest('.ed-body')!);
            const d = keys.filter((k) => k !== 'backgroundColor' && frame[k] !== want[k]).map((k) => `ramme ${k}=${frame[k]} (forventet ${want[k]})`);
            if (d.length) out.push(`textarea#${el.id}: ${d.join(', ')}`);
            continue;
          }
          const s = getComputedStyle(el);
          // Rullelister: WebKits iPhone-emulering melder kant 0 for en <select> med et valgt <option>, selv om den tegnes
          // med kant (set på skærmbillede). Derfor tjekkes, at vores egen stil er i brug: ingen indbygget stil og egen pil.
          const diff =
            el instanceof HTMLSelectElement
              ? [s.appearance === 'none' || `appearance=${s.appearance}`, s.backgroundImage.includes('data:image/svg+xml') || 'ingen egen pil'].filter((x): x is string => x !== true)
              : keys.filter((k) => s[k] !== want[k]).map((k) => `${k}=${s[k]} (forventet ${want[k]})`);
          if (box.height < 36) diff.push(`højde ${Math.round(box.height)} px`);
          if (diff.length) out.push(`${el.tagName.toLowerCase()}[type=${el.getAttribute('type') ?? ''}]#${el.id}: ${diff.join(', ')}`);
        }
        return out;
      });
      expect(bad).toEqual([]);
    });
});

/**
 * Hovedhandlingen pr. værktøj. ClassKit: knappen, der gør det, værktøjet er til. Web & Biz: det første, man udfylder
 * (på en telefon står resultatet naturligt under felterne), og på desktop også eksportknappen i højre kolonne.
 */
const MAIN: Record<string, { both: string; desktop?: string }> = {
  qr: { both: '#qr-url', desktop: 'role=button[name="Hent PNG"]' },
  vcard: { both: '#vc-firstName', desktop: 'role=button[name="Hent kontaktkort (.vcf)"]' },
  barcode: { both: '#bc-value', desktop: 'role=button[name="Hent PNG"]' },
  favicon: { both: '[data-dropzone]' },
  csv: { both: '[data-dropzone]' },
  signature: { both: '#sig-firstName', desktop: 'role=button[name="Kopiér signatur"]' },
  invoice: { both: '#inv-seller-name', desktop: 'role=button[name="Hent PDF"]' },
  wheel: { both: '[data-spin]' },
  teams: { both: '[data-distribute]' },
  timer: { both: '[data-start]' },
  dice: { both: '[data-roll]' },
  'random-number': { both: '[data-draw]' },
  bingo: { both: '[data-form] [data-pdf]' },
  'word-bingo': { both: '#wb-words' },
  // DevKit: feltet, man indsætter i; på desktop også resultatet ved siden af.
  json: { both: '#json-input', desktop: '#json-output' },
  base64: { both: '#b64-input', desktop: '#b64-output' },
  jwt: { both: '#jwt-input', desktop: '[data-status]' },
  hash: { both: '#hash-input', desktop: '[data-results] li' },
  uuid: { both: '[data-generate]', desktop: '#uuid-output' },
  'unix-time': { both: '#unix-input', desktop: '[data-out]' },
};

for (const viewport of [
  { width: 390, height: 844 },
  { width: 1280, height: 800 },
])
  test.describe(`Hovedhandlingen er synlig uden at rulle (${viewport.width} × ${viewport.height})`, () => {
    test.use({ viewport });
    for (const tool of tools)
      test(tool.id, async ({ page }) => {
        const main = MAIN[tool.id];
        expect(main, `hovedhandling for ${tool.id} er ikke defineret`).toBeTruthy();
        await page.goto(`/da/${tool.slug.da}/`);
        await page.evaluate(() => document.fonts.ready);
        const targets = [main.both, ...(viewport.width >= 900 && main.desktop ? [main.desktop] : [])];
        for (const sel of targets) {
          const el = page.locator(sel).first();
          await expect(el, sel).toBeVisible();
          const box = (await el.boundingBox())!;
          // Knapper skal ses helt; felter og flader mindst de øverste 44 px.
          const needed = Math.min(box.height, 44);
          expect(box.y + needed, `${sel} slutter ved ${Math.round(box.y + box.height)} px`).toBeLessThanOrEqual(viewport.height);
        }
      });
  });
