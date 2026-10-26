import { afterEach, describe, expect, it } from 'vitest';
import { MAX_OUTCOMES, pick, randomInt, randomIntBetween, setRandomSourceForTests, shuffle, uniqueInts } from '../../src/lib/random';

afterEach(() => setRandomSourceForTests(null));

/** Pearsons χ² for lige fordeling. */
function chiSquare(counts: number[]): number {
  const total = counts.reduce((a, b) => a + b, 0);
  const expected = total / counts.length;
  return counts.reduce((sum, c) => sum + (c - expected) ** 2 / expected, 0);
}

describe('randomInt', () => {
  it('giver kun værdier i [0, n), også ved n = 1 og n = 2^32', () => {
    for (let i = 0; i < 1000; i++) expect(randomInt(1)).toBe(0);
    for (let i = 0; i < 1000; i++) {
      const v = randomInt(7);
      expect(Number.isInteger(v) && v >= 0 && v < 7).toBe(true);
    }
    const big = randomInt(MAX_OUTCOMES);
    expect(big >= 0 && big < MAX_OUTCOMES).toBe(true);
  });

  it('afviser ugyldige antal', () => {
    for (const n of [0, -1, 1.5, NaN, MAX_OUTCOMES + 1]) expect(() => randomInt(n)).toThrow(RangeError);
  });

  it('fordelingen over 10 udfald ligger inden for statistiske grænser (χ², 9 frihedsgrader)', () => {
    const counts = new Array(10).fill(0);
    for (let i = 0; i < 100_000; i++) counts[randomInt(10)]++;
    // Kritisk værdi for p = 0,001 er 27,88; en korrekt generator fejler her én gang ud af tusind.
    expect(chiSquare(counts)).toBeLessThan(27.88);
  });

  it('bruger rejection sampling: tal over det største multiplum af n kasseres (ingen skævhed fra % n)', () => {
    // n = 3: 2^32 % 3 = 1, så den allerhøjeste værdi (2^32 − 1) skal kasseres.
    const values = [2 ** 32 - 1, 2 ** 32 - 1, 5];
    let calls = 0;
    setRandomSourceForTests((buf) => {
      buf[0] = values[calls++];
    });
    expect(randomInt(3)).toBe(5 % 3);
    expect(calls).toBe(3);
  });
});

describe('randomIntBetween', () => {
  it('rammer begge grænser og intet udenfor, også med negative tal', () => {
    const seen = new Set<number>();
    for (let i = 0; i < 5000; i++) {
      const v = randomIntBetween(-3, 3);
      expect(v >= -3 && v <= 3).toBe(true);
      seen.add(v);
    }
    expect([...seen].sort((a, b) => a - b)).toEqual([-3, -2, -1, 0, 1, 2, 3]);
    expect(randomIntBetween(5, 5)).toBe(5);
  });

  it('klarer ±1.000.000.000', () => {
    for (let i = 0; i < 1000; i++) {
      const v = randomIntBetween(-1_000_000_000, 1_000_000_000);
      expect(v >= -1_000_000_000 && v <= 1_000_000_000).toBe(true);
    }
  });

  it('afviser omvendte og ikke-heltallige intervaller', () => {
    expect(() => randomIntBetween(5, 4)).toThrow(RangeError);
    expect(() => randomIntBetween(0.5, 4)).toThrow(RangeError);
  });
});

describe('shuffle og pick', () => {
  it('shuffle bevarer elementerne og ændrer ikke originalen', () => {
    const items = ['Åse', 'Bo', 'Ølstykke', 'Dan'];
    const out = shuffle(items);
    expect([...out].sort()).toEqual([...items].sort());
    expect(items).toEqual(['Åse', 'Bo', 'Ølstykke', 'Dan']);
  });

  it('alle 6 rækkefølger af 3 elementer er lige sandsynlige', () => {
    const counts = new Map<string, number>();
    for (let i = 0; i < 60_000; i++) {
      const key = shuffle([1, 2, 3]).join('');
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    expect(counts.size).toBe(6);
    expect(chiSquare([...counts.values()])).toBeLessThan(20.52); // 5 frihedsgrader, p = 0,001
  });

  it('pick vælger et element og afviser en tom liste', () => {
    expect(['a', 'b']).toContain(pick(['a', 'b']));
    expect(() => pick([])).toThrow(RangeError);
  });
});

describe('uniqueInts', () => {
  it('giver forskellige tal i intervallet', () => {
    const out = uniqueInts(1, 100, 100);
    expect(new Set(out).size).toBe(100);
    expect([...out].sort((a, b) => a - b)).toEqual(Array.from({ length: 100 }, (_, i) => i + 1));
    expect(uniqueInts(1, 10, 0)).toEqual([]);
  });

  it('fejler, når der bedes om flere unikke tal end intervallet har', () => {
    expect(() => uniqueInts(1, 10, 11)).toThrow(RangeError);
    expect(() => uniqueInts(-2, 2, 6)).toThrow(RangeError);
  });

  it('store intervaller fryser ikke: 1.000 unikke tal fra ±1.000.000.000 på under et sekund', () => {
    const start = performance.now();
    const out = uniqueInts(-1_000_000_000, 1_000_000_000, 1000);
    expect(performance.now() - start).toBeLessThan(1000);
    expect(new Set(out).size).toBe(1000);
    for (const v of out) expect(v >= -1_000_000_000 && v <= 1_000_000_000).toBe(true);
  });

  it('hvert tal har samme chance for at komme med', () => {
    const counts = new Array(10).fill(0);
    for (let i = 0; i < 20_000; i++) for (const v of uniqueInts(0, 9, 3)) counts[v]++;
    expect(chiSquare(counts)).toBeLessThan(27.88);
  });
});
