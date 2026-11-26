// DevKit D1: JSON, Base64 og JWT. Indholdet sendes aldrig, intet gemmes, "Ryd alt" og store inddata uden frys.
import { createHash, generateKeyPairSync, createHmac, sign as nodeSign } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { type Page } from '@playwright/test';
import da from '../src/i18n/da.json' with { type: 'json' };
import { expect, isAnalyticsRequest, test } from './fixtures';
import { downloadVia } from './helpers';

const fill = (t: string, vars: Record<string, string | number>) => t.replace(/\{(\w+)\}/g, (_, k) => String(vars[k]));
const J = da.tools.json.ui;
const B = da.tools.base64.ui;
const W = da.tools.jwt.ui;
const DK = da.devkit;
const H = da.tools.hash.ui;
const U = da.tools.uuid.ui;
const T = da.tools['unix-time'].ui;

const b64u = (s: string | Buffer) => Buffer.from(s).toString('base64url');
function hsToken(payload: object, secret: string, header: object = { alg: 'HS256', typ: 'JWT' }) {
  const input = `${b64u(JSON.stringify(header))}.${b64u(JSON.stringify(payload))}`;
  return `${input}.${createHmac('sha256', secret).update(input).digest('base64url')}`;
}

/** Erstatter udklipsholderen med en falsk, så "Ryd alt" kan testes i alle browsere. */
async function fakeClipboard(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __clip: string };
    w.__clip = 'før';
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: async (t: string) => void (w.__clip = t), readText: async () => w.__clip },
    });
  });
}
const clip = (page: Page) => page.evaluate(() => (window as unknown as { __clip: string }).__clip);

/** Registrerer alle forespørgsler fra nu af. */
/**
 * Registrerer alle forespørgsler fra nu af – undtagen GET af sitets egne byggede filer (/_astro/…): Workerens script
 * hentes igen, når en ældre beregning stoppes og Workeren startes forfra. Den slags indeholder intet af det indtastede
 * (det tjekkes også, at ingen forespørgsel nævner det).
 */
function recordRequests(page: Page) {
  const urls: string[] = [];
  page.on('request', (r) => {
    const own = r.method() === 'GET' && new URL(r.url()).pathname.startsWith('/_astro/') && !r.url().includes('?') && !r.postData();
    // Besøgsstatistikken (kun med token) sender ikke det indtastede; det tjekkes i e2e/analytics.spec.ts.
    if (!own && !isAnalyticsRequest(r.url())) urls.push(`${r.method()} ${r.url()} ${r.postData() ?? ''}`);
  });
  return urls;
}

