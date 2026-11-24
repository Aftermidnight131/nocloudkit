import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import da from '../src/i18n/da.json' with { type: 'json' };
import en from '../src/i18n/en.json' with { type: 'json' };
import { EMPTY_SIGNATURE, buildSignatureHtml, buildSignatureText, type SignatureInput } from '../src/lib/signature';
import { downloadVia, makeLogoPng, simulateRestoredFields } from './helpers';

const PATH = '/da/e-mailsignatur/';
const text = da.tools.signature;
const ui = text.ui;
const example = text.example as SignatureInput;
const KEYS = Object.keys(EMPTY_SIGNATURE) as (keyof SignatureInput)[];
const field = (page: Page, key: keyof SignatureInput) => page.locator(`#sig-${key}`);
const preview = (page: Page) => page.locator('[data-preview]');
const status = (page: Page) => page.locator('[data-status]');
const warning = (page: Page, key: string) => page.locator(`[data-warning="${key}"]`);

async function openDesign(page: Page) {
  const settings = page.locator('[data-settings]');
  if (!(await settings.evaluate((el: HTMLDetailsElement) => el.open))) await settings.locator('summary').click();
}

/** HTML'en, som den står i kodefeltet (samme streng, som kopieres og hentes). */
const htmlCode = (page: Page) => page.locator('[data-html]').textContent();

