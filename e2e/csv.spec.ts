import { type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import da from '../src/i18n/da.json' with { type: 'json' };
import { downloadVia } from './helpers';
import { parseCsv } from '../src/lib/csv/io';

const PATH = '/da/csv-renser/';
const ui = da.tools.csv.ui;
const status = (page: Page) => page.locator('[data-status]');
const stat = (page: Page, key: string) => page.locator(`[data-stat="${key}"]`);

/** Windows-1252-bytes for ASCII og danske bogstaver. */
function cp1252(text: string): Buffer {
  const map: Record<string, number> = { æ: 0xe6, ø: 0xf8, å: 0xe5, Æ: 0xc6, Ø: 0xd8, Å: 0xc5 };
  return Buffer.from([...text].map((c) => map[c] ?? c.charCodeAt(0)));
}

async function ready(page: Page) {
  await expect(status(page)).toHaveAttribute('data-state', 'ready', { timeout: 30_000 });
}

test.describe('CSV-renser', () => {
  test('eksemplet er renset ved første visning', { tag: '@smoke' }, async ({ page }) => {
    await page.goto(PATH);
    await ready(page);
    await expect(page.locator('[data-file-info]')).toContainText(ui.exampleNote);
    await expect(stat(page, 'rowsIn')).toHaveText('8');
    await expect(stat(page, 'rowsOut')).toHaveText('6');
    await expect(stat(page, 'duplicatesRemoved')).toHaveText('1');
    await expect(stat(page, 'emptyRemoved')).toHaveText('1');
    await expect(stat(page, 'invalidEmails')).toHaveText('1');
    await expect(stat(page, 'invalidCvr')).toHaveText('1');
    await expect(page.locator('#csv-role-email')).toHaveValue('2');
    await expect(page.locator('#csv-role-phone')).toHaveValue('3');
  });

  test('hver eksportknap har en kort linje om, hvad filen er til', async ({ page }) => {
    await page.goto(PATH);
    await ready(page);
    await expect(page.getByRole('button', { name: ui.downloadExcel })).toHaveAccessibleDescription(ui.excelHint);
    await expect(page.getByRole('button', { name: ui.downloadStandard })).toHaveAccessibleDescription(ui.standardHint);
    await expect(page.getByText(ui.excelHint)).toBeVisible();
    await expect(page.getByText(ui.standardHint)).toBeVisible();
  });

  test('Excel-eksport: UTF-8 med BOM, semikolon og +45 bevaret som tekst; standard-CSV med komma', { tag: '@smoke' }, async ({ page }) => {
    await page.goto(PATH);
    await ready(page);
    const excel = await downloadVia(page, page.getByRole('button', { name: ui.downloadExcel }));
    expect([...excel.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const text = excel.toString('utf8').slice(1);
    expect(text.split('\r\n')[0]).toBe('Navn;Firma;E-mail;Telefon;CVR;Postnr;By;Fejl');
    expect(text).toContain('Mette Sørensen;Sørensens Blomster ApS;mette@eksempel.dk;"=""+45 20 12 34 56""";12345678;8000;Aarhus C;');
    expect(text).toContain(ui.issues.email);
    const standard = await downloadVia(page, page.getByRole('button', { name: ui.downloadStandard }));
    expect(standard[0]).not.toBe(0xef);
    expect(standard.toString('utf8')).toContain('Mette Sørensen,Sørensens Blomster ApS,mette@eksempel.dk,+4520123456,12345678,8000,Aarhus C');
  });

  test('Windows-1252-fil med ; og æøå læses og eksporteres korrekt', async ({ page }) => {
    await page.goto(PATH);
    await ready(page);
    const file = cp1252('Navn;E-mail;By\r\nSøren Ærø;soren@eksempel.dk;Århus\r\nÅse Ødegård;aase@eksempel.dk;Ølstykke\r\n');
    await page.locator('#csv-file').setInputFiles({ name: 'kunder.csv', mimeType: 'text/csv', buffer: file });
    await expect(page.locator('[data-file-info]')).toHaveText(ui.fileLoaded.replace('{name}', 'kunder.csv').replace('{rows}', '2'));
    await ready(page);
    await expect(page.locator('[data-detected]')).toContainText('Windows-1252,');
    await expect(page.locator('[data-preview-table]')).toContainText('Søren Ærø');
    await expect(page.locator('[data-preview-table]')).toContainText('Ølstykke');
    const out = (await downloadVia(page, page.getByRole('button', { name: ui.downloadExcel }))).toString('utf8');
    expect(out).toBe('﻿Navn;E-mail;By\r\nSøren Ærø;soren@eksempel.dk;Århus\r\nÅse Ødegård;aase@eksempel.dk;Ølstykke\r\n');
  });

  test('tegnsæt kan rettes manuelt', async ({ page }) => {
    await page.goto(PATH);
    await ready(page);
    await page.locator('#csv-file').setInputFiles({ name: 'a.csv', mimeType: 'text/csv', buffer: cp1252('Navn\r\nÆble\r\n') });
    await ready(page);
    await expect(page.locator('[data-preview-table]')).toContainText('Æble');
    await page.locator('#csv-encoding').selectOption('utf-8');
    await ready(page);
    await expect(page.locator('[data-preview-table]')).not.toContainText('Æble');
  });

  test('dubletter afgøres af de valgte kolonner', async ({ page }) => {
    await page.goto(PATH);
    await ready(page);
    await expect(stat(page, 'duplicatesRemoved')).toHaveText('1');
    // Fjern e-mail fra dublet-kolonnerne: så er der ingen dubletter.
    await page.locator('[data-dedupe] input[value="2"]').uncheck();
    await expect(stat(page, 'duplicatesRemoved')).toHaveText('0');
    await expect(stat(page, 'rowsOut')).toHaveText('7');
  });

  test('markerede rækker kan vises med forklaring', async ({ page }) => {
    await page.goto(PATH);
    await ready(page);
    const toggle = page.locator('[data-toggle-flagged]');
    // Åse (ugyldig e-mail og CVR) og Peter (ulæseligt nummer) – og Jens, der har samme telefonnummer som Åse (besked 032).
    await expect(toggle).toHaveText(ui.showFlagged.replace('{n}', '3'));
    await toggle.click();
    await expect(page.locator('[data-flagged-table]')).toContainText(ui.issues.email);
    await expect(page.locator('[data-flagged-table]')).toContainText(ui.issues.possibleDuplicate);
    await expect(page.locator('[data-flagged-table]')).toContainText(ui.issues.cvr);
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  });

  test('stor fil (60.000 rækker) renses uden at siden fryser', async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto(PATH);
    await ready(page);
    const lines = ['Navn;E-mail;Telefon'];
    for (let i = 0; i < 60_000; i++) lines.push(`Person ${i};person${i % 50_000}@eksempel.dk;20 ${String(i).padStart(6, '0')}`);
    const buffer = Buffer.from(lines.join('\r\n'), 'utf8');
    // Registrér hvert billede (requestAnimationFrame), mens filen behandles: en frossen side tegner ingen.
    // Målet er det længste hul mellem to billeder, ikke antallet: på en hurtig Linux-runner tog behandlingen
    // under 0,5 s, og WebKit nåede kun 10 billeder, så "flere end 10" faldt på hastigheden, ikke på en frossen side.
    // Målingen starter ved filens `change`: Playwrights setInputFiles bygger selv filen i siden og blokerer den
    // i op til 0,6 s, før siden får filen. Fryser siden under hele behandlingen, er hullet lige så langt som
    // behandlingen; derfor skal det være under halvdelen af den (og mindst 250 ms, så ét langsomt billede ikke tæller).
    await page.evaluate(() => {
      const w = window as unknown as { __frames: number[]; __counting: boolean; __start: number };
      w.__frames = [];
      w.__counting = true;
      w.__start = 0;
      // performance.now() frem for rAF-tidsstemplet: Chromium giver første billede efter en blokering et gammelt tidsstempel.
      const tick = () => {
        if (w.__start) w.__frames.push(performance.now());
        if (w.__counting) requestAnimationFrame(tick);
      };
      document.querySelector('#csv-file')!.addEventListener('change', () => (w.__start = performance.now()), { once: true });
      requestAnimationFrame(tick);
    });
    await page.locator('#csv-file').setInputFiles({ name: 'stor.csv', mimeType: 'text/csv', buffer });
    await expect(stat(page, 'rowsIn')).toHaveText((60_000).toLocaleString('da'), { timeout: 60_000 });
    await ready(page);
    const { frames, elapsed, longestGap } = await page.evaluate(() => {
      const w = window as unknown as { __frames: number[]; __counting: boolean; __start: number };
      w.__counting = false;
      const end = performance.now();
      const times = [w.__start, ...w.__frames, end];
      let gap = 0;
      for (let i = 1; i < times.length; i++) gap = Math.max(gap, times[i] - times[i - 1]);
      return { frames: w.__frames.length, elapsed: end - w.__start, longestGap: gap };
    });
    test.info().annotations.push({ type: 'billeder', description: `${frames} billeder på ${Math.round(elapsed)} ms, længste hul ${Math.round(longestGap)} ms` });
    expect(frames).toBeGreaterThan(0);
    expect(longestGap).toBeLessThan(Math.max(250, elapsed / 2));
    await expect(stat(page, 'duplicatesRemoved')).toHaveText((10_000).toLocaleString('da'));
  });

  test('Excel-filen indeholder ingen formler (CSV-injektion); standard-CSV forbliver rå', async ({ page }) => {
    await page.goto(PATH);
    await ready(page);
    const dangerous = ['=1+1', '+45 61 23 45 6', '@SUM(A1)', '=HYPERLINK("http://x","klik")'];
    const q = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const lines = ['Navn;Firma;Telefon;Beløb', ...dangerous.map((v, i) => `${q(v)};${q(v)};${q(v)};${['-1.250,00', '+12', '12.500,00', '3'][i]}`)];
    await page.locator('#csv-file').setInputFiles({ name: 'farlig.csv', mimeType: 'text/csv', buffer: Buffer.from(lines.join('\r\n') + '\r\n') });
    await ready(page);
    const excel = (await downloadVia(page, page.getByRole('button', { name: ui.downloadExcel }))).toString('utf8').slice(1);
    const { header, rows } = parseCsv(excel, ';');
    expect(header.slice(0, 4)).toEqual(['Navn', 'Firma', 'Telefon', 'Beløb']);
    rows.forEach((row, i) => {
      // Navn, firma og telefon: ren tekst-formel, der viser præcis det indtastede.
      for (const cell of row.slice(0, 3)) expect(cell).toBe(`="${dangerous[i].replace(/"/g, '""')}"`);
      // Danske tal forbliver tal.
      expect(row[3]).toBe(['-1.250,00', '+12', '12.500,00', '3'][i]);
    });
    // Ingen celle starter med et formeltegn, medmindre den er en ren tekst-formel eller et dansk tal.
    for (const cell of [...header, ...rows.flat()]) {
      if (/^[=+\-@\t\r]/.test(cell)) expect(cell).toMatch(/^(="(?:[^"]|"")*"|[+-]?[\d.]+(,\d+)?)$/);
    }
    const standard = (await downloadVia(page, page.getByRole('button', { name: ui.downloadStandard }))).toString('utf8');
    expect(standard).toContain('=1+1,=1+1,=1+1');
  });

  test('samme telefon, forskellig e-mail: markeres som mulig dublet og beholdes', async ({ page }) => {
    await page.goto(PATH);
    await ready(page);
    const file = 'Navn;E-mail;Telefon\r\nAnne Kjær;anne@eksempel.dk;22 33 44 55\r\nBo;bo@eksempel.dk;11223344\r\n  Anne Kjær  ;anne.kjaer@eksempel.dk;+4522334455\r\n';
    await page.locator('#csv-file').setInputFiles({ name: 'anne.csv', mimeType: 'text/csv', buffer: Buffer.from(file) });
    await ready(page);
    await expect(stat(page, 'rowsOut')).toHaveText('3');
    await expect(stat(page, 'possibleDuplicates')).toHaveText('2');
    await page.locator('[data-toggle-flagged]').click();
    await expect(page.locator('[data-flagged-table]')).toContainText(ui.issues.possibleDuplicate);
    const excel = (await downloadVia(page, page.getByRole('button', { name: ui.downloadExcel }))).toString('utf8');
    expect(excel).toContain(`Anne Kjær;anne@eksempel.dk;"=""+45 22 33 44 55""";${ui.issues.possibleDuplicate}`);
    const standard = (await downloadVia(page, page.getByRole('button', { name: ui.downloadStandard }))).toString('utf8');
    expect(standard).toContain('Anne Kjær,anne@eksempel.dk,+4522334455');
  });
});