/** Måler det længste hul mellem to billeder, mens `work` kører (en frossen side tegner ingen). */
async function longestGap(page: Page, work: () => Promise<void>) {
  await page.evaluate(() => {
    const w = window as unknown as { __frames: number[]; __on: boolean };
    w.__frames = [performance.now()];
    w.__on = true;
    const tick = () => {
      w.__frames.push(performance.now());
      if (w.__on) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await work();
  return page.evaluate(() => {
    const w = window as unknown as { __frames: number[]; __on: boolean };
    w.__on = false;
    const f = w.__frames;
    let gap = 0;
    for (let i = 1; i < f.length; i++) gap = Math.max(gap, f[i]! - f[i - 1]!);
    return { gap, elapsed: f[f.length - 1]! - f[0]! };
  });
}

test.describe('DevKit: JSON', () => {
  const PATH = '/da/json-formatter/';
  const input = (page: Page) => page.locator('#json-input');
  const output = (page: Page) => page.locator('#json-output');

  test('eksemplet formateres ved første visning; stort tal advares og bevares; mærket lover, at intet forlader browseren', { tag: '@smoke' }, async ({ page }) => {
    await page.goto(PATH);
    await expect(page.locator('[data-local-badge]')).toHaveText(DK.badge);
    await expect(page.locator('[data-valid]')).toHaveText(fill(J.valid, { lines: 21, depth: 4 }));
    await expect(output(page)).toHaveValue(/"id": 12345678901234567890,/);
    await expect(page.locator('[data-big]')).toContainText('12345678901234567890');
    // Kilden til lækagen står på siden.
    await expect(page.getByRole('link', { name: da.tools.json.sources[0]!.label })).toHaveAttribute('href', /bleepingcomputer\.com/);
  });

  test('eksemplet ryddes ved første tastetryk', async ({ page }) => {
    await page.goto(PATH);
    await input(page).click();
    await page.keyboard.type('[1]');
    await expect(input(page)).toHaveValue('[1]');
    await expect(output(page)).toHaveValue('[\n  1\n]');
  });

  test('fejl med linje, kolonne, uddrag og forklaring – ens i alle browsere – og "Ret automatisk"', async ({ page }) => {
    await page.goto(PATH);
    await input(page).fill("{\n  'navn': 'Ib', // kommentar\n  \"liste\": [1, 2,],\n}");
    const error = page.locator('[data-error]');
    await expect(error).toBeVisible();
    await expect(page.locator('[data-error-pos]')).toHaveText(fill(J.position, { line: 2, column: 3 }));
    await expect(page.locator('[data-error-text]')).toHaveText(J.errors.singleQuote);
    await expect(page.locator('[data-error-snippet]')).toHaveText("  'navn': 'Ib', // kommentar\n  ^");
    await page.getByRole('button', { name: J.repair }).click();
    await expect(page.locator('[data-valid]')).toBeVisible();
    await expect(page.locator('[data-repaired]')).toHaveText(
      fill(J.repaired, { list: [fill(J.repairCommas, { n: 2 }), fill(J.repairQuotes, { n: 2 }), fill(J.repairComments, { n: 1 })].join(', ') }),
    );
    await expect(output(page)).toHaveValue('{\n  "navn": "Ib",\n  "liste": [\n    1,\n    2\n  ]\n}');
    // En fejl, der ikke kan rettes automatisk: ingen knap.
    await input(page).fill('{"a" 1}');
    await expect(page.locator('[data-error-pos]')).toHaveText(fill(J.position, { line: 1, column: 6 }));
    await expect(page.locator('[data-error-text]')).toHaveText(J.errors.expectedColon);
    await expect(page.getByRole('button', { name: J.repair })).toBeHidden();
  });

  test('minificér, 4 mellemrum, tab og sortering af nøgler; indstillingerne huskes, indholdet ikke', async ({ page }) => {
    await page.goto(PATH);
    await input(page).fill('{"b": {"y": 1, "x": "æ"}, "a": [true, null]}');
    await page.getByLabel(J.sortKeys).check();
    await expect(output(page)).toHaveValue('{\n  "a": [\n    true,\n    null\n  ],\n  "b": {\n    "x": "æ",\n    "y": 1\n  }\n}');
    await page.locator('#json-indent').selectOption('tab');
    await expect(output(page)).toHaveValue(/^\{\n\t"a"/);
    await page.getByRole('radio', { name: J.minify }).check({ force: true });
    await expect(output(page)).toHaveValue('{"a":[true,null],"b":{"x":"æ","y":1}}');
    await expect(page.locator('#json-indent')).toBeHidden();
    await page.reload();
    await expect(page.getByRole('radio', { name: J.minify })).toBeChecked();
    await expect(page.getByLabel(J.sortKeys)).toBeChecked();
    await expect(input(page)).not.toHaveValue(/"æ"/);
    const stored = await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }) + document.cookie);
    expect(stored).not.toContain('æ');
  });

  test('trævisning med fold ud og ind', async ({ page }) => {
    await page.goto(PATH);
    await input(page).fill('{"ordre": {"linjer": [{"vare": "Kaffe"}, {"vare": "Te"}]}, "ok": true}');
    await page.getByRole('radio', { name: J.viewTree }).check({ force: true });
    const tree = page.locator('[data-tree]');
    await expect(tree).toContainText('ordre:');
    await expect(tree).toContainText('ok: true');
    await expect(tree.getByText('"Kaffe"')).toBeHidden();
    await page.getByRole('button', { name: J.expandAll }).click();
    await expect(tree.getByText('"Kaffe"')).toBeVisible();
    await page.getByRole('button', { name: J.collapseAll }).click();
    await expect(tree.getByText('"Kaffe"')).toBeHidden();
  });

  test('gætter: JSON i en tekststreng, Base64-kodet JSON og JWT – og gættet kan fravælges', async ({ page }) => {
    await page.goto(PATH);
    await input(page).fill(JSON.stringify(JSON.stringify({ a: 1 })));
    await expect(page.locator('[data-detected-text]')).toHaveText(J.detectedStringified);
    await expect(output(page)).toHaveValue('{\n  "a": 1\n}');
    await page.getByRole('button', { name: J.undoGuess }).click();
    await expect(output(page)).toHaveValue('"{\\"a\\":1}"');
    await expect(page.locator('[data-detected]')).toBeHidden();

    await input(page).fill(Buffer.from('{"b":2}').toString('base64'));
    await expect(page.locator('[data-detected-text]')).toHaveText(J.detectedBase64);
    await expect(output(page)).toHaveValue('{\n  "b": 2\n}');

    const jwt = hsToken({ sub: '1' }, 'x');
    await input(page).fill(jwt);
    await expect(page.locator('[data-detected-text]')).toHaveText(J.detectedJwt);
    await expect(page.getByRole('link', { name: J.openJwt }).first()).toHaveAttribute('href', '/da/jwt-decoder/');

    await input(page).fill(JSON.stringify({ data: { access_token: jwt } }));
    await expect(page.locator('[data-jwt-field]')).toContainText(fill(J.jwtField, { field: 'data.access_token' }));
  });

  test('50 MB fil formateres i Web Worker uden at siden fryser; resultatet vises forkortet og kan hentes', async ({ page }, testInfo) => {
    test.setTimeout(180_000);
    await page.goto(PATH);
    const rows = [];
    for (let i = 0; i < 650_000; i++) rows.push({ id: i, navn: `Person ${i} æøå`, tags: ['a', 'b'], ok: i % 2 === 0, v: i * 1.5 });
    const buffer = Buffer.from(JSON.stringify(rows));
    expect(buffer.length).toBeGreaterThan(50 * 1024 * 1024);
    const { gap, elapsed } = await longestGap(page, async () => {
      // Playwright tager kun buffere op til 50 MB; større filer skrives til disk først.
      const path = testInfo.outputPath('stor.json');
      writeFileSync(path, buffer);
      await page.locator('[data-ed-file]').first().setInputFiles(path);
      // "Gyldig JSON" står allerede fra eksemplet; vent på det forkortede resultat af den store fil.
      await expect(page.locator('[data-editor]').nth(1).locator('[data-ed-info]')).toContainText('Viser de første', { timeout: 150_000 });
    });
    // Siden tegner videre, mens Workeren arbejder: intet hul må være mere end halvdelen af tiden (og 1 s).
    expect(gap, `længste hul ${Math.round(gap)} ms af ${Math.round(elapsed)} ms`).toBeLessThan(Math.max(1000, elapsed / 2));
    await expect(page.locator('[data-ed-chip-text]').first()).toContainText('stor.json');
    await expect(page.locator('[data-valid]')).toHaveText(fill(J.valid, { lines: (650_000 * 10 + 2).toLocaleString('da'), depth: 3 }));
    const file = await downloadVia(page, page.locator('[data-editor]').nth(1).getByRole('button', { name: DK.editor.download }));
    expect(file.length).toBeGreaterThan(buffer.length);
    expect(file.subarray(0, 30).toString()).toBe('[\n  {\n    "id": 0,\n    "navn":');
  });

  test('lange opgaver viser fremskridt og kan annulleres (besked 025)', async ({ page }, testInfo) => {
    test.setTimeout(120_000);
    await page.goto(PATH);
    await page.getByLabel(J.sortKeys).check();
    // Vis fremskridtet med det samme, så testen ikke afhænger af maskinens hastighed (CI er hurtigere end 1 s).
    await page.locator('[data-progress]').evaluate((el: HTMLElement) => (el.dataset.delay = '0'));
    const rows = [];
    for (let i = 0; i < 650_000; i++) rows.push({ id: i, navn: `Person ${i}`, tags: ['a', 'b'], ok: true });
    const path = testInfo.outputPath('sorter.json');
    writeFileSync(path, JSON.stringify(rows));
    await page.locator('[data-ed-file]').first().setInputFiles(path);
    const progress = page.locator('[data-progress]');
    await expect(progress).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('[data-progress-text]')).toContainText(/\d+ s$|sekunder\.$/);
    await page.getByRole('button', { name: DK.progress.cancel }).click();
    await expect(progress).toBeHidden();
    await expect(page.locator('[data-cancelled]')).toHaveText(DK.progress.cancelled);
    await expect(page.locator('#json-output')).toHaveValue('');
    // Workeren virker igen bagefter.
    await page.locator('[data-ed-chip-remove]').first().click();
    await page.locator('#json-input').fill('{"b":1,"a":2}');
    await expect(page.locator('#json-output')).toHaveValue('{\n  "a": 2,\n  "b": 1\n}');
    await expect(page.locator('[data-cancelled]')).toBeHidden();
  });
});

