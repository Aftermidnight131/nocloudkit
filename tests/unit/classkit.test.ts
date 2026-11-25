import { describe, expect, it } from 'vitest';
import { BackupError, EMPTY_STORE, buildBackup, duplicateNames, mergeBackup, parseNames, parseStore, removeClass, upsertClass } from '../../src/lib/classes';
import { boundariesPassed, easeOut, fitText, indexAtRotation, segmentAngle, targetRotation, labelFlipped } from '../../src/lib/wheel';
import { randomInt } from '../../src/lib/random';

describe('Mine klasser', () => {
  it('navne: én pr. linje, også indsat fra regneark (tabulatorer), uden tomme linjer', () => {
    expect(parseNames('  Åse \r\n\nBo\tØrjan  Ø\n\t\n')).toEqual(['Åse', 'Bo', 'Ørjan Ø']);
  });

  it('dubletter findes uden hensyn til store/små bogstaver', () => {
    expect(duplicateNames(['Anna', 'Bo', 'anna', 'Bo', 'Cy'])).toEqual(['Anna', 'Bo']);
    expect(duplicateNames(['A', 'B'])).toEqual([]);
  });

  it('gem, opdatér med samme navn, slet – og sidst valgte huskes', () => {
    let { store, saved, updated } = upsertClass(EMPTY_STORE, '7.A', ['Alma', 'Bo']);
    expect(updated).toBe(false);
    expect(store.selected).toBe(saved.id);
    ({ store, updated } = upsertClass(store, '7.a', ['Alma', 'Bo', 'Cy']));
    expect(updated).toBe(true);
    expect(store.classes).toHaveLength(1);
    expect(store.classes[0].names).toEqual(['Alma', 'Bo', 'Cy']);
    ({ store } = upsertClass(store, '10.B', ['Dan']));
    expect(store.classes.map((c) => c.name)).toEqual(['7.a', '10.B']); // naturlig sortering
    store = removeClass(store, store.classes[0].id);
    expect(store.classes.map((c) => c.name)).toEqual(['10.B']);
  });

  it('lageret overlever ødelagte data og læser det gemte tilbage', () => {
    expect(parseStore('{ikke json')).toEqual(EMPTY_STORE);
    expect(parseStore(null)).toEqual(EMPTY_STORE);
    const { store } = upsertClass(EMPTY_STORE, '3.C', ['Ærlige Åse', 'Øjvind']);
    expect(parseStore(JSON.stringify(store))).toEqual(store);
    // Ukendt valgt id nulstilles.
    expect(parseStore(JSON.stringify({ ...store, selected: 'findes-ikke' })).selected).toBeNull();
  });

  it('backup: eksport → import i tomt lager giver de samme klasser; samme navn erstattes, andre bevares', () => {
    let { store } = upsertClass(EMPTY_STORE, '7.A', ['Alma']);
    ({ store } = upsertClass(store, '7.B', ['Bo']));
    const backup = buildBackup(store);
    const restored = mergeBackup(EMPTY_STORE, backup);
    expect(restored.count).toBe(2);
    expect(restored.store.classes.map((c) => [c.name, c.names])).toEqual([
      ['7.A', ['Alma']],
      ['7.B', ['Bo']],
    ]);
    const { store: other } = upsertClass(EMPTY_STORE, '7.A', ['Gammel']);
    const { store: withOther } = upsertClass(other, '8.C', ['Cy']);
    const merged = mergeBackup(withOther, backup).store;
    expect(merged.classes.map((c) => [c.name, c.names])).toEqual([
      ['7.A', ['Alma']],
      ['7.B', ['Bo']],
      ['8.C', ['Cy']],
    ]);
  });

  it('en fil, der ikke er en klasse-backup, afvises', () => {
    expect(() => mergeBackup(EMPTY_STORE, 'x')).toThrow(BackupError);
    expect(() => mergeBackup(EMPTY_STORE, '{"format":"offsky-faktura","classes":[]}')).toThrow(BackupError);
  });

  it('tager stadig imod formatnavnet fra før navneskiftet (nocloudkit-classes)', () => {
    const old = JSON.stringify({ format: 'nocloudkit-classes', version: 1, classes: [{ name: '7.A', names: ['Alma'] }] });
    expect(mergeBackup(EMPTY_STORE, old).store.classes.map((c) => c.name)).toEqual(['7.A']);
  });
});

