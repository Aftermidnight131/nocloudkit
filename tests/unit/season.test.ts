import { describe, expect, it } from 'vitest';
import { SEASONS, inSeason } from '../../src/config/season';

describe('sæsonbokse', () => {
  it('julebanko: 1. november til og med 31. december, kun på dansk', () => {
    const jul = SEASONS.find((s) => s.id === 'julebanko')!;
    expect(jul.langs).toEqual(['da']);
    expect(inSeason(jul, new Date(2026, 9, 31))).toBe(false);
    expect(inSeason(jul, new Date(2026, 10, 1))).toBe(true);
    expect(inSeason(jul, new Date(2026, 11, 31, 23, 59))).toBe(true);
    expect(inSeason(jul, new Date(2027, 0, 1))).toBe(false);
  });

  it('perioder hen over nytår', () => {
    const p = { from: '12-15', to: '01-10' };
    expect(inSeason(p, new Date(2026, 11, 20))).toBe(true);
    expect(inSeason(p, new Date(2027, 0, 5))).toBe(true);
    expect(inSeason(p, new Date(2027, 0, 11))).toBe(false);
  });
});
