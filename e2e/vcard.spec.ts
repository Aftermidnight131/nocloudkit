import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { EMPTY_VCARD, buildVCard, type VCardInput } from '../src/lib/vcard';
import da from '../src/i18n/da.json' with { type: 'json' };
import en from '../src/i18n/en.json' with { type: 'json' };
import { afterRecheck, clickOutcome, decodePng, downloadPng, downloadVia, expectState, expectVerified, makeLogoPng, openDesign, readDownload, settled } from './helpers';

const PATH = { da: '/da/vcard-visitkort/', en: '/en/vcard-business-card/' } as const;
const ui = da.tools.vcard.ui;
const example = da.tools.vcard.example as VCardInput;
const KEYS = Object.keys(EMPTY_VCARD) as (keyof VCardInput)[];

const field = (page: Page, key: keyof VCardInput) => page.locator(`#vc-${key}`);

test.describe('vCard-visitkort', () => {
  test('kompakt QR-kode: kun navn, telefon og e-mail i koden, begge trykstørrelser vises, og .vcf-filen har stadig alt (besked 023)', async ({ page }) => {
    await page.goto(PATH.da);
    await expectVerified(page, da.tools.qr.ui.msg.verified);
    const ex = da.tools.vcard.example as VCardInput;
    const sizes = page.locator('[data-qr-sizes]');
    await expect(sizes).toBeVisible();
    const [full, compact] = ((await sizes.textContent()) ?? '').match(/\d+/g)!.map(Number);
    expect(compact).toBeLessThan(full);
    await page.getByLabel(da.tools.vcard.ui.compactQr).check();
    await expectVerified(page, da.tools.qr.ui.msg.verified);
    expect(decodePng(await downloadPng(page, 1024))).toBe(buildVCard(ex, { compact: true }));
    // Eksemplet er ikke ryddet, og .vcf-filen er hele kortet.
    await expect(page.locator('#vc-org')).toHaveValue(ex.org);
    const vcf = new TextDecoder().decode(await downloadVia(page, page.getByRole('button', { name: da.tools.vcard.ui.downloadVcf })));
    expect(vcf).toContain('ORG:');
  });

  for (const [lang, dict] of [['da', da], ['en', en]] as const) {
    test(`${lang}: eksemplet giver en verificeret QR-kode uden brugerinput`, async ({ page }) => {
      await page.goto(PATH[lang]);
      await expectVerified(page, dict.tools.qr.ui.msg.verified);
      await expect(page.getByRole('button', { name: dict.tools.vcard.ui.downloadVcf })).toBeEnabled();
      await expect(page.getByRole('button', { name: dict.tools.vcard.ui.clearAll })).toBeVisible();
      const expected = buildVCard(dict.tools.vcard.example as VCardInput)!;
      expect(decodePng(await downloadPng(page, 1024))).toBe(expected);
    });
  }

  test('første ændring rydder resten af eksemplet', async ({ page }) => {
    await page.goto(PATH.da);
    await settled(page);
    await field(page, 'firstName').fill('Anna');
    for (const key of KEYS.filter((k) => k !== 'firstName')) await expect(field(page, key), key).toHaveValue('');
    await expect(field(page, 'firstName')).toHaveValue('Anna');
    await expect(page.getByText(ui.exampleCleared)).toBeVisible();
    // "Ryd alle felter" bliver stående, så brugeren også kan tømme sine egne indtastninger.
    await expect(page.getByRole('button', { name: ui.clearAll })).toBeVisible();
    // Kortet indeholder kun det, brugeren har skrevet.
    await settled(page);
    expect(decodePng(await downloadPng(page, 1024))).toBe(buildVCard({ ...EMPTY_VCARD, firstName: 'Anna' }));
  });

  test('klik på "Hent PNG" straks efter første ændring (som rydder eksemplet) giver det nye kort eller en besked', async ({ page }) => {
    await page.goto(PATH.da);
    await settled(page);
    await page.locator('#qr-png-size').selectOption('1024');
    await field(page, 'firstName').fill('Anna');
    const result = await clickOutcome(page, page.locator('[data-export="png"]'));
    if (result.kind === 'download') expect(decodePng(result.file)).toBe(buildVCard({ ...EMPTY_VCARD, firstName: 'Anna' }));
    else expect(result.text).not.toBe('');
  });

  test('"Ryd alle felter" tømmer formularen, også egne indtastninger', async ({ page }) => {
    await page.goto(PATH.da);
    await settled(page);
    await field(page, 'firstName').fill('Anna');
    await field(page, 'email').fill('anna@eksempel.dk');
    await page.getByRole('button', { name: ui.clearAll }).click();
    for (const key of KEYS) await expect(field(page, key), key).toHaveValue('');
    await expectState(page, 'empty');
    await expect(page.getByRole('button', { name: ui.downloadVcf })).toBeDisabled();
    await expect(field(page, 'firstName')).toBeFocused();
  });

  test('.vcf er vCard 3.0 i UTF-8 med escaping af ; , og linjeskift', { tag: '@smoke' }, async ({ page }) => {
    await page.goto(PATH.da);
    await settled(page);
    await field(page, 'firstName').fill(example.firstName);
    await field(page, 'lastName').fill(example.lastName);
    await field(page, 'note').fill('Åbent; man, tirs\nLukket i weekenden');
    const file = await downloadVia(page, page.getByRole('button', { name: ui.downloadVcf }));
    const text = new TextDecoder('utf-8', { fatal: true }).decode(file);
    expect(text.startsWith('BEGIN:VCARD\r\nVERSION:3.0\r\n')).toBe(true);
    expect(text).toContain('N:Sørensen;Mette;;;\r\n');
    expect(text).toContain('NOTE:Åbent\\; man\\, tirs\\nLukket i weekenden\r\n');
    expect(text).not.toContain(example.org);
    expect(text.endsWith('END:VCARD\r\n')).toBe(true);
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: ui.downloadVcf }).click(),
    ]);
    expect(download.suggestedFilename()).toBe('Mette-Sørensen.vcf');
    expect((await readDownload(download)).length).toBeGreaterThan(0);
  });

  test('QR-koden afkodes til præcis det kort, formularen viser', { tag: '@smoke' }, async ({ page }) => {
    await page.goto(PATH.da);
    await settled(page);
    const input: VCardInput = {
      ...EMPTY_VCARD,
      firstName: 'Åse',
      lastName: 'Ødegård',
      title: 'Blomsterbinder, ejer',
      street: 'Åboulevarden 3; 2. sal',
    };
    await afterRecheck(page, async () => {
      for (const key of ['firstName', 'lastName', 'title', 'street'] as const) await field(page, key).fill(input[key]);
    });
    expect(decodePng(await downloadPng(page, 1024))).toBe(buildVCard(input));
  });

  test('for lang note: QR-fejl, men .vcf kan stadig hentes', async ({ page }) => {
    await page.goto(PATH.da);
    await settled(page);
    await field(page, 'firstName').fill('Mette');
    await field(page, 'note').fill('æ'.repeat(1500));
    await expectState(page, 'too-long');
    await expect(page.locator('[data-status]')).toHaveText(ui.msg.tooLong);
    await expect(page.getByRole('button', { name: ui.downloadVcf })).toBeEnabled();
  });

  test('autofyld via change-event opdaterer koden', async ({ page }) => {
    await page.goto(PATH.da);
    await settled(page);
    await afterRecheck(page, async () => {
      // Autofyld sætter værdien og udløser kun "change" i nogle browsere.
      await field(page, 'firstName').evaluate((el: HTMLInputElement) => {
        el.value = 'Autofyldt';
        el.dispatchEvent(new Event('change', { bubbles: true }));
      });
    });
    expect(decodePng(await downloadPng(page, 1024))).toContain('FN:Autofyldt');
  });

  test('QR-delen genbruger blokering og "Hent alligevel"', async ({ page }) => {
    await page.goto(PATH.da);
    await settled(page);
    await openDesign(page);
    await page.locator('#qr-fg').fill('#f4f4f4');
    await expectState(page, 'unscannable');
    await expect(page.getByRole('button', { name: da.tools.qr.ui.exportPng })).toBeDisabled();
    await page.getByRole('button', { name: da.tools.qr.ui.downloadAnyway }).click();
    await expect(page.getByRole('button', { name: da.tools.qr.ui.exportPng })).toBeEnabled();
  });
});

