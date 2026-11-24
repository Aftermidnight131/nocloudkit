import { type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { TEST_BUILD_URL, expect, test } from './fixtures';
import da from '../src/i18n/da.json' with { type: 'json' };
import { indexAtRotation } from '../src/lib/wheel';

const WHEEL = '/da/navnehjul/';
const RANDOM = '/da/tilfaeldigt-tal/';
const wui = da.tools.wheel.ui;
const rui = da.tools['random-number'].ui;
const ck = da.classkit;

async function ready(page: Page, sel: string) {
  await expect(page.locator(sel)).toHaveAttribute('data-ready', 'true');
}

async function setNames(page: Page, names: string[]) {
  if (names.length <= 50) return page.locator('#wheel-names').fill(names.join('\n'));
  // Lange lister sættes ind på én gang som ved indsættelse; Playwrights fill er meget langsom i WebKit med mange linjer.
  await page.locator('#wheel-names').evaluate((el: HTMLTextAreaElement, value) => {
    el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, names.join('\n'));
}

/** Drejer hjulet og venter, til det står stille. Returnerer vinderens navn, som det står på siden. */
async function spin(page: Page): Promise<string> {
  await page.getByRole('button', { name: wui.spin }).click();
  await expect(page.locator('[data-wheel-tool]')).toHaveAttribute('data-spinning', 'false', { timeout: 10_000 });
  const text = (await page.locator('[data-winner]').textContent()) ?? '';
  return text.replace(wui.winner.replace('{name}', ''), '');
}

/** Navnet under viseren, beregnet af hjulets slutvinkel (uafhængigt af den viste vinder). */
async function nameUnderPointer(page: Page, names: string[]): Promise<string> {
  const canvas = page.locator('[data-wheel-canvas]');
  const rotation = Number(await canvas.getAttribute('data-rotation'));
  const n = Number(await canvas.getAttribute('data-segments'));
  expect(n).toBe(names.length);
  return names[indexAtRotation(rotation, n)];
}

test.describe('Navnehjul', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(WHEEL);
    await ready(page, '[data-wheel-tool]');
  });

  test('viser eksemplet med 8 navne og lander på den vinder, der vises', { tag: '@smoke' }, async ({ page }) => {
    await expect(page.locator('#wheel-names')).toHaveValue(da.tools.wheel.example.join('\n'));
    await expect(page.locator('[data-wheel-canvas]')).toHaveAttribute('data-segments', '8');
    const winner = await spin(page);
    expect(da.tools.wheel.example).toContain(winner);
    expect(await nameUnderPointer(page, da.tools.wheel.example)).toBe(winner);
    await expect(page.locator('[data-history] li').first()).toHaveText(winner);
  });

  test('første indtastning efter eksemplet rydder eksemplet; "Ryd navnene" tømmer feltet', async ({ page }) => {
    const box = page.locator('#wheel-names');
    await box.press('Control+End');
    await box.pressSequentially('\nPeter');
    await expect(box).toHaveValue('Peter');
    await expect(page.locator('[data-example-note]')).toBeVisible();
    await page.getByRole('button', { name: wui.clearAll }).click();
    await expect(box).toHaveValue('');
    await expect(page.getByRole('button', { name: wui.spin })).toBeDisabled();
  });

  test('"Fjern vinderen" tømmer hjulet uden gentagelser; "Nulstil" sætter alle tilbage', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const names = ['Åse', 'Bjørn', 'Cæcilie', 'Dorthe', 'Øjvind'];
    await setNames(page, names);
    await page.getByLabel(wui.removeWinner).check();
    const winners: string[] = [];
    for (let i = 0; i < names.length; i++) {
      winners.push(await spin(page));
      // Under spinnet havde hjulet kun de navne, der endnu ikke var trukket.
      await expect(page.locator('[data-wheel-canvas]')).toHaveAttribute('data-segments', String(names.length - i));
    }
    expect([...winners].sort()).toEqual([...names].sort());
    await expect(page.locator('[data-remaining]')).toHaveText(wui.allDrawn);
    await expect(page.getByRole('button', { name: wui.spin })).toBeDisabled();
    await page.getByRole('button', { name: wui.reset }).click();
    await expect(page.getByRole('button', { name: wui.spin })).toBeEnabled();
    await expect(page.locator('[data-wheel-canvas]')).toHaveAttribute('data-segments', '5');
  });

  test('1 navn og 500 navne; flere end 500 giver en besked; dubletter advares', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await setNames(page, ['Kun Én']);
    expect(await spin(page)).toBe('Kun Én');
    const many = Array.from({ length: 501 }, (_, i) => `Elev ${i + 1}`);
    await setNames(page, many);
    await expect(page.locator('[data-too-many]')).toBeVisible();
    await expect(page.locator('[data-wheel-canvas]')).toHaveAttribute('data-segments', '500');
    const w = await spin(page);
    expect(await nameUnderPointer(page, many.slice(0, 500))).toBe(w);
    await setNames(page, ['Anna', 'Bo', 'anna']);
    await expect(page.locator('[data-duplicates]')).toContainText('Anna');
  });

  test('lange navne med æøå vises i fuld længde som vinder', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const long = 'Ærøskøbing-Østergaard Åkjær Mikkelsen-Søndergaard';
    await setNames(page, [long]);
    expect(await spin(page)).toBe(long);
  });

  test('reduced motion: resultatet vises med det samme', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.getByRole('button', { name: wui.spin }).click();
    // Ingen animation: vinderen står der i samme øjeblik.
    await expect(page.locator('[data-winner]')).not.toBeEmpty({ timeout: 300 });
  });

  test('tavletilstand: F åbner, menu og tekster er skjult og inerte, mellemrum drejer, Esc lukker', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.locator('h1').click();
    await page.keyboard.press('f');
    const stage = page.locator('[data-stage]');
    await expect(stage).toHaveClass(/board-mode/);
    await expect(page.getByRole('button', { name: wui.spin })).toBeFocused();
    await expect(page.locator('header').first()).toHaveJSProperty('inert', true);
    await page.locator('body').press('Space');
    await expect(page.locator('[data-winner]')).not.toBeEmpty();
    // Esc lige mens browserens fuld skærm starter, kan sluges af browseren; en lærer når ikke at trykke så hurtigt.
    await expect(page.locator('html')).not.toHaveAttribute('data-fullscreen', 'pending');
    await page.keyboard.press('Escape');
    await expect(stage).not.toHaveClass(/board-mode/);
    await expect(page.locator('header').first()).toHaveJSProperty('inert', false);
  });

  test('lydknappen skifter og huskes', async ({ page }) => {
    const sound = page.locator('[data-sound]');
    await expect(sound).toHaveAttribute('aria-pressed', 'true');
    await sound.click();
    await expect(sound).toHaveText(ck.soundOff);
    await page.reload();
    await expect(page.locator('[data-sound]')).toHaveAttribute('aria-pressed', 'false');
  });
});