test.describe('DevKit: Base64', () => {
  const PATH = '/da/base64/';
  const input = (page: Page) => page.locator('#b64-input');
  const output = (page: Page) => page.locator('#b64-output');

  test('UTF-8 rundtur med æøå og emoji; Base64URL og linjeskift', { tag: '@smoke' }, async ({ page }) => {
    await page.goto(PATH);
    const text = 'Hej æøå 🙂 – “citat”';
    await input(page).fill(text);
    await expect(page.locator('[data-guess]')).toHaveText(B.guessedEncode);
    const b64 = Buffer.from(text).toString('base64');
    await expect(output(page)).toHaveValue(b64);
    await page.getByLabel(B.url).check();
    await expect(output(page)).toHaveValue(Buffer.from(text).toString('base64url'));
    await page.getByLabel(B.url).uncheck();
    // Tilbage: Base64 gættes og afkodes.
    await input(page).fill(b64);
    await expect(page.locator('[data-guess]')).toHaveText(B.guessedDecode);
    await expect(output(page)).toHaveValue(text);
    // Lang tekst med linjeskift efter 76 tegn.
    await input(page).fill('x'.repeat(200));
    await page.getByLabel(B.wrap).check();
    await expect(output(page)).toHaveValue(/^[A-Za-z0-9+/]{76}\n/);
  });

  test('ugyldige tegn giver fejl med linje og kolonne; retningen kan vælges', async ({ page }) => {
    await page.goto(PATH);
    await page.getByRole('radio', { name: B.decode }).check({ force: true });
    await input(page).fill('SGVq\nbWVk*ZGln');
    await expect(page.locator('[data-error]')).toHaveText(fill(B.errors.char, { found: '*', line: 2, column: 5 }));
  });

  test('fil → Base64 og data-URI; Base64 af et billede → forhåndsvisning og download som .png', async ({ page }) => {
    await page.goto(PATH);
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
    await page.locator('[data-ed-file]').first().setInputFiles({ name: 'prik.png', mimeType: 'image/png', buffer: png });
    await expect(page.locator('[data-guess]')).toHaveText(B.fileEncode);
    await expect(output(page)).toHaveValue(png.toString('base64'));
    await page.getByLabel(B.asDataUri).check();
    await expect(output(page)).toHaveValue(`data:image/png;base64,${png.toString('base64')}`);
    await page.getByLabel(B.asDataUri).uncheck();
    await page.locator('[data-ed-chip-remove]').first().click();

    await input(page).fill(png.toString('base64'));
    await expect(page.locator('[data-info]')).toContainText('PNG');
    const img = page.locator('[data-image]');
    await expect(img).toBeVisible();
    await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBe(1);
    const dl = page.waitForEvent('download');
    await page.getByRole('button', { name: fill(B.downloadFile, { ext: 'png' }) }).click();
    const d = await dl;
    expect(d.suggestedFilename()).toBe(`${B.decodedName}.png`);
  });

  test('50 MB fil kodes i Web Worker uden at siden fryser', async ({ page }, testInfo) => {
    test.setTimeout(180_000);
    await page.goto(PATH);
    const buffer = Buffer.alloc(50 * 1024 * 1024, 7);
    const { gap, elapsed } = await longestGap(page, async () => {
      const path = testInfo.outputPath('stor.bin');
      writeFileSync(path, buffer);
      await page.locator('[data-ed-file]').first().setInputFiles(path);
      await expect(page.locator('[data-info]')).toContainText('50 MB', { timeout: 150_000 });
    });
    expect(gap, `længste hul ${Math.round(gap)} ms af ${Math.round(elapsed)} ms`).toBeLessThan(Math.max(1000, elapsed / 2));
    await expect(page.locator('[data-editor]').nth(1).locator('[data-ed-info]')).toContainText('Viser de første');
  });
});