test.describe('vCard: modtageren og deling (besked 020)', () => {
  const vui = da.tools.vcard.ui;

  test('vejledningen "Sådan åbner modtageren kortet" ligger ved download-knappen og nævner Windows uden Outlook', async ({ page }) => {
    await page.goto('/da/vcard-visitkort/');
    const help = page.locator('[data-open-help]');
    await help.locator('summary').click();
    await expect(help.locator('li')).toHaveCount(vui.openHelp.items.length);
    await expect(help).toContainText('contacts.google.com');
    await expect(help).toContainText('Windows uden Outlook');
    await expect(page.getByRole('heading', { name: da.tools.vcard.faq[1].q })).toBeVisible();
  });

  test('"Del kortet" vises kun, hvor browseren kan dele filer, og deler en .vcf-fil', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __shared: { name: string; type: string; text: string }[] };
      w.__shared = [];
      Object.assign(navigator, {
        canShare: (d: { files?: File[] }) => !!d.files?.length,
        share: async (d: { files: File[] }) => {
          for (const f of d.files) w.__shared.push({ name: f.name, type: f.type, text: await f.text() });
        },
      });
    });
    await page.goto('/da/vcard-visitkort/');
    const share = page.getByRole('button', { name: vui.share });
    await expect(share).toBeEnabled();
    const read = () => page.evaluate(() => (window as unknown as { __shared: { name: string; type: string; text: string }[] }).__shared);
    // Knappen kan kortvarigt være deaktiveret, mens eksempelkortet tegnes igen (set i Firefox på CI, #25); et klik
    // i det øjeblik går tabt. Klik igen, til delingen er sket. share() læser filen asynkront.
    await expect(async () => {
      if (!(await read()).length) await share.click();
      expect((await read()).length).toBe(1);
    }).toPass({ timeout: 10_000 });
    const shared = await read();
    expect(shared[0].name).toMatch(/[.]vcf$/);
    expect(shared[0].type).toBe('text/vcard');
    expect(shared[0].text).toContain('BEGIN:VCARD');
  });

  test('uden fildeling i browseren er "Del kortet" skjult', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true }));
    await page.goto('/da/vcard-visitkort/');
    await expect(page.locator('[data-share]')).toBeHidden();
  });
});

