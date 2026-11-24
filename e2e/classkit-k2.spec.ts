import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import da from '../src/i18n/da.json' with { type: 'json' };

/** Reglerne er foldet sammen som standard (besked 023). */
async function openRules(page: import('@playwright/test').Page) {
  const box = page.locator('[data-rules-box]');
  if (!(await box.evaluate((el: HTMLDetailsElement) => el.open))) await box.locator('summary').click();
}

const tui = da.tools.teams.ui;
const cui = da.tools.timer.ui;
const dui = da.tools.dice.ui;
const ck = da.classkit;

async function ready(page: Page, sel: string) {
  await expect(page.locator(sel)).toHaveAttribute('data-ready', 'true');
}

/** Holdene, som de står på siden: navn → medlemmer. */
async function teamsOnPage(page: Page): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>();
  for (const li of await page.locator('[data-teams] > li').all()) {
    out.set((await li.locator('h3').textContent()) ?? '', await li.locator('ul li').allTextContents());
  }
  return out;
}

test.describe('Holdinddeler', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/da/holdinddeler/');
    await ready(page, '[data-teams-tool]');
  });

  test('eksemplet fordeles på 3 hold à 4; personer pr. hold runder ned; farver som holdnavne', { tag: '@smoke' }, async ({ page }) => {
    await page.getByRole('button', { name: tui.distribute }).click();
    let teams = await teamsOnPage(page);
    expect([...teams.keys()]).toEqual(['Hold 1', 'Hold 2', 'Hold 3']);
    expect([...teams.values()].map((m) => m.length)).toEqual([4, 4, 4]);
    expect([...teams.values()].flat().sort()).toEqual([...da.tools.teams.example].sort());
    await page.locator('#teams-size').fill('5');
    await page.getByLabel(tui.namingColors).check({ force: true });
    await page.getByRole('button', { name: tui.distribute }).click();
    teams = await teamsOnPage(page);
    // 12 personer à 5 → 2 hold à 6 (intet hold mindre end 5).
    expect([...teams.keys()]).toEqual(['Rød', 'Blå']);
    expect([...teams.values()].map((m) => m.length)).toEqual([6, 6]);
  });

  test('regler overholdes hver gang; "fordel igen" giver nye hold', async ({ page }) => {
    await openRules(page);
    await page.locator('#teams-rule-a').selectOption('Alma');
    await page.locator('#teams-rule-kind').selectOption('apart');
    await page.locator('#teams-rule-b').selectOption('Noah');
    await page.getByRole('button', { name: tui.addRule }).click();
    await openRules(page);
    await page.locator('#teams-rule-a').selectOption('Ida');
    await page.locator('#teams-rule-kind').selectOption('together');
    await page.locator('#teams-rule-b').selectOption('Oscar');
    await page.getByRole('button', { name: tui.addRule }).click();
    await expect(page.locator('[data-rules] li')).toHaveCount(2);
    await page.getByRole('button', { name: tui.distribute }).click();
    for (let i = 0; i < 15; i++) {
      const teams = [...(await teamsOnPage(page)).values()];
      const teamOf = (n: string) => teams.findIndex((t) => t.includes(n));
      expect(teamOf('Alma')).not.toBe(teamOf('Noah'));
      expect(teamOf('Ida')).toBe(teamOf('Oscar'));
      await page.getByRole('button', { name: tui.again }).click();
    }
  });

  test('umulige regler: beskeden nævner de regler, der støder sammen', async ({ page }) => {
    await page.locator('#teams-names').fill('A\nB\nC\nD');
    await page.locator('#teams-count').fill('2');
    for (const [a, b] of [['A', 'B'], ['B', 'C'], ['A', 'C']]) {
      await openRules(page);
      await page.locator('#teams-rule-a').selectOption(a);
      await page.locator('#teams-rule-kind').selectOption('apart');
      await page.locator('#teams-rule-b').selectOption(b);
      await page.getByRole('button', { name: tui.addRule }).click();
    }
    await page.getByRole('button', { name: tui.distribute }).click();
    const error = page.locator('[data-error]');
    await expect(error).toBeVisible();
    await expect(error).toContainText('A må ikke være sammen med B');
    await expect(error).toContainText('A må ikke være sammen med C');
    await expect(page.locator('[data-teams] > li')).toHaveCount(0);
  });

  test('regler med navne, der fjernes fra listen, fjernes med en besked', async ({ page }) => {
    await openRules(page);
    await page.locator('#teams-rule-a').selectOption('Alma');
    await page.locator('#teams-rule-b').selectOption('Noah');
    await page.getByRole('button', { name: tui.addRule }).click();
    await page.locator('#teams-names').fill('Ida\nOscar\nFreja');
    await expect(page.locator('[data-rules] li')).toHaveCount(0);
    await expect(page.locator('[data-rule-note]')).toContainText('Alma');
  });

  test('200 personer på 7 hold; kopiér som tekst', async ({ page, context, browserName }) => {
    const names = Array.from({ length: 200 }, (_, i) => `Elev ${i + 1}`);
    await page.locator('#teams-names').evaluate((el: HTMLTextAreaElement, v) => {
      el.value = v;
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }, names.join('\n'));
    await page.locator('#teams-count').fill('7');
    await page.getByRole('button', { name: tui.distribute }).click();
    const sizes = [...(await teamsOnPage(page)).values()].map((m) => m.length);
    expect(sizes.reduce((a, b) => a + b)).toBe(200);
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
    test.skip(browserName !== 'chromium', 'Udklipsholderen læses kun i Chromium');
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.getByRole('button', { name: tui.copy }).click();
    const text = await page.evaluate(() => navigator.clipboard.readText());
    expect(text.split('\n')).toHaveLength(7);
    expect(text).toMatch(/^Hold 1: Elev \d+, /);
  });

  test('en klasse gemt i navnehjulet kan vælges her (samme lager)', async ({ page }) => {
    await page.evaluate(() =>
      localStorage.setItem('nocloudkit:classes', JSON.stringify({ version: 1, selected: null, classes: [{ id: 'k1', name: '7.A', names: ['Åse', 'Bo', 'Cy', 'Dan'], updatedAt: '2026-10-27T00:00:00Z' }] })),
    );
    await page.reload();
    await ready(page, '[data-teams-tool]');
    await page.locator('#teams-class').selectOption({ label: '7.A (4)' });
    await expect(page.locator('#teams-names')).toHaveValue('Åse\nBo\nCy\nDan');
  });

  test('print viser kun holdene', async ({ page }) => {
    await page.getByRole('button', { name: tui.distribute }).click();
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('[data-teams]')).toBeVisible();
    await expect(page.locator('h1')).not.toBeVisible();
    await expect(page.getByRole('button', { name: tui.again })).not.toBeVisible();
  });
});