test.describe('DevKit: JWT', () => {
  const PATH = '/da/jwt-decoder/';
  const input = (page: Page) => page.locator('#jwt-input');
  const now = () => Math.floor(Date.now() / 1000);

  test('eksemplet er gyldigt og udløber om 60 min.; header, payload og tidspunkter i dansk tid og UTC', { tag: '@smoke' }, async ({ page }) => {
    await page.goto(PATH);
    await expect(page.locator('[data-status]')).toHaveText(fill(W.statusValid, { rel: 'om 60 min.' }));
    await expect(page.locator('[data-header]')).toContainText('"alg": "HS256"');
    await expect(page.locator('[data-claims] tr')).toHaveCount(2);
    await expect(page.locator('[data-claims] tr').first()).toContainText(/CES?T/);
    await expect(page.locator('[data-claims] tr').first()).toContainText('UTC');
    // Eksemplet står som eksempel, med "demo-hemmelighed" udfyldt og grøn verifikation (besked 025).
    await expect(page.locator('[data-example-note]')).toHaveText(W.exampleNote);
    await expect(page.locator('#jwt-key')).toHaveValue('demo-hemmelighed');
    await expect(page.locator('[data-verify-result]')).toHaveText(W.verifyValid);
    await expect(page.locator('[data-verify-result]')).toHaveClass(/notice-ok/);
    // Første ændring rydder token, hemmelighed og resultat.
    await page.locator('#jwt-input').click();
    await page.keyboard.type('x');
    await expect(page.locator('#jwt-input')).toHaveValue('x');
    await expect(page.locator('#jwt-key')).toHaveValue('');
    await expect(page.locator('[data-example-note]')).toBeHidden();
    await expect(page.locator('[data-verify-result]')).toBeHidden();
  });

  test('finder tokenet efter Bearer og i JSON; udløbet og endnu ikke gyldig; advarer om følsomme felter', async ({ page }) => {
    await page.goto(PATH);
    const expired = hsToken({ sub: '1', email: 'ib@firma.dk', exp: now() - 3 * 86400 }, 's');
    await input(page).fill(`Authorization: Bearer ${expired}`);
    await expect(page.locator('[data-found]')).toHaveText(W.found.bearer);
    await expect(page.locator('[data-status]')).toHaveText(fill(W.statusExpired, { rel: 'for 3 dage siden' }));
    await expect(page.locator('[data-sensitive]')).toContainText(`${W.sensitiveKinds.email} ("email")`);
    const future = hsToken({ sub: '1', nbf: now() + 7200, exp: now() + 9000 }, 's');
    await input(page).fill(JSON.stringify({ token_type: 'Bearer', access_token: future }));
    await expect(page.locator('[data-found]')).toHaveText(fill(W.found.json, { field: 'access_token' }));
    await expect(page.locator('[data-status]')).toHaveText(fill(W.statusNotYet, { rel: 'om 2 timer' }));
  });

  test('status opdateres live: fra gyldig til udløbet', async ({ page }) => {
    await page.clock.install();
    await page.goto(PATH);
    const t = Math.floor((await page.evaluate(() => Date.now())) / 1000);
    await input(page).fill(hsToken({ exp: t + 125 }, 's'));
    await expect(page.locator('[data-status]')).toHaveText(fill(W.statusValid, { rel: 'om 2 min.' }));
    await page.clock.runFor(155_000);
    // Uret går også i realtid under testen, så antallet af sekunder er ikke præcist.
    await expect(page.locator('[data-status]')).toHaveText(new RegExp(`^${W.statusExpired.replace('{rel}', String.raw`\d+ sek\. siden`)}$`));
  });

  test('alg: none og manglende signatur er usikre og verificeres aldrig', async ({ page }) => {
    await page.goto(PATH);
    await input(page).fill(`${b64u('{"alg":"none"}')}.${b64u('{"admin":true}')}.`);
    await expect(page.locator('[data-unsecured]')).toHaveText(fill(W.unsecured, { alg: 'none' }));
    await page.locator('[data-verify]').evaluate((d: HTMLDetailsElement) => (d.open = true));
    await page.locator('#jwt-key').fill('hvad som helst');
    await page.getByRole('button', { name: W.verify }).click();
    await expect(page.locator('[data-verify-result]')).toHaveText(W.verifyErrors.unsecured);
  });

  test('HS256 med forkert hemmelighed og RS256 med offentlig PEM-nøgle; en privat nøgle afvises', async ({ page }) => {
    await page.goto(PATH);
    await page.locator('[data-verify]').evaluate((d: HTMLDetailsElement) => (d.open = true));
    await input(page).fill(hsToken({ sub: '1' }, 'rigtig'));
    await expect(page.locator('[data-key-label]')).toHaveText(W.secretLabel);
    await page.locator('#jwt-key').fill('forkert');
    await page.getByRole('button', { name: W.verify }).click();
    await expect(page.locator('[data-verify-result]')).toHaveText(W.verifyInvalid);

    const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
    const signingInput = `${b64u('{"alg":"RS256","typ":"JWT"}')}.${b64u('{"sub":"rsa"}')}`;
    const rs = `${signingInput}.${nodeSign('sha256', Buffer.from(signingInput), privateKey).toString('base64url')}`;
    await input(page).fill(rs);
    await expect(page.locator('[data-key-label]')).toHaveText(W.publicKeyLabel);
    await page.locator('#jwt-key').fill(publicKey.export({ type: 'spki', format: 'pem' }) as string);
    await page.getByRole('button', { name: W.verify }).click();
    await expect(page.locator('[data-verify-result]')).toHaveText(W.verifyValid);
    await page.locator('#jwt-key').fill(privateKey.export({ type: 'pkcs8', format: 'pem' }) as string);
    await page.getByRole('button', { name: W.verify }).click();
    await expect(page.locator('[data-verify-result]')).toHaveText(W.verifyErrors.privateKey);
  });
});

