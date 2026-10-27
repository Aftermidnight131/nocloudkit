import { describe, expect, it } from 'vitest';
import { bankoColumnRange, bingoLetter, callOrder, checkCard, findCard, makeCards, type Card } from '../../src/lib/bingo';
import { FREE, checkWords, makeWordCards, wordCallOrder, wordsPerCard } from '../../src/lib/word-bingo';
import { buildBingoPdf, buildWordBingoPdf } from '../../src/lib/bingo-pdf';

const labels = { card: 'Plade', free: 'FRI', callerList: 'Opråberliste' };

async function pdfText(bytes: Uint8Array): Promise<string[]> {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const pdf = await pdfjs.getDocument({ data: bytes, isEvalSupported: false, standardFontDataUrl: 'node_modules/pdfjs-dist/standard_fonts/' }).promise;
  const pages: string[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const content = await (await pdf.getPage(i)).getTextContent();
    pages.push(content.items.map((it) => ('str' in it ? it.str : '')).join('\n'));
  }
  return pages;
}

describe('dansk banko (90 tal)', () => {
  it('10.000 plader overholder reglerne: 3 × 9, 15 tal, 5 pr. række, mindst ét pr. kolonne, intervaller og stigende nedad', { timeout: 60_000 }, () => {
    const cards = makeCards('banko', 500);
    for (let i = 0; i < 19; i++) cards.push(...makeCards('banko', 500));
    expect(cards).toHaveLength(10_000);
    for (const card of cards) {
      expect(card.rows).toHaveLength(3);
      for (const row of card.rows) {
        expect(row).toHaveLength(9);
        expect(row.filter((n) => n !== null)).toHaveLength(5);
      }
      expect(card.rows.flat().filter((n) => n !== null)).toHaveLength(15);
      for (let c = 0; c < 9; c++) {
        const col = card.rows.map((r) => r[c]).filter((n): n is number => n !== null);
        expect(col.length).toBeGreaterThanOrEqual(1);
        const [min, max] = bankoColumnRange(c);
        for (const n of col) expect(n >= min && n <= max).toBe(true);
        expect([...col].sort((a, b) => a - b)).toEqual(col);
        expect(new Set(col).size).toBe(col.length);
      }
    }
  });

  it('ingen to plader i et sæt er ens, og id’erne er A-001 …', () => {
    const cards = makeCards('banko', 500, 'K');
    const keys = new Set(cards.map((c) => JSON.stringify(c.rows)));
    expect(keys.size).toBe(500);
    expect(cards[0].id).toBe('K-001');
    expect(cards[499].id).toBe('K-500');
    expect(() => makeCards('banko', 501)).toThrow(RangeError);
  });

  it('pladetjek: rækker og fuld plade; id kan skrives løst', () => {
    const [card] = makeCards('banko', 1, 'A');
    const first = card.rows[0].filter((n): n is number => n !== null);
    expect(checkCard(card, new Set(first))).toMatchObject({ lines: 1, full: false });
    const all = card.rows.flat().filter((n): n is number => n !== null);
    expect(checkCard(card, new Set(all))).toEqual({ lines: 3, full: true, missing: [] });
    expect(checkCard(card, new Set()).missing).toHaveLength(15);
    expect(findCard([card], 'a1')).toBe(card);
    expect(findCard([card], ' A-001 ')).toBe(card);
    expect(findCard([card], 'B-001')).toBeNull();
    expect(findCard([card], 'xyz')).toBeNull();
  });
});

describe('bingo (75 tal)', () => {
  it('5 × 5 med B 1–15 … O 61–75, fri midte og unikke tal; 10.000 plader', { timeout: 60_000 }, () => {
    const cards: Card[] = [];
    for (let i = 0; i < 20; i++) cards.push(...makeCards('bingo75', 500));
    for (const card of cards) {
      expect(card.rows[2][2]).toBeNull();
      for (let c = 0; c < 5; c++) {
        const col = card.rows.map((r) => r[c]).filter((n): n is number => n !== null);
        expect(col).toHaveLength(c === 2 ? 4 : 5);
        expect(new Set(col).size).toBe(col.length);
        for (const n of col) expect(n >= c * 15 + 1 && n <= c * 15 + 15).toBe(true);
      }
    }
    expect([1, 15, 16, 45, 46, 75].map(bingoLetter)).toEqual(['B', 'B', 'I', 'N', 'G', 'O']);
  });

  it('pladetjek tæller rækker, kolonner og diagonaler; den fri midte tæller med', () => {
    const [card] = makeCards('bingo75', 1);
    const diag = new Set(card.rows.map((r, i) => r[i]).filter((n): n is number => n !== null));
    expect(checkCard(card, diag).lines).toBe(1);
    const middleRow = new Set(card.rows[2].filter((n): n is number => n !== null));
    expect(checkCard(card, middleRow).lines).toBe(1);
  });
});

describe('opråber', () => {
  it('alle tal præcis én gang', () => {
    for (const kind of ['banko', 'bingo75'] as const) {
      const order = callOrder(kind);
      expect([...order].sort((a, b) => a - b)).toEqual(Array.from({ length: kind === 'banko' ? 90 : 75 }, (_, i) => i + 1));
    }
    const words = wordCallOrder(['hund', 'kat', 'hund', 'æble']);
    expect([...words].sort()).toEqual(['hund', 'kat', 'æble']);
  });
});