test.describe('Timer og stopur', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install({ time: new Date('2026-10-27T08:00:00') });
    await page.goto('/da/timer/');
    await ready(page, '[data-timer-tool]');
    // Uret står stille; kun runFor/fastForward flytter tiden, så klik ikke giver ekstra tiendedele.
    await page.clock.pauseAt(new Date('2026-10-27T08:01:00'));
  });

  const time = (page: Page) => page.locator('[data-time]');

  test('nedtælling: start, pause, fortsæt og alarm ved nul; titlen viser resttiden', { tag: '@smoke' }, async ({ page }) => {
    // Forvalget starter uret med det samme (besked 020).
    await page.getByRole('button', { name: cui.presetMin.replace('{n}', '1'), exact: true }).click();
    await expect(time(page)).toHaveText('01:00');
    await expect(page.locator('[data-timer-tool]')).toHaveAttribute('data-state', 'running');
    await page.clock.runFor(30_000);
    await expect(time(page)).toHaveText('00:30');
    await expect(page).toHaveTitle(cui.titleRunning.replace('{time}', '00:30'));
    await page.getByRole('button', { name: cui.pause }).click();
    await page.clock.runFor(60_000);
    await expect(time(page)).toHaveText('00:30');
    await page.getByRole('button', { name: cui.resume }).click();
    await page.clock.runFor(29_000);
    await expect(time(page)).toHaveText('00:01');
    await page.clock.runFor(1_500);
    await expect(page.locator('[data-timer-tool]')).toHaveAttribute('data-state', 'finished');
    // Efter nul tælles der op i rødt, indtil der nulstilles (besked 023).
    await expect(time(page)).toHaveText('+0:00');
    await page.clock.runFor(23_000);
    await expect(time(page)).toHaveText('+0:23');
    await expect(time(page)).toHaveCSS('color', /rgb\(163, 18, 28\)|rgb\(255, 163, 169\)/);
    await expect(page.locator('[data-done]')).toBeVisible();
    await expect(page).toHaveTitle(cui.titleDone);
    await page.keyboard.press('r');
    await expect(time(page)).toHaveText('01:00');
    await expect(page.locator('[data-timer-tool]')).toHaveAttribute('data-state', 'idle');
    await expect(page.locator('[data-done]')).toBeHidden();
  });

  test('præcis, selv om timerne kun kører sjældent (baggrundsfane): tiden regnes af uret', async ({ page }) => {
    await page.locator('#timer-custom').fill('7:30');
    await page.getByRole('button', { name: cui.set }).click();
    await expect(time(page)).toHaveText('07:30');
    // Egen tid kræver Start.
    await expect(page.locator('[data-timer-tool]')).toHaveAttribute('data-state', 'idle');
    await page.locator('h1').click();
    await page.keyboard.press('Space');
    // Spring 4 minutter frem på én gang, som når en baggrundsfane vågner: ingen intervaller er "talt".
    await page.clock.fastForward(240_000);
    await expect(time(page)).toHaveText('03:30');
    await expect(page).toHaveTitle(cui.titleRunning.replace('{time}', '03:30'));
    await page.keyboard.press('Space');
    await expect(page.locator('[data-timer-tool]')).toHaveAttribute('data-state', 'paused');
  });

  test('ugyldig egen tid giver en besked', async ({ page }) => {
    await page.locator('#timer-custom').fill('3:00:01');
    await page.getByRole('button', { name: cui.set }).click();
    await expect(page.locator('[data-duration-error]')).toBeVisible();
    await expect(page.locator('#timer-custom')).toHaveAttribute('aria-invalid', 'true');
  });

  test('stopur med omgange', async ({ page }) => {
    await page.locator('input[name="timer-mode"][value="stopwatch"]').check({ force: true });
    await expect(time(page)).toHaveText('00:00,0');
    await page.getByRole('button', { name: cui.start }).click();
    await page.clock.runFor(12_340);
    await page.getByRole('button', { name: cui.lap }).click();
    await page.clock.runFor(5_000);
    await page.getByRole('button', { name: cui.lap }).click();
    await page.getByRole('button', { name: cui.pause }).click();
    await expect(time(page)).toHaveText('00:17,3');
    await expect(page.locator('[data-laps] li')).toHaveText(['Omgang 1: 00:12,3 (i alt 00:12,3)', 'Omgang 2: 00:05,0 (i alt 00:17,3)']);
    await page.getByRole('button', { name: cui.reset }).click();
    await expect(time(page)).toHaveText('00:00,0');
    await expect(page.locator('[data-laps] li')).toHaveCount(0);
  });
});