test.describe('DevKit: hash', () => {
  const PATH = '/da/hash-generator/';
  const value = (page: Page, alg: string) => page.locator(`[data-results] li[data-alg="${alg}"] code`);

  test('tekst: alle algoritmer, hex/HEX/Base64, HMAC og sammenligning grøn/rød', { tag: '@smoke' }, async ({ page }) => {
    await page.goto(PATH);
    const text = 'Hej æøå 🙂';
    await page.locator('#hash-input').fill(text);
    for (const alg of ['md5', 'sha1', 'sha256', 'sha384', 'sha512']) await expect(value(page, alg)).toHaveText(createHash(alg).update(text).digest('hex'));
    await expect(page.locator('[data-results] li[data-alg="md5"]')).toBeVisible();
    await page.getByRole('radio', { name: H.hexUpper, exact: true }).check({ force: true });
    await expect(value(page, 'sha256')).toHaveText(createHash('sha256').update(text).digest('hex').toUpperCase());
    await page.getByRole('radio', { name: H.base64 }).check({ force: true });
    await expect(value(page, 'sha256')).toHaveText(createHash('sha256').update(text).digest('base64'));
    // Sammenlign: hex med store bogstaver og filnavn som i sha256sum.
    await page.locator('#hash-expected').fill(`${createHash('sha512').update(text).digest('hex').toUpperCase()}  fil.txt`);
    await expect(page.locator('[data-compare]')).toHaveText(fill(H.match, { alg: 'SHA-512' }));
    await expect(page.locator('[data-results] li[data-alg="sha512"]')).toHaveClass(/match/);
    await page.locator('#hash-expected').fill('0'.repeat(64));
    await expect(page.locator('[data-compare]')).toHaveText(H.noMatch);
    // Slås SHA-256 fra, foreslås den, når længden passer.
    await page.getByLabel('SHA-256', { exact: true }).uncheck();
    await expect(page.locator('[data-compare]')).toHaveText(`${H.noMatch} ${fill(H.noMatchHint, { algs: 'SHA-256' })}`);
    // HMAC med Base64-nøgle.
    await page.getByLabel('SHA-256', { exact: true }).check();
    await page.getByRole('radio', { name: H.hexLower, exact: true }).check({ force: true });
    await page.getByLabel(H.hmac).check();
    await page.locator('#hash-key').fill(Buffer.from('nøgle').toString('base64'));
    await page.getByLabel(H.keyBase64).check();
    await expect(value(page, 'sha256')).toHaveText(createHmac('sha256', 'nøgle').update(text).digest('hex'));
    await expect(page.locator('[data-results] li[data-alg="sha256"] .hash-head')).toContainText('HMAC-SHA-256');
  });

  test('stor fil hashes i bidder i Web Worker uden at siden fryser', async ({ page }, testInfo) => {
    test.setTimeout(180_000);
    await page.goto(PATH);
    const buffer = Buffer.alloc(80 * 1024 * 1024);
    for (let i = 0; i < buffer.length; i += 4096) buffer[i] = i % 251;
    const path = testInfo.outputPath('stor.iso');
    writeFileSync(path, buffer);
    const sha = createHash('sha256').update(buffer).digest('hex');
    const { gap, elapsed } = await longestGap(page, async () => {
      await page.locator('[data-ed-file]').first().setInputFiles(path);
      await expect(value(page, 'sha256')).toHaveText(sha, { timeout: 150_000 });
    });
    expect(gap, `længste hul ${Math.round(gap)} ms af ${Math.round(elapsed)} ms`).toBeLessThan(Math.max(1000, elapsed / 2));
    await expect(page.locator('[data-hashed]')).toHaveText(fill(H.hashed, { size: '80 MB' }));
    await page.locator('#hash-expected').fill(sha);
    await expect(page.locator('[data-compare]')).toHaveText(fill(H.match, { alg: 'SHA-256' }));
  });
});