test.describe('vCard: profil og læsbarhedsadvarsel (besked 032)', () => {
  for (const [lang, dict, profile] of [
    ['da', da, 'https://www.linkedin.com/in/aase-oedegaard'],
    ['en', en, 'https://www.linkedin.com/in/jane-smith'],
  ] as const) {
    test(`${lang}: profilen kommer med i .vcf og den fulde QR-kode, men ikke i den kompakte`, async ({ page }) => {
      test.setTimeout(60_000);
      const vui = dict.tools.vcard.ui;
      await page.goto(PATH[lang]);
      await settled(page);
      await expect(page.getByLabel(vui.fields.profile)).toHaveAttribute('type', 'url');
      const input: VCardInput = { ...EMPTY_VCARD, firstName: 'Åse', lastName: 'Ødegård', email: 'aase@eksempel.dk', profile };
      await afterRecheck(page, async () => {
        for (const key of ['firstName', 'lastName', 'email', 'profile'] as const) await field(page, key).fill(input[key]);
      });
      const full = buildVCard(input)!;
      expect(full).toContain(`URL;TYPE=linkedin:${profile}\r\n`);
      const scanned = decodePng(await downloadPng(page, 1024)) ?? '';
      expect(scanned).toBe(full);
      // Som en ZXing-baseret scanner: linjer, der begynder med URL (besked 033). Ingen Apple-grupper.
      expect(scanned.split('\r\n').filter((l) => /^URL(;[^:]*)?:/.test(l))).toEqual([`URL;TYPE=linkedin:${profile}`]);
      expect(scanned).not.toMatch(/^item|X-ABLabel/m);
      const vcf = new TextDecoder().decode(await downloadVia(page, page.getByRole('button', { name: vui.downloadVcf })));
      expect(vcf).toContain(`URL;TYPE=linkedin:${profile}\r\n`);
      expect(vcf).not.toMatch(/^item|X-ABLabel/m);
      await afterRecheck(page, () => page.getByLabel(vui.compactQr).check());
      const compact = decodePng(await downloadPng(page, 1024));
      expect(compact).toBe(buildVCard(input, { compact: true }));
      expect(compact).not.toContain('linkedin');
    });
  }

  test('advarslen uden logo nævner de mange oplysninger og "Kompakt QR-kode"; med logo nævner den logoet', async ({ page }) => {
    const msg = { ...da.tools.qr.ui.msg, ...ui.msg };
    await page.goto(PATH.da);
    await expectVerified(page, msg.verified);
    // Lys kode på mørk baggrund er altid højst gul ("fragile").
    await openDesign(page);
    await page.locator('#qr-fg').fill('#ffffff');
    await page.locator('#qr-bg').fill('#000000');
    await expectState(page, 'fragile');
    await expect(page.locator('[data-status]')).toHaveText(msg.fragileNoLogo);
    expect(msg.fragileNoLogo).toContain(ui.compactQr.split(' (')[0]);
    expect(msg.fragileNoLogo).not.toContain('logo');
    await page.locator('#qr-logo').setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: makeLogoPng() });
    await expectState(page, /^(fragile|unscannable)$/);
    await expect(page.locator('[data-status]')).toContainText('logo');
  });
});