test.describe('Mine klasser', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(WHEEL);
    await ready(page, '[data-wheel-tool]');
  });

  test('gem som klasse, vælg den igen efter genindlæsning, og intet gemmes uden klik', async ({ page }) => {
    expect(await page.evaluate(() => localStorage.getItem('nocloudkit:classes'))).toBeNull();
    await setNames(page, ['Alma', 'Bo', 'Cæcilie']);
    expect(await page.evaluate(() => localStorage.getItem('nocloudkit:classes'))).toBeNull();
    await page.getByRole('button', { name: ck.saveAsClass }).click();
    await page.getByLabel(ck.className).fill('7.A');
    await page.getByRole('button', { name: ck.save, exact: true }).click();
    await expect(page.locator('[data-class-note]')).toHaveText(ck.saved.replace('{name}', '7.A'));
    // Sidst valgte klasse huskes og fylder hjulet ved næste besøg.
    await page.reload();
    await ready(page, '[data-wheel-tool]');
    await expect(page.locator('#wheel-class option:checked')).toHaveText('7.A (3)');
    await expect(page.locator('#wheel-names')).toHaveValue('Alma\nBo\nCæcilie');
    // Og klassen kan bruges fra en anden ClassKit-side senere (samme lager).
    const stored = JSON.parse((await page.evaluate(() => localStorage.getItem('nocloudkit:classes')))!);
    expect(stored.classes[0]).toMatchObject({ name: '7.A', names: ['Alma', 'Bo', 'Cæcilie'] });
  });

  test('ingen grænse på antal klasser, når Pro ikke er til salg', async ({ page }) => {
    for (const name of ['1.A', '2.A', '3.A', '4.A', '5.A']) {
      await setNames(page, [`Elev i ${name}`]);
      await page.getByRole('button', { name: ck.saveAsClass }).click();
      await page.getByLabel(ck.className).fill(name);
      await page.getByRole('button', { name: ck.save, exact: true }).click();
      await expect(page.locator('[data-class-note]')).toHaveText(ck.saved.replace('{name}', name));
    }
    await expect(page.locator('#wheel-class option')).toHaveCount(6);
  });

  test('backup: hent → slet alle → indlæs giver klasserne igen; forkert fil afvises', async ({ page }) => {
    await setNames(page, ['Ærlige Åse', 'Øjvind']);
    await page.getByRole('button', { name: ck.saveAsClass }).click();
    await page.getByLabel(ck.className).fill('3.C');
    await page.getByRole('button', { name: ck.save, exact: true }).click();
    await page.getByText(ck.manage).click();
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: ck.backupSave }).click()]);
    expect(download.suggestedFilename()).toMatch(/^klasser-backup-\d{4}-\d{2}-\d{2}\.json$/);
    const backup = readFileSync(await download.path());
    const deleteAll = page.getByRole('button', { name: ck.deleteAll });
    await deleteAll.click();
    await page.getByRole('button', { name: ck.deleteAllConfirm }).click();
    await expect(page.locator('[data-class-note]')).toHaveText(ck.allDeleted);
    expect(await page.evaluate(() => localStorage.getItem('nocloudkit:classes'))).toBeNull();
    await page.locator('[data-class-backup-file]').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: backup });
    await expect(page.locator('[data-class-note]')).toContainText('1 klasser er indlæst');
    await expect(page.locator('#wheel-class option')).toHaveText([ck.noClass, '3.C (2)']);
    await page.locator('[data-class-backup-file]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"format":"andet"}') });
    await expect(page.locator('[data-class-note]')).toHaveText(ck.backupError);
  });

  test('blokeret lager: værktøjet virker og siger, at klasser ikke kan gemmes', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(window, 'localStorage', { get: () => { throw new Error('blokeret'); } }));
    await page.reload();
    await ready(page, '[data-wheel-tool]');
    await expect(page.getByText(ck.storageBlocked)).toBeVisible();
    await expect(page.getByRole('button', { name: ck.saveAsClass })).toBeDisabled();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(da.tools.wheel.example).toContain(await spin(page));
  });
});