test.describe('E-mailsignatur', () => {
  test('eksemplet giver en færdig signatur uden brugerinput', { tag: '@smoke' }, async ({ page }) => {
    await page.goto(PATH);
    await expect(status(page)).toHaveAttribute('data-state', 'ready');
    await expect(preview(page)).toContainText(`${example.firstName} ${example.lastName}`);
    await expect(preview(page).locator('a[href="tel:+4533123456"]')).toHaveText(example.phone);
    await expect(preview(page).locator(`a[href="mailto:${example.email}"]`)).toHaveText(example.email);
    await expect(preview(page).getByRole('link', { name: 'LinkedIn' })).toHaveAttribute('href', example.linkedin);
    for (const name of [ui.copySignature, ui.copyHtml, ui.downloadHtml]) await expect(page.getByRole('button', { name })).toBeEnabled();
  });

  test('outputtet har kun tabeller og inline-styles – ingen <style>, klasser, SVG eller data:', { tag: '@smoke' }, async ({ page }) => {
    await page.goto(PATH);
    await page.route('https://logo.eksempel.dk/logo.png', (route) => route.fulfill({ contentType: 'image/png', body: makeLogoPng(80) }));
    // Første ændring rydder eksemplet, så navnet udfyldes først.
    await field(page, 'firstName').fill('Anna');
    await field(page, 'phone').fill('+45 11 22 33 44');
    await field(page, 'linkedin').fill('https://www.linkedin.com/in/anna');
    await field(page, 'logoUrl').fill('https://logo.eksempel.dk/logo.png');
    await openDesign(page);
    for (const template of ['classic', 'compact', 'modern'] as const) {
      await page.locator(`input[name="template"][value="${template}"]`).check({ force: true });
      const html = (await htmlCode(page))!;
      expect(html.startsWith('<table')).toBe(true);
      expect(html).not.toMatch(/<style|<div|<p[\s>]|<svg|class=|<script|data:/i);
      const tags = new Set([...html.matchAll(/<([a-z0-9]+)[\s>]/gi)].map((m) => m[1].toLowerCase()));
      for (const tag of tags) expect(['table', 'tbody', 'tr', 'td', 'a', 'span', 'strong', 'br', 'img']).toContain(tag);
      // Forhåndsvisningen er præcis den kode, der kopieres.
      expect(await preview(page).evaluate((el) => el.querySelectorAll('style, script, svg').length)).toBe(0);
    }
  });

  test('brugerinput escapes: <script>, " og & bliver tekst', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(PATH);
    const evil = '<script>window.__xss=1</script> "Tom & Co" <img src=x onerror="window.__xss=2">';
    await field(page, 'firstName').fill(evil);
    await field(page, 'company').fill(evil);
    await field(page, 'website').fill('javascript:window.__xss=3');
    await expect(preview(page)).toContainText('<script>window.__xss=1</script> "Tom & Co"');
    expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
    expect(await preview(page).locator('script, img').count()).toBe(0);
    const html = (await htmlCode(page))!;
    expect(html).toContain('&lt;script&gt;window.__xss=1&lt;/script&gt; &quot;Tom &amp; Co&quot;');
    expect(html).not.toContain('javascript:');
    await expect(warning(page, 'link-website')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('"Kopiér signatur" lægger både text/html og text/plain i udklipsholderen', async ({ page, context, browserName }) => {
    test.skip(browserName !== 'chromium', 'Udklipsholder-tilladelser kan kun gives i Chromium under test');
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto(PATH);
    await page.getByRole('button', { name: ui.copySignature }).click();
    await expect(page.locator('[data-copied]')).toHaveText(ui.msg.copied);
    const clip = await page.evaluate(async () => {
      const [item] = await navigator.clipboard.read();
      return {
        types: [...item.types].sort(),
        html: await (await item.getType('text/html')).text(),
        plain: await (await item.getType('text/plain')).text(),
      };
    });
    expect(clip.types).toEqual(['text/html', 'text/plain']);
    const design = { template: 'classic', accent: '#0b6b4e', fontSize: 'normal', greeting: 'none', labelStyle: 'full' } as const;
    // Chromium kan pakke HTML'en ind i <meta charset>; selve signaturen skal stå uændret.
    expect(clip.html).toContain(buildSignatureHtml(example, design, ui.labels)!);
    // Windows' udklipsholder gemmer linjeskift som \r\n.
    expect(clip.plain.replace(/\r\n/g, '\n')).toBe(buildSignatureText(example, ui.labels, design));
  });

  test('"Kopiér som tekst (til mobil-apps)" lægger en ren tekstsignatur i udklipsholderen (besked 023)', async ({ page, context, browserName }) => {
    test.skip(browserName !== 'chromium', 'Udklipsholder-tilladelser kan kun gives i Chromium under test');
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto(PATH);
    await page.getByRole('button', { name: ui.copyText }).click();
    await expect(page.locator('[data-copied]')).toHaveText(ui.msg.textCopied);
    // Windows' udklipsholder gemmer linjeskift som \r\n.
    const plain = (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n');
    const design = { template: 'classic', accent: '#0b6b4e', fontSize: 'normal', greeting: 'none', labelStyle: 'full' } as const;
    expect(plain).toBe(buildSignatureText(example, ui.labels, design));
    expect(plain).not.toContain('<');
    expect(plain).toContain(example.email);
  });

  test('uden logo-adresse vises, hvordan logoet tilføjes i Gmail og Outlook (besked 023)', async ({ page }) => {
    await page.goto(PATH);
    await expect(page.locator('[data-logo-alt]')).toBeVisible();
    await expect(page.locator('[data-logo-alt] li')).toHaveCount(2);
    await field(page, 'logoUrl').fill('https://eksempel.dk/logo.png');
    await expect(page.locator('[data-logo-alt]')).toBeHidden();
    await field(page, 'logoUrl').fill('');
    await expect(page.locator('[data-logo-alt]')).toBeVisible();
  });

  test('"Kopiér HTML-kode" lægger koden i udklipsholderen', async ({ page, context, browserName }) => {
    test.skip(browserName !== 'chromium', 'Udklipsholder-tilladelser kan kun gives i Chromium under test');
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto(PATH);
    await page.getByRole('button', { name: ui.copyHtml }).click();
    await expect(page.locator('[data-copied]')).toHaveText(ui.msg.htmlCopied);
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(await htmlCode(page));
  });

  test('kopiering uden udklipsholder-tilladelse giver altid en synlig besked', async ({ page, browserName }) => {
    test.skip(browserName === 'chromium', 'Chromium testes med tilladelse ovenfor');
    await page.goto(PATH);
    for (const name of [ui.copySignature, ui.copyHtml]) {
      await page.getByRole('button', { name }).click();
      await expect(page.locator('[data-copied]')).toBeVisible();
      await expect(page.locator('[data-copied]')).toHaveText(new RegExp(`^(${[ui.msg.copied, ui.msg.htmlCopied, ui.msg.copyError, ui.msg.htmlCopyError].map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})$`));
    }
  });

  test('"Hent som .html-fil" giver en hel HTML-fil uden <style>', async ({ page }) => {
    await page.goto(PATH);
    const file = (await downloadVia(page, page.getByRole('button', { name: ui.downloadHtml }))).toString('utf8');
    expect(file).toMatch(/^<!doctype html>\n<html lang="da">/);
    expect(file).toContain('<meta charset="utf-8">');
    expect(file).toContain((await htmlCode(page))!);
    expect(file).not.toContain('<style');
  });

  test('første ændring rydder eksemplet; "Ryd alle felter" tømmer alt og slår knapperne fra', async ({ page }) => {
    await page.goto(PATH);
    await field(page, 'firstName').fill('Anna');
    for (const key of KEYS.filter((k) => k !== 'firstName')) await expect(field(page, key), key).toHaveValue('');
    await expect(page.getByText(ui.exampleCleared)).toBeVisible();
    await expect(preview(page)).toHaveText('Anna');
    await field(page, 'email').fill('anna@eksempel.dk');
    await page.getByRole('button', { name: ui.clearAll }).click();
    for (const key of KEYS) await expect(field(page, key), key).toHaveValue('');
    await expect(status(page)).toHaveAttribute('data-state', 'empty');
    for (const name of [ui.copySignature, ui.copyHtml, ui.downloadHtml]) await expect(page.getByRole('button', { name })).toBeDisabled();
    await expect(field(page, 'firstName')).toBeFocused();
  });

  test('skabelonskift bevarer de indtastede oplysninger', async ({ page }) => {
    await page.goto(PATH);
    await field(page, 'firstName').fill('Anna');
    await field(page, 'phone').fill('+45 11 22 33 44');
    await openDesign(page);
    for (const template of ['compact', 'modern', 'classic'] as const) {
      await page.locator(`input[name="template"][value="${template}"]`).check({ force: true });
      await expect(field(page, 'firstName')).toHaveValue('Anna');
      await expect(field(page, 'phone')).toHaveValue('+45 11 22 33 44');
      await expect(preview(page)).toContainText('Anna');
      await expect(preview(page).locator('a[href="tel:+4511223344"]')).toBeVisible();
    }
  });

  test('logo-URL: advarsel ved http, data:, ugyldig adresse, SVG og billede, der ikke kan hentes', async ({ page }) => {
    await page.route('https://logo.eksempel.dk/**', (route) =>
      route.request().url().endsWith('/ok.png') ? route.fulfill({ contentType: 'image/png', body: makeLogoPng(80) }) : route.fulfill({ status: 404 }),
    );
    await page.goto(PATH);
    // Første ændring rydder eksemplet, så navnet udfyldes først.
    await field(page, 'firstName').fill('Anna');
    const logo = field(page, 'logoUrl');
    await logo.fill('http://logo.eksempel.dk/ok.png');
    await expect(warning(page, 'logo-insecure')).toHaveText(ui.warnings.logoInsecure);
    await logo.fill('data:image/png;base64,AAAA');
    await expect(warning(page, 'logo-data')).toBeVisible();
    await logo.fill('logo.png');
    await expect(warning(page, 'logo-invalid')).toBeVisible();
    await logo.fill('https://logo.eksempel.dk/mangler.png');
    await expect(warning(page, 'logo-load')).toHaveText(ui.warnings.logoLoad);
    await logo.fill('https://logo.eksempel.dk/logo.svg');
    await expect(warning(page, 'logo-svg')).toBeVisible();
    await logo.fill('https://logo.eksempel.dk/ok.png');
    await expect(page.locator('[data-warning^="logo"]')).toHaveCount(0);
    await expect(preview(page).locator('img')).toHaveAttribute('src', 'https://logo.eksempel.dk/ok.png');
    await expect(page.getByText(ui.logoHelp)).toBeVisible();
  });

  test('accentfarve med hex-felt og skriftstørrelse slår igennem; lys farve giver advarsel', async ({ page }) => {
    await page.goto(PATH);
    await openDesign(page);
    await page.locator('#sig-accent-hex').fill('#aa0000');
    await expect(page.locator('#sig-accent')).toHaveValue('#aa0000');
    await page.locator('#sig-font-size').selectOption('large');
    const html = (await htmlCode(page))!;
    expect(html).toContain('border-left:2px solid #aa0000');
    expect(html).toContain('font-size:16px');
    await page.locator('#sig-accent-hex').fill('#ffee88');
    await expect(warning(page, 'contrast')).toBeVisible();
  });

  test('"Husk mit design" gemmer skabelon, farve, størrelse, hilsen-valg og etiketter – aldrig personlige oplysninger', async ({ page }) => {
    await page.goto(PATH);
    await openDesign(page);
    await page.locator('input[name="template"][value="modern"]').check({ force: true });
    await page.locator('#sig-accent-hex').fill('#123456');
    await page.locator('#sig-font-size').selectOption('small');
    await page.locator('input[name="labelStyle"][value="short"]').check({ force: true });
    await field(page, 'firstName').fill('Hemmelig');
    await page.locator('#sig-greeting').selectOption('custom');
    await field(page, 'greetingText').fill('Hilsen fra os');
    await page.getByLabel(ui.design.remember).check();
    const saved = (await page.evaluate(() => localStorage.getItem('nocloudkit:signature-design')))!;
    expect(JSON.parse(saved)).toEqual({ template: 'modern', accent: '#123456', fontSize: 'small', greeting: 'custom', labelStyle: 'short' });
    // Egen hilsen og personlige oplysninger står ingen steder i lageret.
    expect(saved).not.toContain('Hilsen fra os');
    expect(saved).not.toContain('Hemmelig');
    await page.reload();
    await openDesign(page);
    await expect(page.locator('input[name="template"][value="modern"]')).toBeChecked();
    await expect(page.locator('#sig-accent')).toHaveValue('#123456');
    await expect(page.locator('#sig-accent-hex')).toHaveValue('#123456');
    await expect(page.locator('#sig-font-size')).toHaveValue('small');
    await expect(page.locator('input[name="labelStyle"][value="short"]')).toBeChecked();
    await expect(page.locator('#sig-greeting')).toHaveValue('custom');
    await expect(field(page, 'greetingText')).toHaveValue('');
    // Personlige oplysninger gemmes ikke: eksemplet står der igen.
    await expect(field(page, 'firstName')).toHaveValue(example.firstName);
    await page.getByLabel(ui.design.remember).uncheck();
    expect(await page.evaluate(() => localStorage.getItem('nocloudkit:signature-design'))).toBeNull();
    await page.reload();
    await openDesign(page);
    await expect(page.locator('input[name="template"][value="classic"]')).toBeChecked();
    await expect(page.locator('#sig-accent-hex')).toHaveValue('#0b6b4e');
    await expect(page.locator('#sig-font-size')).toHaveValue('normal');
    await expect(page.getByLabel(ui.design.remember)).not.toBeChecked();
  });

  test('felter, browseren genskaber, overskrives af eksemplet og standarddesignet', async ({ page }) => {
    await simulateRestoredFields(page, {
      '#sig-firstName': 'Genskabt',
      '#sig-email': 'genskabt@eksempel.dk',
      'input[name="template"][value="compact"]': true,
      '#sig-accent': '#123456',
      '#sig-accent-hex': '#123456',
      '#sig-font-size': 'large',
      '#sig-remember': true,
    });
    await page.goto(PATH);
    await openDesign(page);
    await expect(field(page, 'firstName')).toHaveValue(example.firstName);
    await expect(field(page, 'email')).toHaveValue(example.email);
    await expect(page.locator('input[name="template"][value="classic"]')).toBeChecked();
    await expect(page.locator('#sig-accent')).toHaveValue('#0b6b4e');
    await expect(page.locator('#sig-accent-hex')).toHaveValue('#0b6b4e');
    await expect(page.locator('#sig-font-size')).toHaveValue('normal');
    await expect(page.getByLabel(ui.design.remember)).not.toBeChecked();
    await expect(preview(page)).not.toContainText('Genskabt');
  });

  test('vejledning til Gmail, Outlook og Apple Mail som foldbare afsnit', async ({ page }) => {
    await page.goto(PATH);
    const guides = page.locator('details.guide');
    await expect(guides).toHaveCount(ui.guides.length);
    for (const [i, g] of ui.guides.entries()) {
      const guide = guides.nth(i);
      await expect(guide.locator('summary')).toHaveText(g.title);
      await expect(guide.locator('li').first()).toBeHidden();
      await guide.locator('summary').click();
      await expect(guide.locator('li')).toHaveCount(g.steps.length);
      await expect(guide.locator('li').first()).toBeVisible();
    }
  });

  for (const lang of ['da', 'en'] as const) {
    test(`${lang}: "Lav matchende vCard" fylder vCard-siden i samme fane og sletter overførslen`, async ({ page }) => {
      const dict = lang === 'da' ? da : en;
      const sigPath = lang === 'da' ? PATH : '/en/email-signature-generator/';
      const vcardPath = lang === 'da' ? '/da/vcard-visitkort/' : '/en/vcard-business-card/';
      await page.goto(sigPath);
      await field(page, 'firstName').fill('Søren "Ø" <Å>');
      await field(page, 'lastName').fill('Æble & Co');
      await field(page, 'company').fill('Ørsted & "Søn" <ApS>');
      await field(page, 'email').fill('soren@eksempel.dk');
      await field(page, 'address').fill('Ågade 1, 8000 Aarhus C');
      await field(page, 'logoUrl').fill('https://eksempel.dk/logo.png');
      await field(page, 'linkedin').fill('https://www.linkedin.com/in/soren');
      await page.getByRole('button', { name: dict.tools.signature.ui.toVcard }).click();
      await page.waitForURL(`**${vcardPath}`);
      // Intet i adressen.
      expect(new URL(page.url()).search).toBe('');
      expect(new URL(page.url()).hash).toBe('');
      const v = (key: string) => page.locator(`#vc-${key}`);
      await expect(v('firstName')).toHaveValue('Søren "Ø" <Å>');
      await expect(v('lastName')).toHaveValue('Æble & Co');
      await expect(v('org')).toHaveValue('Ørsted & "Søn" <ApS>');
      await expect(v('email')).toHaveValue('soren@eksempel.dk');
      await expect(v('street')).toHaveValue('Ågade 1');
      await expect(v('postalCode')).toHaveValue('8000');
      await expect(v('city')).toHaveValue('Aarhus C');
      // Tomme felter forbliver tomme; eksemplet vises ikke.
      for (const key of ['title', 'phone', 'mobile', 'url', 'country', 'note']) await expect(v(key), key).toHaveValue('');
      await expect(page.getByText(dict.tools.vcard.ui.handoffDone)).toBeVisible();
      await expect(page.locator('[data-status]')).toHaveAttribute('data-settled', 'true', { timeout: 15_000 });
      await expect(page.locator('[data-status]')).toHaveAttribute('data-state', 'verified');
      // Læst én gang og slettet med det samme.
      expect(await page.evaluate(() => sessionStorage.getItem('nocloudkit:handoff-vcard'))).toBeNull();
      expect(await page.evaluate(() => window.name)).toBe('');
      await page.reload();
      await expect(v('firstName')).toHaveValue(dict.tools.vcard.example.firstName);
      await expect(page.getByText(dict.tools.vcard.ui.handoffDone)).toBeHidden();
    });
  }

  test('blokeret sessionStorage: vCard-siden åbner tom med en besked', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(() => {
      Object.defineProperty(window, 'sessionStorage', {
        get() {
          throw new DOMException('Blokeret', 'SecurityError');
        },
      });
    });
    await page.goto(PATH);
    await page.getByRole('button', { name: ui.toVcard }).click();
    await page.waitForURL('**/da/vcard-visitkort/');
    await expect(page.getByText(da.tools.vcard.ui.handoffFailed)).toBeVisible();
    for (const key of ['firstName', 'lastName', 'org', 'email', 'street']) await expect(page.locator(`#vc-${key}`), key).toHaveValue('');
    expect(errors).toEqual([]);
  });

  test('mørk forhåndsvisning ændrer kun baggrunden, ikke signaturen; mørk accentfarve giver advarsel', async ({ page }) => {
    await page.goto(PATH);
    const toggle = page.getByRole('button', { name: ui.darkPreview });
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByText(ui.darkNote)).toBeVisible();
    const before = await htmlCode(page);
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect(preview(page)).toHaveCSS('background-color', 'rgb(32, 33, 36)');
    expect(await htmlCode(page)).toBe(before);
    await openDesign(page);
    await page.locator('#sig-accent-hex').fill('#123456');
    await expect(warning(page, 'dark-contrast')).toHaveText(ui.warnings.darkContrast);
    await page.locator('#sig-accent-hex').fill('#5fd3a5');
    await expect(warning(page, 'dark-contrast')).toHaveCount(0);
    // Slås visningen fra, forsvinder advarslen om mørk baggrund.
    await page.locator('#sig-accent-hex').fill('#123456');
    await toggle.click();
    await expect(preview(page)).toHaveCSS('background-color', 'rgb(255, 255, 255)');
    await expect(warning(page, 'dark-contrast')).toHaveCount(0);
    // Valget gemmes ikke.
    await page.reload();
    await expect(page.getByRole('button', { name: ui.darkPreview })).toHaveAttribute('aria-pressed', 'false');
  });

  test('engelsk side virker med engelske etiketter', async ({ page }) => {
    await page.goto('/en/email-signature-generator/');
    await expect(page.locator('[data-status]')).toHaveAttribute('data-state', 'ready');
    await expect(preview(page)).toContainText(en.tools.signature.ui.labels.full.phone);
    await expect(page.getByRole('button', { name: 'Copy signature' })).toBeEnabled();
  });
});

test.describe('E-mailsignatur: hilsen, etiketter og telefonformat (besked 021)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(PATH);
    await expect(status(page)).toHaveAttribute('data-state', 'ready');
  });

  test('hilsen vælges over navnet; egen tekst vises kun ved "Egen tekst" og escapes', async ({ page }) => {
    await expect(field(page, 'greetingText')).toBeHidden();
    await page.locator('#sig-greeting').selectOption('g1');
    const html = (await htmlCode(page))!;
    expect(html.indexOf(ui.labels.greetings.g1)).toBeGreaterThan(-1);
    expect(html.indexOf(ui.labels.greetings.g1)).toBeLessThan(html.indexOf(example.firstName));
    await page.locator('#sig-greeting').selectOption('custom');
    await expect(field(page, 'greetingText')).toBeVisible();
    await field(page, 'greetingText').fill('<script>x</script> "Hej" & tak');
    await expect(preview(page)).toContainText('<script>x</script> "Hej" & tak');
    expect(await page.locator('[data-preview] script').count()).toBe(0);
    expect(await htmlCode(page)).toContain('&lt;script&gt;x&lt;/script&gt; &quot;Hej&quot; &amp; tak');
  });

  test('etiketter: fulde, korte og ingen – adressen får også en etiket', async ({ page }) => {
    await expect(preview(page)).toContainText(`${ui.labels.full.address} ${example.address}`);
    await openDesign(page);
    await page.locator('input[name="labelStyle"][value="short"]').check({ force: true });
    await expect(preview(page)).toContainText(`${ui.labels.short.address} ${example.address}`);
    await page.locator('input[name="labelStyle"][value="none"]').check({ force: true });
    await expect(preview(page)).not.toContainText(ui.labels.full.phone);
    await expect(preview(page)).not.toContainText(ui.labels.short.address);
  });

  test('telefonnummeret vises i par, mens linket er det rene nummer', async ({ page }) => {
    await field(page, 'phone').fill('22221966');
    const link = page.locator('[data-preview] a[href^="tel:"]').first();
    await expect(link).toHaveText('22 22 19 66');
    await expect(link).toHaveAttribute('href', 'tel:+4522221966');
  });
});