test.describe('DevKit: UUID og ULID', () => {
  const PATH = '/da/uuid-generator/';
  const ids = async (page: Page) => (await page.locator('#uuid-output').inputValue()).split('\n');

  test('v4, v7 og ULID: format, antal, unikke, v7/ULID stigende; bogstaver og bindestreger', { tag: '@smoke' }, async ({ page }) => {
    await page.goto(PATH);
    expect(await ids(page)).toHaveLength(5);
    await page.locator('#uuid-count').fill('10000');
    await page.getByRole('button', { name: U.generate }).click();
    let list = await ids(page);
    expect(list).toHaveLength(10_000);
    expect(new Set(list).size).toBe(10_000);
    expect(list.every((id) => /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id))).toBe(true);
    await page.getByRole('radio', { name: new RegExp(`^${U.v7}`) }).check({ force: true });
    list = await ids(page);
    expect(list.every((id) => id[14] === '7')).toBe(true);
    expect([...list].sort()).toEqual(list);
    await page.getByLabel(U.upper).check();
    await page.getByLabel(U.hyphens).uncheck();
    list = await ids(page);
    expect(list.every((id) => /^[0-9A-F]{12}7[0-9A-F]{19}$/.test(id))).toBe(true);
    await page.getByRole('radio', { name: new RegExp(`^${U.ulid}`) }).check({ force: true });
    await expect(page.getByLabel(U.hyphens)).toBeHidden();
    list = await ids(page);
    expect(list.every((id) => /^[0-9A-HJKMNP-TV-Z]{26}$/.test(id))).toBe(true);
    expect([...list].sort()).toEqual(list);
    // Antal over 10.000 rettes.
    await page.locator('#uuid-count').fill('20000');
    await page.getByRole('button', { name: U.generate }).click();
    await expect(page.locator('#uuid-count')).toHaveValue('10000');
  });

  test('undersøg v7 med tidspunkt, v4, ULID og ugyldig værdi', async ({ page }) => {
    await page.goto(PATH);
    const field = page.locator('#uuid-inspect');
    const result = page.locator('[data-inspect-result]');
    await field.fill('017F22E2-79B0-7CC3-98C4-DC0C0C07398F');
    await expect(result).toContainText(U.versions['7']);
    await expect(result).toContainText(U.variants.rfc);
    await expect(result).toContainText('22.02.2022, 20.22.22 CET');
    await expect(result).toContainText('22.02.2022, 19.22.22 UTC');
    await field.fill('{919108F7-52D1-4320-9BAC-F847DB4148A8}');
    await expect(result).toContainText(U.versions['4']);
    await expect(result).toContainText(U.noTime);
    await expect(result).toContainText('919108f7-52d1-4320-9bac-f847db4148a8');
    await field.fill('01ARZ3NDEKTSV4RRFFQ69G5FAV');
    await expect(result).toContainText('ULID');
    await expect(result).toContainText('30.07.2016');
    await field.fill('ikke-et-id');
    await expect(page.locator('[data-inspect-error]')).toHaveText(U.invalid);
    await expect(result).toBeHidden();
  });
});

