import { describe, expect, it } from 'vitest';
import { beyond32Bit, formatClaimDate, guessUnit, parseTimeInput, relativeTime, timeZones, zoneOffset } from '../../src/lib/devkit/time';

const CPH = 'Europe/Copenhagen';
const ok = (text: string, tz = CPH, unit?: Parameters<typeof parseTimeInput>[2]) => {
  const r = parseTimeInput(text, tz, unit);
  if (!r.ok) throw new Error(`${text}: ${r.code}`);
  return r;
};

describe('Unix-tid: gæt af enhed', () => {
  it('sekunder, millisekunder, mikrosekunder og nanosekunder ud fra størrelsen', () => {
    expect(ok('1730000000')).toMatchObject({ kind: 's', ms: 1_730_000_000_000, guessed: true });
    expect(ok('1730000000123')).toMatchObject({ kind: 'ms', ms: 1_730_000_000_123 });
    expect(ok('1730000000123456')).toMatchObject({ kind: 'us' });
    expect(ok('1730000000123456789').kind).toBe('ns');
    expect(ok('1730000000123456').ms).toBeCloseTo(1_730_000_000_123.456, 2);
    expect(guessUnit(99_999_999_999)).toBe('s');
    expect(guessUnit(100_000_000_000)).toBe('ms');
    // Valgt enhed vinder over gættet.
    expect(ok('1730000000', CPH, 'ms')).toMatchObject({ kind: 'ms', ms: 1_730_000_000, guessed: false });
    expect(ok('1 730 000 000').ms).toBe(1_730_000_000_000);
  });

  it('negative tidsstempler, decimaler og år 2038', () => {
    expect(new Date(ok('-86400').ms).toISOString()).toBe('1969-12-31T00:00:00.000Z');
    expect(ok('1.5').ms).toBe(1500);
    expect(new Date(ok('2147483647').ms).toISOString()).toBe('2038-01-19T03:14:07.000Z');
    expect(beyond32Bit(2_147_483_647_000)).toBe(false);
    expect(beyond32Bit(2_147_483_648_000)).toBe(true);
    expect(beyond32Bit(-2_147_483_649_000)).toBe(true);
    expect(parseTimeInput('99999999999999999999999', CPH)).toEqual({ ok: false, code: 'range' });
  });
});

describe('Unix-tid: datoer', () => {
  it('ISO 8601 med og uden tidszone', () => {
    expect(new Date(ok('2026-11-23T14:30:00Z').ms).toISOString()).toBe('2026-11-23T14:30:00.000Z');
    expect(new Date(ok('2026-11-23T14:30:00.250+01:00').ms).toISOString()).toBe('2026-11-23T13:30:00.250Z');
    expect(new Date(ok('2026-07-01 12:00').ms).toISOString()).toBe('2026-07-01T10:00:00.000Z'); // CEST
    expect(new Date(ok('2026-01-01').ms).toISOString()).toBe('2025-12-31T23:00:00.000Z'); // CET
    expect(new Date(ok('2026-07-01 12:00', 'UTC').ms).toISOString()).toBe('2026-07-01T12:00:00.000Z');
    expect(new Date(ok('2026-07-01 12:00', 'America/New_York').ms).toISOString()).toBe('2026-07-01T16:00:00.000Z');
  });

  it('danske datoer og HTTP-dato', () => {
    expect(new Date(ok('23.11.2026 14.30').ms).toISOString()).toBe('2026-11-23T13:30:00.000Z');
    expect(new Date(ok('23/11/2026 kl. 14:30:05').ms).toISOString()).toBe('2026-11-23T13:30:05.000Z');
    expect(new Date(ok('1.7.2026').ms).toISOString()).toBe('2026-06-30T22:00:00.000Z');
    expect(new Date(ok('Mon, 23 Nov 2026 14:30:00 GMT').ms).toISOString()).toBe('2026-11-23T14:30:00.000Z');
    expect(parseTimeInput('31.02.2026', CPH)).toEqual({ ok: false, code: 'invalid' });
    expect(parseTimeInput('i morgen', CPH)).toEqual({ ok: false, code: 'invalid' });
    expect(parseTimeInput('  ', CPH)).toEqual({ ok: false, code: 'empty' });
  });

  it('sommertid: tidspunktet i springet findes ikke; det dobbelte om efteråret tager det første', () => {
    expect(parseTimeInput('29.03.2026 02.30', CPH)).toEqual({ ok: false, code: 'gap' });
    const fall = ok('25.10.2026 02.30');
    expect(fall.note).toBe('ambiguous');
    expect(new Date(fall.ms).toISOString()).toBe('2026-10-25T00:30:00.000Z'); // 02:30 CEST
    expect(zoneOffset(Date.UTC(2026, 6, 1), CPH)).toBe(2 * 3_600_000);
    expect(zoneOffset(Date.UTC(2026, 0, 1), CPH)).toBe(3_600_000);
  });
});

describe('Unix-tid: visning', () => {
  it('dansk tid med CET/CEST, UTC, millisekunder og relativ tid', () => {
    expect(formatClaimDate(new Date(Date.UTC(2026, 6, 1, 12)), 'da', CPH)).toBe('01.07.2026, 14.00.00 CEST');
    expect(formatClaimDate(new Date(Date.UTC(2026, 0, 1, 12, 0, 0, 250)), 'en', 'UTC', true)).toBe('01/01/2026, 12:00:00.250 UTC');
    expect(relativeTime(-2 * 3_600_000, 'da')).toBe('for 2 timer siden');
    expect(timeZones()).toContain(CPH);
    expect(timeZones()).toContain('UTC');
  });
});
