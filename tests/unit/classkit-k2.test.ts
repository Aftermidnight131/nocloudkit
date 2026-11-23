import { describe, expect, it } from 'vitest';
import { makeTeams, teamCount, teamNames, teamSizes, type Rule } from '../../src/lib/teams';
import { STOPPED, elapsed, formatCountdown, formatOvertime, formatStopwatch, parseDuration, pause, remaining, start } from '../../src/lib/timer';
import { DICE_TYPES, flipCoin, rollDice, sum } from '../../src/lib/dice';

const people = (n: number) => Array.from({ length: n }, (_, i) => `Elev ${i + 1}`);

/** Pearsons χ² for lige fordeling. */
function chiSquare(counts: number[]): number {
  const total = counts.reduce((a, b) => a + b, 0);
  const expected = total / counts.length;
  return counts.reduce((s, c) => s + (c - expected) ** 2 / expected, 0);
}

describe('holdinddeler', () => {
  it('antal hold og størrelser: højst én i forskel; "personer pr. hold" runder ned', () => {
    expect(teamSizes(10, 3)).toEqual([4, 3, 3]);
    expect(teamSizes(12, 4)).toEqual([3, 3, 3, 3]);
    expect(teamCount(10, { kind: 'size', size: 3 })).toBe(3);
    expect(teamCount(2, { kind: 'size', size: 5 })).toBe(1);
    for (let n = 2; n <= 200; n += 7) {
      for (const k of [2, 3, 5, 9].filter((k) => k <= n)) {
        const r = makeTeams(people(n), { kind: 'teams', count: k });
        expect(r.ok).toBe(true);
        if (!r.ok) continue;
        const sizes = r.teams.map((t) => t.length);
        expect(sizes.reduce((a, b) => a + b)).toBe(n);
        expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
        expect(new Set(r.teams.flat()).size).toBe(n);
      }
    }
  });

  it('reglerne overholdes over 500 kørsler', () => {
    const names = people(24);
    const rules: Rule[] = [
      { kind: 'apart', a: 'Elev 1', b: 'Elev 2' },
      { kind: 'apart', a: 'Elev 1', b: 'Elev 3' },
      { kind: 'apart', a: 'Elev 2', b: 'Elev 3' },
      { kind: 'together', a: 'Elev 4', b: 'Elev 5' },
      { kind: 'together', a: 'Elev 5', b: 'Elev 6' },
      { kind: 'apart', a: 'Elev 4', b: 'Elev 7' },
    ];
    for (let i = 0; i < 500; i++) {
      const r = makeTeams(names, { kind: 'teams', count: 4 }, rules);
      expect(r.ok).toBe(true);
      if (!r.ok) return;
      const teamOf = (name: string) => r.teams.findIndex((t) => t.includes(name));
      for (const rule of rules) expect(teamOf(rule.a) === teamOf(rule.b), JSON.stringify(rule)).toBe(rule.kind === 'together');
    }
  });

  it('finder også fordelinger, som "fyld det mindste hold først" ikke kan finde', () => {
    // Eneste løsning: A, B, F | C, D, E.
    const rules: Rule[] = [
      { kind: 'apart', a: 'B', b: 'C' },
      { kind: 'apart', a: 'A', b: 'C' },
      { kind: 'together', a: 'D', b: 'E' },
    ];
    for (let i = 0; i < 200; i++) expect(makeTeams(['A', 'B', 'C', 'D', 'E', 'F'], { kind: 'teams', count: 2 }, rules).ok).toBe(true);
  });

  it('fordelingen er tilfældig: en person havner lige ofte på hvert hold (målt på holdkammerater)', () => {
    const counts = [0, 0, 0];
    for (let i = 0; i < 6000; i++) {
      const r = makeTeams(['A', 'B', 'C', 'D', 'E', 'F'], { kind: 'teams', count: 2 });
      if (!r.ok) throw new Error();
      const team = r.teams.find((t) => t.includes('A'))!;
      // Med A på holdet: hvem af B, C, D er der også? Hver skal være der lige ofte.
      ['B', 'C', 'D'].forEach((x, j) => team.includes(x) && counts[j]++);
    }
    expect(chiSquare(counts)).toBeLessThan(13.82); // 2 frihedsgrader, p = 0,001
  });

  it('umulige regler giver de regler, der støder sammen – ikke en stille fejl', () => {
    // Tre, der ikke må være sammen, på to hold.
    const three: Rule[] = [
      { kind: 'apart', a: 'A', b: 'B' },
      { kind: 'apart', a: 'B', b: 'C' },
      { kind: 'apart', a: 'A', b: 'C' },
      { kind: 'together', a: 'D', b: 'E' },
    ];
    const r = makeTeams(['A', 'B', 'C', 'D', 'E', 'F'], { kind: 'teams', count: 2 }, three);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.reason).toBe('conflict');
    expect(r.rules).toEqual(three.slice(0, 3));
    // "Skal være sammen" og "ikke sammen" om de samme.
    const both: Rule[] = [
      { kind: 'together', a: 'A', b: 'B' },
      { kind: 'together', a: 'B', b: 'C' },
      { kind: 'apart', a: 'A', b: 'C' },
    ];
    const r2 = makeTeams(people(3).map((_, i) => 'ABCDEF'[i]).concat(['D', 'E', 'F']), { kind: 'teams', count: 2 }, both);
    expect(r2.ok).toBe(false);
    if (!r2.ok) expect(r2.rules).toEqual(both);
    // For stor "sammen"-gruppe: 4 på hold med højst 3.
    const big: Rule[] = [
      { kind: 'together', a: 'A', b: 'B' },
      { kind: 'together', a: 'B', b: 'C' },
      { kind: 'together', a: 'C', b: 'D' },
    ];
    const r3 = makeTeams(['A', 'B', 'C', 'D', 'E', 'F'], { kind: 'teams', count: 2 }, big);
    expect(r3.ok).toBe(false);
    if (!r3.ok) expect(r3.rules).toEqual(big);
  });

  it('ukendte navne og dubletter i regler, for få personer og for mange hold giver besked', () => {
    expect(makeTeams(['A'], { kind: 'teams', count: 2 })).toMatchObject({ ok: false, reason: 'tooFewPeople' });
    expect(makeTeams(['A', 'B'], { kind: 'teams', count: 3 })).toMatchObject({ ok: false, reason: 'tooManyTeams' });
    expect(makeTeams(['A', 'B', 'C'], { kind: 'teams', count: 2 }, [{ kind: 'apart', a: 'A', b: 'Z' }])).toMatchObject({ ok: false, reason: 'unknownName' });
    expect(makeTeams(['A', 'B', 'a', 'C'], { kind: 'teams', count: 2 }, [{ kind: 'apart', a: 'A', b: 'B' }])).toMatchObject({ ok: false, reason: 'duplicateNames', names: ['a'] });
    // Dubletter uden regler er fine.
    expect(makeTeams(['A', 'A', 'B', 'C'], { kind: 'teams', count: 2 }).ok).toBe(true);
  });

  it('holdnavne: numre eller farver, numre når farverne ikke rækker', () => {
    const labels = { team: 'Hold {n}', colors: ['Rød', 'Blå', 'Grøn'] };
    expect(teamNames(3, 'colors', labels)).toEqual(['Rød', 'Blå', 'Grøn']);
    expect(teamNames(4, 'colors', labels)).toEqual(['Hold 1', 'Hold 2', 'Hold 3', 'Hold 4']);
    expect(teamNames(2, 'numbers', labels)).toEqual(['Hold 1', 'Hold 2']);
  });
});