test.describe('DevKit: Unix-tidsstempel', () => {
  const PATH = '/da/unix-timestamp/';
  const row = (page: Page, r: string) => page.locator(`[data-row="${r}"] [data-value]`);

  test('gætter sekunder og millisekunder; enheden kan vælges; dansk tid, UTC og ISO', { tag: '@smoke' }, async ({ page }) => {
    await page.goto(PATH);
    await expect(page.locator('[data-now="s"]')).toHaveText(/^\d{10}$/);
    // Eksemplet er "lige nu".
    await expect(page.locator('[data-guess]')).toHaveText(fill(T.guessed, { kind: T.kinds.s }));
    await page.locator('#unix-input').fill('1730000000');
    await expect(row(page, 'local')).toHaveText('27.10.2024, 04.33.20 CET');
    await expect(row(page, 'utc')).toHaveText('27.10.2024, 03.33.20 UTC');
    await expect(row(page, 'iso')).toHaveText('2024-10-27T03:33:20.000Z');
    await expect(row(page, 'ms')).toHaveText('1730000000000');
    await page.locator('#unix-input').fill('1730000000123');
    await expect(page.locator('[data-guess]')).toHaveText(fill(T.guessed, { kind: T.kinds.ms }));
    await expect(row(page, 'utc')).toHaveText(/^27\.10\.2024, 03\.33\.20[.,]123 UTC$/);
    // Valgt enhed vinder over gættet: som sekunder ligger det langt ude i fremtiden.
    await page.getByRole('radio', { name: T.units.s, exact: true }).check({ force: true });
    await expect(page.locator('[data-guess]')).toHaveText(fill(T.read, { kind: T.kinds.s }));
    await expect(row(page, 'iso')).toHaveText(/^\+05\d{4}-/);
    await page.locator('#unix-input').fill('99999999999999999999');
    await expect(page.locator('[data-error]')).toHaveText(T.errors.range);
    await page.getByRole('radio', { name: T.auto }).check({ force: true });
    await page.locator('#unix-input').fill('-86400');
    await expect(row(page, 'iso')).toHaveText('1969-12-31T00:00:00.000Z');
  });

  test('datoer, sommertid, år 2038 og ekstra tidszone; dato → tidsstempel', async ({ page }) => {
    await page.goto(PATH);
    const input = page.locator('#unix-input');
    await input.fill('01.07.2026 14.00');
    await expect(row(page, 'seconds')).toHaveText(String(Date.UTC(2026, 6, 1, 12) / 1000));
    await expect(row(page, 'local')).toHaveText('01.07.2026, 14.00.00 CEST');
    await input.fill('29.03.2026 02.30');
    await expect(page.locator('[data-error]')).toHaveText(T.errors.gap);
    await input.fill('25.10.2026 02.30');
    await expect(page.locator('[data-ambiguous]')).toBeVisible();
    await input.fill('2147483648');
    await expect(page.locator('[data-y2038]')).toBeVisible();
    await input.fill('2147483647');
    await expect(page.locator('[data-y2038]')).toBeHidden();
    await expect(row(page, 'iso')).toHaveText('2038-01-19T03:14:07.000Z');
    // Ekstra tidszone
    await input.fill('2026-07-01T12:00:00Z');
    await page.locator('#unix-zone').selectOption('America/New_York');
    await expect(page.locator('[data-row="zone"]')).toBeVisible();
    await expect(row(page, 'zone')).toContainText('01.07.2026, 08.00.00');
    // Dato → tidsstempel i den valgte tidszone
    await page.locator('#unix-zone').selectOption('Europe/Copenhagen');
    await page.locator('#unix-date').fill('2026-01-01T00:00');
    await expect(input).toHaveValue(String(Date.UTC(2025, 11, 31, 23) / 1000));
    await expect(row(page, 'utc')).toHaveText('31.12.2025, 23.00.00 UTC');
  });
});

test('krydslinks: "Se også" mellem DevKit-værktøjerne og fra Web & Biz', async ({ page }) => {
  const related = (p: Page) => p.locator('section[aria-labelledby="related-heading"]');
  await page.goto('/da/jwt-decoder/');
  for (const href of ['/da/base64/', '/da/json-formatter/', '/da/unix-timestamp/']) await expect(related(page).locator(`a[href="${href}"]`)).toHaveCount(1);
  await page.goto('/da/hash-generator/');
  await expect(related(page).locator('a[href="/da/base64/"]')).toHaveText(da.tools.base64.name);
  await page.goto('/da/favicon-generator/');
  await expect(related(page).locator('a[href="/da/base64/"]')).toHaveCount(1);
  await page.goto('/en/csv-cleaner/');
  await expect(related(page).locator('a[href="/en/json-formatter/"]')).toHaveCount(1);
});