describe('ord-bingo', () => {
  const words = Array.from({ length: 40 }, (_, i) => `ord ${i + 1}`);

  it('plader er unikke, og alle felter kommer fra ordlisten', () => {
    for (const [size, free] of [
      [3, false],
      [4, false],
      [5, true],
      [5, false],
    ] as const) {
      const cards = makeWordCards(words, size, free, 60);
      expect(new Set(cards.map((c) => JSON.stringify(c.cells))).size).toBe(60);
      // Med 40 ord er der nok til, at hver plade får sit eget udvalg.
      expect(new Set(cards.map((c) => c.cells.flat().filter((w) => w !== FREE).sort().join('|'))).size).toBe(60);
      for (const card of cards) {
        expect(card.cells).toHaveLength(size);
        const flat = card.cells.flat();
        expect(flat.filter((w) => w === FREE)).toHaveLength(size === 5 && free ? 1 : 0);
        if (size === 5 && free) expect(card.cells[2][2]).toBe(FREE);
        for (const w of flat.filter((x) => x !== FREE)) expect(words).toContain(w);
        expect(new Set(flat).size).toBe(flat.length);
      }
    }
  });

  it('for få ord giver besked; præcis nok ord giver samme ord på alle plader', () => {
    expect(checkWords(words.slice(0, 8), 3, false, 30)).toEqual({ kind: 'tooFew', need: 9 });
    expect(checkWords(words.slice(0, 24), 5, false, 30)).toEqual({ kind: 'tooFew', need: 25 });
    expect(checkWords(words.slice(0, 9), 3, false, 30)).toEqual({ kind: 'sameWords' });
    expect(checkWords(words.slice(0, 10), 3, false, 30)).toEqual({ kind: 'sharedSets', possible: 10 });
    expect(checkWords(words, 3, false, 30)).toBeNull();
    expect(wordsPerCard(5, true)).toBe(24);
    // Selv med samme ord er pladerne forskellige (rækkefølgen).
    const same = makeWordCards(words.slice(0, 9), 3, false, 30);
    expect(new Set(same.map((c) => JSON.stringify(c.cells))).size).toBe(30);
    expect(() => makeWordCards(words.slice(0, 8), 3, false, 1)).toThrow(RangeError);
  });
});

describe('PDF', () => {
  it('bankoplader: 3 pr. side, tekst kan udtrækkes (overskrift, id og tallene)', async () => {
    const cards = makeCards('banko', 4, 'J');
    const pages = await pdfText(await buildBingoPdf(cards, { heading: 'Julebanko 2026', perPage: 3, title: 'Bankoplader', labels }));
    expect(pages).toHaveLength(2);
    expect(pages[0]).toContain('Julebanko 2026');
    for (const id of ['J-001', 'J-002', 'J-003']) expect(pages[0]).toContain(`Plade ${id}`);
    expect(pages[1]).toContain('Plade J-004');
    for (const n of cards[0].rows.flat()) if (n !== null) expect(pages[0].split('\n')).toContain(String(n));
  });

  it('bingo 75 med 4 pr. side og BINGO-overskrift', async () => {
    const cards = makeCards('bingo75', 5, 'B');
    const pages = await pdfText(await buildBingoPdf(cards, { heading: '', perPage: 4, title: 'Bingo', labels: { ...labels, free: 'FREE' } }));
    expect(pages).toHaveLength(2);
    expect(pages[0].split('\n').filter((t) => t === 'FREE')).toHaveLength(4);
    for (const letter of ['B', 'I', 'N', 'G', 'O']) expect(pages[0].split('\n')).toContain(letter);
  });

  it('ord-bingo: lange ord og æøå passer i felterne, og der er en opråberliste', async () => {
    const list = ['Rødgrødmedfløde', 'Æblekage', 'Ørkenrotte', 'Ålekvabbe', 'blåbærsyltetøj og flødeskum', '7 × 8 = ?', 'hund', 'kat', 'mus', 'hest', 'ko'];
    const cards = makeWordCards(list, 3, false, 3, 'O');
    const pages = await pdfText(await buildWordBingoPdf(cards, list, { heading: 'Gloser', perPage: 2, title: 'Ord-bingo', labels }));
    expect(pages).toHaveLength(3); // 2 sider plader + opråberliste
    const all = pages.join('\n');
    for (const w of ['Æblekage', 'Ørkenrotte', 'Ålekvabbe']) if (cards.some((c) => c.cells.flat().includes(w))) expect(all).toContain(w);
    expect(pages[2]).toContain('Opråberliste – Gloser');
    for (const w of list) expect(pages[2]).toContain(w);
  });
});

describe('ordlister i samme lager som klasserne', () => {
  it('lister og klasser holdes adskilt, men deler backup', async () => {
    const { EMPTY_STORE, buildBackup, kindOf, mergeBackup, selectedOf, upsertClass } = await import('../../src/lib/classes');
    let { store } = upsertClass(EMPTY_STORE, '7.A', ['Alma']);
    ({ store } = upsertClass(store, '7.A', ['hund', 'kat'], 'list'));
    expect(store.classes).toHaveLength(2);
    expect(store.classes.map(kindOf).sort()).toEqual(['class', 'list']);
    expect(selectedOf(store, 'class')).not.toBe(selectedOf(store, 'list'));
    const restored = mergeBackup(EMPTY_STORE, buildBackup(store)).store;
    expect(restored.classes.map((c) => [kindOf(c), c.name, c.names])).toEqual(
      expect.arrayContaining([
        ['class', '7.A', ['Alma']],
        ['list', '7.A', ['hund', 'kat']],
      ]),
    );
  });
});
