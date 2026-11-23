import { describe, expect, it } from 'vitest';
import { generateIds, inspectId, Ulid, UuidV7, uuidV4 } from '../../src/lib/devkit/uuid';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('UUID/ULID: generering', () => {
  it('v4: format, version 4 og RFC-variant', () => {
    for (let i = 0; i < 1000; i++) {
      const id = uuidV4();
      expect(id).toMatch(UUID_RE);
      expect(id[14]).toBe('4');
    }
  });

  it('v7: version 7, tidsstempel og stigende rækkefølge – også mange i samme millisekund og hvis uret går baglæns', () => {
    let t = 1_700_000_000_000;
    const clock = () => t;
    const g = new UuidV7(clock);
    const ids: string[] = [];
    for (let i = 0; i < 10_000; i++) {
      if (i === 5000) t -= 10; // uret går baglæns
      ids.push(g.next());
    }
    for (const id of ids) {
      expect(id).toMatch(UUID_RE);
      expect(id[14]).toBe('7');
    }
    expect([...ids].sort()).toEqual(ids);
    expect(new Set(ids).size).toBe(ids.length);
    const first = inspectId(ids[0]!);
    expect(first.kind === 'uuid' && first.date?.getTime()).toBe(1_700_000_000_000);
  });

  it('ULID: 26 tegn i Crockford Base32, stigende i samme millisekund, tid kan læses', () => {
    const g = new Ulid(() => 1_469_918_176_385);
    const ids = Array.from({ length: 10_000 }, () => g.next());
    for (const id of ids) expect(id).toMatch(/^[0-9A-HJKMNP-TV-Z]{26}$/);
    expect(ids[0]!.slice(0, 10)).toBe('01ARYZ6S41');
    expect([...ids].sort()).toEqual(ids);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('unikke i store mængder og formatvalg', () => {
    const ids = generateIds({ kind: 'v4', count: 100_000, upper: false, hyphens: true });
    expect(ids).toHaveLength(10_000); // højst 10.000 ad gangen
    expect(new Set(ids).size).toBe(10_000);
    expect(generateIds({ kind: 'v4', count: 3, upper: true, hyphens: false }).every((id) => /^[0-9A-F]{32}$/.test(id))).toBe(true);
    expect(generateIds({ kind: 'ulid', count: 2, upper: false, hyphens: true }).every((id) => /^[0-9a-hjkmnp-tv-z]{26}$/.test(id))).toBe(true);
    expect(generateIds({ kind: 'v7', count: 0, upper: false, hyphens: true })).toHaveLength(1);
  });
});

describe('UUID/ULID: undersøg', () => {
  it('v1 med kendt tidspunkt, v4, v7, nil, max og andre skrivemåder', () => {
    // RFC 9562, bilag A.1: v1 = 2022-02-22 19:22:22 UTC
    const v1 = inspectId('C232AB00-9414-11EC-B3C8-9F6BDECED846');
    expect(v1).toMatchObject({ kind: 'uuid', version: 1, variant: 'rfc', normalized: 'c232ab00-9414-11ec-b3c8-9f6bdeced846' });
    expect(v1.kind === 'uuid' && v1.date?.toISOString()).toBe('2022-02-22T19:22:22.000Z');
    // RFC 9562, bilag A.5: v6 for samme tidspunkt
    const v6 = inspectId('1EC9414C-232A-6B00-B3C8-9F6BDECED846');
    expect(v6.kind === 'uuid' && v6.date?.toISOString()).toBe('2022-02-22T19:22:22.000Z');
    // RFC 9562, bilag A.6: v7 = 2022-02-22 19:22:22 UTC
    const v7 = inspectId('017F22E2-79B0-7CC3-98C4-DC0C0C07398F');
    expect(v7).toMatchObject({ version: 7, variant: 'rfc' });
    expect(v7.kind === 'uuid' && v7.date?.toISOString()).toBe('2022-02-22T19:22:22.000Z');
    expect(inspectId('{919108f7-52d1-4320-9bac-f847db4148a8}')).toMatchObject({ version: 4, variant: 'rfc', date: null });
    expect(inspectId('urn:uuid:919108f752d143209bacf847db4148a8')).toMatchObject({ version: 4 });
    expect(inspectId('00000000-0000-0000-0000-000000000000')).toMatchObject({ special: 'nil' });
    expect(inspectId('FFFFFFFF-FFFF-FFFF-FFFF-FFFFFFFFFFFF')).toMatchObject({ special: 'max' });
    expect(inspectId('919108f7-52d1-4320-cbac-f847db4148a8')).toMatchObject({ variant: 'microsoft' });
  });

  it('ULID og ugyldige værdier', () => {
    const u = inspectId('01ARZ3NDEKTSV4RRFFQ69G5FAV');
    expect(u.kind === 'ulid' && u.date.getTime()).toBe(1_469_922_850_259);
    expect(inspectId('01arz3ndektsv4rrffq69g5fav').kind).toBe('ulid');
    expect(inspectId('81ARZ3NDEKTSV4RRFFQ69G5FAV').kind).toBe('invalid');
    expect(inspectId('ikke-et-id').kind).toBe('invalid');
    expect(inspectId('919108f7-52d14320-9bac-f847db4148a8').kind).toBe('invalid');
  });
});