test.describe('DevKit: indholdet sendes aldrig, og intet bliver liggende', () => {
  const SECRET = 'HEMMELIG-NØGLE-sk_live_abc123';

  test('ingen forespørgsler og intet gemt, mens alle seks værktøjer bruges', { tag: '@smoke' }, async ({ page }) => {
    for (const path of ['/da/json-formatter/', '/da/base64/', '/da/jwt-decoder/', '/da/hash-generator/', '/da/uuid-generator/', '/da/unix-timestamp/']) {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      const requests = recordRequests(page);
      if (path.includes('json')) {
        await page.locator('#json-input').fill(JSON.stringify({ key: SECRET, n: 12345678901234567890 }));
        await expect(page.locator('[data-valid]')).toBeVisible();
        await page.getByRole('radio', { name: J.viewTree }).check({ force: true });
        await expect(page.locator('[data-tree]')).toContainText(SECRET);
      } else if (path.includes('base64')) {
        await page.locator('#b64-input').fill(SECRET);
        await expect(page.locator('#b64-output')).toHaveValue(Buffer.from(SECRET).toString('base64'));
        await page.locator('#b64-input').fill(Buffer.from(SECRET).toString('base64'));
        await expect(page.locator('#b64-output')).toHaveValue(SECRET);
      } else if (path.includes('hash')) {
        await page.locator('#hash-input').fill(SECRET);
        await expect(page.locator('[data-results] li[data-alg="sha256"] code')).toHaveText(createHash('sha256').update(SECRET).digest('hex'));
        await page.getByLabel(H.hmac).check();
        await page.locator('#hash-key').fill(SECRET);
        await expect(page.locator('[data-results] li[data-alg="sha256"] code')).toHaveText(createHmac('sha256', SECRET).update(SECRET).digest('hex'));
        await page.locator('#hash-expected').fill(createHmac('sha256', SECRET).update(SECRET).digest('hex'));
        await expect(page.locator('[data-compare]')).toHaveText(fill(H.match, { alg: 'SHA-256' }));
      } else if (path.includes('uuid')) {
        await page.locator('#uuid-count').fill('1000');
        await page.getByRole('button', { name: U.generate }).click();
        await expect(page.locator('[data-generated]')).toHaveText(fill(U.generated, { n: '1.000' }));
        await page.locator('#uuid-inspect').fill('017F22E2-79B0-7CC3-98C4-DC0C0C07398F');
        await expect(page.locator('[data-inspect-result]')).toBeVisible();
      } else if (path.includes('unix')) {
        await page.locator('#unix-input').fill('1730000000');
        await expect(page.locator('[data-row="utc"] [data-value]')).toHaveText('27.10.2024, 03.33.20 UTC');
      } else {
        await page.locator('#jwt-input').fill(hsToken({ key: SECRET }, SECRET));
        await expect(page.locator('[data-payload]')).toContainText(SECRET);
        await page.locator('[data-verify]').evaluate((d: HTMLDetailsElement) => (d.open = true));
        await page.locator('#jwt-key').fill(SECRET);
        await page.getByRole('button', { name: W.verify }).click();
        await expect(page.locator('[data-verify-result]')).toHaveText(W.verifyValid);
      }
      expect(requests, path).toEqual([]);
      // Intet af det indtastede i localStorage, sessionStorage, cookies eller IndexedDB (kun indstillinger).
      const stored = await page.evaluate(async () => {
        const dbs = indexedDB.databases ? await indexedDB.databases() : [];
        return JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }) + document.cookie + JSON.stringify(dbs);
      });
      for (const needle of [SECRET, '1730000000', '017F22E2', Buffer.from(SECRET).toString('base64')]) expect(stored, `${path}: ${needle}`).not.toContain(needle);
    }
  });

  test('"Ryd alt" tømmer felter, resultater og udklipsholderen; intet gemmes i browseren', async ({ page }) => {
    await fakeClipboard(page);
    await page.goto('/da/json-formatter/');
    await page.locator('#json-input').fill(`{"key": "${SECRET}"}`);
    await expect(page.locator('#json-output')).toHaveValue(new RegExp(SECRET));
    // Uden kopiering: kun felterne.
    await page.getByRole('button', { name: DK.clearAll }).click();
    await expect(page.locator('[data-clear-status]')).toHaveText(DK.cleared);
    await expect(page.locator('#json-input')).toHaveValue('');
    await expect(page.locator('#json-output')).toHaveValue('');
    expect(await clip(page)).toBe('før');
    // Med kopiering: også udklipsholderen.
    await page.locator('#json-input').fill(`{"key": "${SECRET}"}`);
    await page.locator('[data-editor]').nth(1).getByRole('button', { name: DK.editor.copy }).click();
    expect(await clip(page)).toContain(SECRET);
    await page.getByRole('button', { name: DK.clearAll }).click();
    await expect(page.locator('[data-clear-status]')).toHaveText(DK.clearedClipboard);
    expect(await clip(page)).toBe('');
    // Intet i localStorage, sessionStorage, cookies eller IndexedDB.
    const stored = await page.evaluate(async () => {
      const dbs = indexedDB.databases ? await indexedDB.databases() : [];
      return JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }) + document.cookie + JSON.stringify(dbs);
    });
    expect(stored).not.toContain('HEMMELIG');
  });

  test('felterne er tomme, når man går tilbage til siden', async ({ page }) => {
    await page.goto('/da/jwt-decoder/');
    const token = hsToken({ key: SECRET }, 's');
    await page.locator('#jwt-input').fill(token);
    await expect(page.locator('[data-payload]')).toContainText(SECRET);
    await page.goto('/da/base64/');
    await page.goBack();
    await expect(page.locator('#jwt-input')).not.toHaveValue(token);
    await expect(page.locator('[data-payload]')).not.toContainText(SECRET);
  });
});