describe('timer og stopur', () => {
  it('tiden følger tidsstemplerne gennem pause og genoptag', () => {
    let c = start(STOPPED, 1000);
    expect(elapsed(c, 4000)).toBe(3000);
    c = pause(c, 4000);
    expect(elapsed(c, 99_000)).toBe(3000);
    c = start(c, 100_000);
    expect(elapsed(c, 101_500)).toBe(4500);
    expect(remaining(60_000, c, 101_500)).toBe(55_500);
    expect(remaining(1000, c, 101_500)).toBe(0);
  });

  it('varigheder: minutter, mm:ss, t:mm:ss, højst 3 timer', () => {
    expect(parseDuration('5')).toBe(300_000);
    expect(parseDuration('4:30')).toBe(270_000);
    expect(parseDuration('90:00')).toBe(5_400_000);
    expect(parseDuration('1:15:00')).toBe(4_500_000);
    expect(parseDuration('3:00:00')).toBe(10_800_000);
    for (const bad of ['3:00:01', '181', '4:60', '', '0', 'abc', '-1']) expect(parseDuration(bad), bad).toBeNull();
  });

  it('visning: nedtælling runder op, stopur runder ned', () => {
    expect(formatCountdown(60_000)).toBe('01:00');
    expect(formatCountdown(59_001)).toBe('01:00');
    expect(formatCountdown(59_000)).toBe('00:59');
    expect(formatCountdown(1)).toBe('00:01');
    expect(formatCountdown(0)).toBe('00:00');
    expect(formatCountdown(4_500_000)).toBe('1:15:00');
    expect(formatStopwatch(61_299)).toBe('01:01,2');
    expect(formatStopwatch(3_723_400, '.')).toBe('1:02:03.4');
  });
});

describe('terning og mønt', () => {
  it('værdier i intervallet for alle terningtyper, og summen passer', () => {
    for (const sides of DICE_TYPES) {
      for (let i = 0; i < 300; i++) {
        const values = rollDice(10, sides);
        expect(values).toHaveLength(10);
        for (const v of values) expect(v >= 1 && v <= sides).toBe(true);
        expect(sum(values)).toBe(values.reduce((a, b) => a + b));
      }
    }
    expect(() => rollDice(0, 6)).toThrow(RangeError);
    expect(() => rollDice(11, 6)).toThrow(RangeError);
    expect(() => rollDice(1, 7 as 6)).toThrow(RangeError);
  });

  it('d6 og mønten er lige fordelt', () => {
    const counts = new Array(6).fill(0);
    for (let i = 0; i < 60_000; i++) counts[rollDice(1, 6)[0] - 1]++;
    expect(chiSquare(counts)).toBeLessThan(20.52); // 5 frihedsgrader, p = 0,001
    const coin = [0, 0];
    for (let i = 0; i < 20_000; i++) coin[flipCoin() === 'heads' ? 0 : 1]++;
    expect(chiSquare(coin)).toBeLessThan(10.83); // 1 frihedsgrad
  });
});

describe('timer: overtid efter nul', () => {
  it('"+m:ss" med hele sekunder rundet ned', () => {
    expect(formatOvertime(0)).toBe('+0:00');
    expect(formatOvertime(23_900)).toBe('+0:23');
    expect(formatOvertime(61_000)).toBe('+1:01');
    expect(formatOvertime(3_725_000)).toBe('+1:02:05');
  });
});