describe('navnehjulets geometri', () => {
  it('slutvinklen lander altid på vinderen – 1, 2, 7 og 500 navne, fra vilkårlig startvinkel', () => {
    for (const n of [1, 2, 7, 500]) {
      for (let i = 0; i < 2000; i++) {
        const winner = randomInt(n);
        const current = Math.random() * 100 - 50;
        const final = targetRotation(current, winner, n, 3 + randomInt(4), Math.random());
        expect(indexAtRotation(final, n)).toBe(winner);
        expect(final - current).toBeGreaterThanOrEqual(3 * Math.PI * 2);
      }
    }
  });

  it('feltet under viseren følger rotationen', () => {
    const s = segmentAngle(4);
    expect(indexAtRotation(0, 4)).toBe(0);
    // Drejes hjulet en kvart omgang med uret, står det sidste felt under viseren.
    expect(indexAtRotation(s, 4)).toBe(3);
    expect(indexAtRotation(-s * 1.5, 4)).toBe(1);
  });

  it('easing og tik', () => {
    expect(easeOut(0)).toBe(0);
    expect(easeOut(1)).toBe(1);
    expect(easeOut(0.5)).toBeGreaterThan(0.5);
    expect(boundariesPassed(segmentAngle(10) * 3.5, 10)).toBe(3);
  });

  it('lange navne forkortes med "…" og æøå bevares', () => {
    const measure = (s: string) => [...s].length * 10;
    expect(fitText('Ærø', 100, measure)).toBe('Ærø');
    expect(fitText('Søren Ågård Østergaard', 100, measure)).toBe('Søren Ågå…');
    expect(fitText('Ø', 5, measure)).toBe('');
  });
});

describe('tilfældigt tal', () => {
  it('læser hele tal med fortegn og tusindtalsadskiller efter sproget; decimaler afvises', async () => {
    const { parseInteger } = await import('../../src/lib/random-number');
    expect(parseInteger(' 42 ', 'da')).toBe(42);
    expect(parseInteger('−1.000.000', 'da')).toBe(-1_000_000);
    expect(parseInteger('1,000,000', 'en')).toBe(1_000_000);
    expect(parseInteger('1 000', 'da')).toBe(1000);
    expect(parseInteger('2,5', 'da')).toBeNull();
    expect(parseInteger('2.5', 'en')).toBeNull();
    expect(parseInteger('1.00', 'da')).toBeNull();
    expect(parseInteger('', 'da')).toBeNull();
    expect(parseInteger('abc', 'en')).toBeNull();
  });

  it('grænser, rækkefølge, antal og umulige kombinationer giver hver sin fejl', async () => {
    const { validate } = await import('../../src/lib/random-number');
    const ok = { from: 1, to: 10, count: 3, unique: true, sort: false };
    expect(validate(ok)).toBeNull();
    expect(validate({ ...ok, to: 1_000_000_001 })).toEqual({ kind: 'range' });
    expect(validate({ ...ok, from: 11 })).toEqual({ kind: 'order' });
    expect(validate({ ...ok, count: 0 })).toEqual({ kind: 'count' });
    expect(validate({ ...ok, count: 1001 })).toEqual({ kind: 'count' });
    expect(validate({ ...ok, count: 11 })).toEqual({ kind: 'tooFewUnique', size: 10 });
    expect(validate({ ...ok, count: 11, unique: false })).toBeNull();
  });

  it('trækker inden for grænserne; unikke og sorterede, når det er valgt', async () => {
    const { drawNumbers } = await import('../../src/lib/random-number');
    const out = drawNumbers({ from: -5, to: 5, count: 11, unique: true, sort: true });
    expect(out).toEqual([-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5]);
    const many = drawNumbers({ from: 1, to: 3, count: 1000, unique: false, sort: false });
    expect(many).toHaveLength(1000);
    expect(new Set(many)).toEqual(new Set([1, 2, 3]));
    const big = drawNumbers({ from: -1_000_000_000, to: 1_000_000_000, count: 1000, unique: true, sort: true });
    expect(new Set(big).size).toBe(1000);
    expect(big).toEqual([...big].sort((a, b) => a - b));
  });
});

describe('navnehjul: navne på venstre halvdel vendes', () => {
  it('4 felter uden drejning: felt 0 og 1 til højre, 2 og 3 til venstre', () => {
    expect([0, 1, 2, 3].map((i) => labelFlipped(0, i, 4))).toEqual([false, false, true, true]);
  });
  it('en halv omgang bytter siderne', () => {
    expect([0, 1, 2, 3].map((i) => labelFlipped(Math.PI, i, 4))).toEqual([true, true, false, false]);
  });
  it('præcis halvdelen vendes ved mange felter', () => {
    for (const rot of [0, 0.3, 2, 5.5]) expect(Array.from({ length: 30 }, (_, i) => labelFlipped(rot, i, 30)).filter(Boolean)).toHaveLength(15);
  });
});

describe('tilfældigt tal: træk ét ad gangen', () => {
  it('alle tal i intervallet trækkes præcis én gang, derefter null', async () => {
    const { drawNext } = await import('../../src/lib/random-number');
    const drawn: number[] = [];
    for (let i = 0; i < 20; i++) drawn.push(drawNext(-5, 14, drawn)!);
    expect([...drawn].sort((a, b) => a - b)).toEqual(Array.from({ length: 20 }, (_, i) => i - 5));
    expect(drawNext(-5, 14, drawn)).toBeNull();
  });
  it('store intervaller: aldrig et tal, der allerede er trukket', async () => {
    const { drawNext } = await import('../../src/lib/random-number');
    const drawn: number[] = [];
    for (let i = 0; i < 200; i++) drawn.push(drawNext(1, 1_000_000_000, drawn)!);
    expect(new Set(drawn).size).toBe(200);
  });
});