test.describe('Terning og mønt', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/da/kast-terning/');
    await ready(page, '[data-dice-tool]');
  });

  const result = async (page: Page) => ((await page.locator('[data-dice-tool]').getAttribute('data-result')) ?? '').split(',').map(Number);

  test('værdier i intervallet for hver type, og summen passer', { tag: '@smoke' }, async ({ page }) => {
    for (const sides of ['4', '20']) {
      await page.locator('#dice-type').selectOption(sides);
      await page.locator('#dice-count').selectOption('10');
      for (let i = 0; i < 5; i++) {
        await page.getByRole('button', { name: dui.roll }).click();
        const values = await result(page);
        expect(values).toHaveLength(10);
        for (const v of values) expect(v >= 1 && v <= Number(sides)).toBe(true);
        await expect(page.locator('[data-sum]')).toHaveText(dui.sum.replace('{sum}', String(values.reduce((a, b) => a + b))));
        await expect(page.locator('[data-dice] li')).toHaveText(values.map(String));
      }
    }
    await expect(page.locator('[data-history] li').first()).toContainText('10d20');
  });

  test('mønt: plat eller krone; mellemrum slår', async ({ page }) => {
    await page.getByLabel(dui.modeCoin).check({ force: true });
    await expect(page.getByRole('button', { name: dui.flip })).toBeVisible();
    await page.locator('h1').click();
    await page.keyboard.press('Space');
    const side = await page.locator('[data-dice-tool]').getAttribute('data-result');
    expect(['heads', 'tails']).toContain(side);
    await expect(page.locator('[data-coin]')).toHaveText(side === 'heads' ? dui.heads : dui.tails);
  });

  test('med animation: kort rul, derefter resultatet', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.getByRole('button', { name: dui.roll }).click();
    await expect(page.locator('[data-dice-tool]')).toHaveAttribute('data-rolling', 'false', { timeout: 3000 });
    expect(await result(page)).toHaveLength(2);
  });

  test('tavletilstand: F åbner, mellemrum slår, Esc lukker', async ({ page }) => {
    await page.locator('h1').click();
    await page.keyboard.press('f');
    await expect(page.locator('[data-stage]')).toHaveClass(/board-mode/);
    await page.locator('body').press('Space');
    await expect(page.locator('[data-sum]')).not.toBeEmpty();
    await expect(page.locator('html')).not.toHaveAttribute('data-fullscreen', 'pending');
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-stage]')).not.toHaveClass(/board-mode/);
  });
});

test('ClassKit: sound-valget deles mellem navnehjul og timer', async ({ page }) => {
  await page.goto('/da/navnehjul/');
  await page.locator('[data-sound]').click();
  await page.goto('/da/timer/');
  await expect(page.locator('[data-sound]')).toHaveText(ck.soundOff);
});