test.describe('Mine klasser med aktivt Pro-salg (testbyggeri)', () => {
  test.use({ baseURL: TEST_BUILD_URL });
  test('gratis gemmer op til 3 klasser; en eksisterende kan stadig opdateres', async ({ page }) => {
    await page.addInitScript(() => ((window as unknown as { __nocloudkitPro: object }).__nocloudkitPro = { saleActive: true, pro: false }));
    await page.goto(WHEEL);
    await ready(page, '[data-wheel-tool]');
    const save = async (name: string) => {
      await page.getByRole('button', { name: ck.saveAsClass }).click();
      await page.getByLabel(ck.className).fill(name);
      await page.getByRole('button', { name: ck.save, exact: true }).click();
    };
    for (const name of ['1.A', '2.A', '3.A']) await save(name);
    await save('4.A');
    await expect(page.locator('[data-class-note]')).toHaveText(ck.classesLimit.replace('{n}', '3'));
    await save('2.A');
    await expect(page.locator('[data-class-note]')).toHaveText(ck.updated.replace('{name}', '2.A'));
  });
});

test.describe('Tilfældigt tal', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(RANDOM);
    await ready(page, '[data-random-tool]');
  });

  const results = async (page: Page) => ((await page.locator('[data-random-tool]').getAttribute('data-results')) ?? '').split(',').map(Number);

  test('træk ét ad gangen: ingen gentagelser på tværs af træk, liste over trukne og "Start forfra" (besked 023)', { tag: '@smoke' }, async ({ page }) => {
    await page.getByRole('radio', { name: rui.modeOne }).check({ force: true });
    await expect(page.locator('#rn-count')).toBeHidden();
    await page.locator('#rn-to').fill('5');
    const draw = page.getByRole('button', { name: rui.drawOne });
    for (let i = 1; i <= 5; i++) {
      await draw.click();
      await expect(page.locator('[data-numbers] li')).toHaveCount(i);
    }
    const drawn = await results(page);
    expect([...drawn].sort()).toEqual([1, 2, 3, 4, 5]);
    await expect(page.locator('[data-big]')).toHaveText(String(drawn[4]));
    await expect(page.locator('[data-drawn-count]')).toHaveText(rui.allDrawn.replace('{from}', '1').replace('{to}', '5'));
    // Alle er trukket: et klik mere trækker ikke noget nyt.
    await draw.click();
    await expect(page.locator('[data-numbers] li')).toHaveCount(5);
    // Serien overlever en genindlæsning.
    await page.reload();
    await ready(page, '[data-random-tool]');
    await page.getByRole('radio', { name: rui.modeOne }).check({ force: true });
    await expect(page.locator('[data-numbers] li')).toHaveCount(5);
    await page.getByRole('button', { name: rui.restart }).click();
    await expect(page.locator('[data-numbers]')).toBeHidden();
    await draw.click();
    await expect(page.locator('[data-numbers] li')).toHaveCount(1);
  });

  test('ét tal mellem 1 og 100 som standard', async ({ page }) => {
    await page.getByRole('button', { name: rui.draw }).click();
    const [n] = await results(page);
    expect(n >= 1 && n <= 100).toBe(true);
    await expect(page.locator('[data-big]')).toHaveText(String(n));
  });

  test('negative tal, unikke og sorterede; kopiér', async ({ page, context, browserName }) => {
    await page.getByLabel(rui.from, { exact: true }).fill('-5');
    await page.getByLabel(rui.to, { exact: true }).fill('5');
    await page.getByLabel(rui.count, { exact: true }).fill('11');
    await page.getByLabel(rui.sort, { exact: true }).check();
    await page.getByRole('button', { name: rui.draw }).click();
    expect(await results(page)).toEqual([-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5]);
    await expect(page.locator('[data-numbers] li')).toHaveCount(11);
    test.skip(browserName !== 'chromium', 'Udklipsholderen læses kun i Chromium');
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.getByRole('button', { name: rui.copy }).click();
    await expect(page.locator('[data-copied]')).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5');
  });

  test('umulige kombinationer og ugyldige felter giver en tydelig besked', async ({ page }) => {
    const error = page.locator('[data-error]');
    await page.getByLabel(rui.count, { exact: true }).fill('101');
    await page.getByRole('button', { name: rui.draw }).click();
    await expect(error).toHaveText(rui.err.tooFewUnique.replace('{size}', '100').replace('{from}', '1').replace('{to}', '100').replace('{count}', '101'));
    await expect(page.getByLabel(rui.count, { exact: true })).toHaveAttribute('aria-invalid', 'true');
    await page.getByLabel(rui.count, { exact: true }).fill('2,5');
    await page.getByRole('button', { name: rui.draw }).click();
    await expect(error).toHaveText(rui.err.notInteger.replace('{field}', rui.count));
    await page.getByLabel(rui.count, { exact: true }).fill('3');
    await page.getByLabel(rui.from, { exact: true }).fill('50');
    await page.getByLabel(rui.to, { exact: true }).fill('10');
    await page.getByRole('button', { name: rui.draw }).click();
    await expect(error).toHaveText(rui.err.order);
    await page.getByLabel(rui.to, { exact: true }).fill('2.000.000.000');
    await page.getByRole('button', { name: rui.draw }).click();
    await expect(error).toHaveText(rui.err.range);
  });

  test('store intervaller fryser ikke: 1.000 unikke tal fra ±1.000.000.000', async ({ page }) => {
    await page.getByLabel(rui.from, { exact: true }).fill('-1.000.000.000');
    await page.getByLabel(rui.to, { exact: true }).fill('1.000.000.000');
    await page.getByLabel(rui.count, { exact: true }).fill('1.000');
    const start = Date.now();
    await page.getByRole('button', { name: rui.draw }).click();
    await expect(page.locator('[data-numbers] li')).toHaveCount(1000);
    expect(Date.now() - start).toBeLessThan(3000);
    const nums = await results(page);
    expect(new Set(nums).size).toBe(1000);
  });

  test('tavletilstand viser ét tal ad gangen; mellemrum går videre', async ({ page }) => {
    await page.getByLabel(rui.count, { exact: true }).fill('3');
    await page.getByRole('button', { name: rui.draw }).click();
    const nums = await results(page);
    await page.locator('h1').click();
    await page.keyboard.press('f');
    await expect(page.locator('[data-stage]')).toHaveClass(/board-mode/);
    await expect(page.locator('[data-big]')).toHaveText(String(nums[0]));
    await expect(page.locator('[data-position]')).toHaveText('1 af 3');
    await page.locator('body').press('Space');
    await expect(page.locator('[data-big]')).toHaveText(String(nums[1]));
    // Esc lige mens browserens fuld skærm starter, kan sluges af browseren; en lærer når ikke at trykke så hurtigt.
    await expect(page.locator('html')).not.toHaveAttribute('data-fullscreen', 'pending');
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-stage]')).not.toHaveClass(/board-mode/);
  });
});
