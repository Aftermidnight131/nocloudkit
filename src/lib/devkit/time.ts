// Tid (DevKit): relativ tid, datoformat i en tidszone og Unix-tidsstempler – gæt af enhed (sekunder, milli-, mikro-,
// nanosekunder), ISO 8601 og danske datoer, også omkring sommertid. Deles af JWT-dekoderen og Unix-tidsstempel.

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['second', 1000],
  ['minute', 60_000],
  ['hour', 3_600_000],
  ['day', 86_400_000],
  ['month', 30 * 86_400_000],
  ['year', 365 * 86_400_000],
];

/** "om 42 min." / "for 3 dage siden" (positiv `ms` = i fremtiden). */
export function relativeTime(ms: number, lang: string): string {
  const abs = Math.abs(ms);
  let unit: Intl.RelativeTimeFormatUnit = 'second';
  let size = 1000;
  if (abs >= 60_000) [unit, size] = UNITS[1]!;
  if (abs >= 3_600_000) [unit, size] = UNITS[2]!;
  if (abs >= 48 * 3_600_000) [unit, size] = UNITS[3]!;
  if (abs >= 60 * 86_400_000) [unit, size] = UNITS[4]!;
  if (abs >= 2 * 365 * 86_400_000) [unit, size] = UNITS[5]!;
  const value = Math.round(ms / size);
  return new Intl.RelativeTimeFormat(lang, { numeric: 'always', style: unit === 'minute' || unit === 'second' ? 'short' : 'long' }).format(
    value === 0 ? 0 : value,
    unit,
  );
}

/** Dato og klokkeslæt i dansk tid (CET/CEST) eller UTC, med tidszonens forkortelse. */
export function formatClaimDate(date: Date, lang: string, timeZone: string, withMs = false): string {
  return new Intl.DateTimeFormat(lang === 'da' ? 'da-DK' : 'en-GB', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    timeZone,
    timeZoneName: 'short',
    ...(withMs ? { fractionalSecondDigits: 3 as const } : {}),
  }).format(date);
}


// ——— Tidszoner ———

const partsFormatters = new Map<string, Intl.DateTimeFormat>();
function partsIn(epochMs: number, timeZone: string) {
  let f = partsFormatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
      era: 'short',
    });
    partsFormatters.set(timeZone, f);
  }
  const p: Record<string, number> = {};
  let bc = false;
  for (const x of f.formatToParts(new Date(epochMs))) {
    if (x.type === 'era') bc = /^B/i.test(x.value);
    else if (x.type !== 'literal') p[x.type] = Number(x.value);
  }
  return { year: bc ? 1 - p.year! : p.year!, month: p.month!, day: p.day!, hour: p.hour! % 24, minute: p.minute!, second: p.second! };
}

function utcOf(p: { year: number; month: number; day: number; hour: number; minute: number; second: number }) {
  const d = new Date(Date.UTC(2000, p.month - 1, p.day, p.hour, p.minute, p.second));
  d.setUTCFullYear(p.year);
  return d.getTime();
}

/** Tidszonens forskydning fra UTC (ms) på et tidspunkt. */
export function zoneOffset(epochMs: number, timeZone: string): number {
  const whole = Math.floor(epochMs / 1000) * 1000;
  return utcOf(partsIn(whole, timeZone)) - whole;
}

export interface WallTime {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  ms: number;
}

/**
 * Lokal tid i en tidszone → Unix-tid (ms). `gap`: tidspunktet findes ikke (sommertid springer over det);
 * `ambiguous`: det findes to gange (overgang til vintertid), og det første bruges.
 */
export function zonedToEpoch(w: WallTime, timeZone: string): { ms: number; note: 'ambiguous' | null } | { gap: true } {
  const local = utcOf(w);
  const offsets = new Set([zoneOffset(local - 86_400_000, timeZone), zoneOffset(local + 86_400_000, timeZone), zoneOffset(local, timeZone)]);
  const hits = [...offsets]
    .map((o) => local - o)
    .filter((c) => {
      const p = partsIn(c, timeZone);
      return p.year === w.year && p.month === w.month && p.day === w.day && p.hour === w.hour && p.minute === w.minute && p.second === w.second;
    })
    .sort((a, b) => a - b);
  if (!hits.length) return { gap: true };
  return { ms: hits[0]! + w.ms, note: new Set(hits).size > 1 ? 'ambiguous' : null };
}

// ——— Indtastning ———

export type Unit = 's' | 'ms' | 'us' | 'ns';
export const UNIT_MS: Record<Unit, number> = { s: 1000, ms: 1, us: 0.001, ns: 0.000001 };
export type InputKind = Unit | 'iso' | 'date' | 'http';

export type ParseResult =
  | { ok: true; kind: InputKind; ms: number; guessed: boolean; note: 'ambiguous' | null }
  | { ok: false; code: 'empty' | 'invalid' | 'gap' | 'range' };

/** Gæt enheden ud fra størrelsen: sekunder op til år 5138, derefter milli-, mikro- og nanosekunder. */
export function guessUnit(value: number): Unit {
  const a = Math.abs(value);
  return a < 1e11 ? 's' : a < 1e14 ? 'ms' : a < 1e17 ? 'us' : 'ns';
}

const MAX_MS = 8.64e15;
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

function validDate(y: number, mo: number, d: number, h: number, mi: number, s: number) {
  if (mo < 1 || mo > 12 || d < 1 || h > 23 || mi > 59 || s > 59) return false;
  const t = new Date(Date.UTC(2000, mo - 1, d));
  t.setUTCFullYear(y);
  return t.getUTCDate() === d;
}

/** "+01:00", "+0100", "+01" eller "Z" → forskydning i ms. */
function offsetMs(z: string): number {
  if (/^(Z|GMT|UTC)$/i.test(z)) return 0;
  const m = /^([+-])(\d{2}):?(\d{2})?$/.exec(z)!;
  return (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3] ?? 0)) * 60_000;
}

/** Tolker et tidsstempel eller en dato. Datoer uden tidszone læses i `timeZone`. */
export function parseTimeInput(text: string, timeZone: string, unit?: Unit): ParseResult {
  let t = text.trim();
  if (!t) return { ok: false, code: 'empty' };
  // Tal med mellemrum eller _ som tusindtalsskilletegn: "1 730 000 000".
  if (/^[-+]?[\d\s_]+(\.\d+)?$/.test(t)) t = t.replace(/[\s_]/g, '');
  // Tal (evt. med decimaler): sekunder, milli-, mikro- eller nanosekunder.
  if (/^[-+]?\d+(\.\d+)?$/.test(t)) {
    const value = Number(t);
    const u = unit ?? guessUnit(value);
    const ms = value * UNIT_MS[u];
    if (!Number.isFinite(ms) || Math.abs(ms) > MAX_MS) return { ok: false, code: 'range' };
    return { ok: true, kind: u, ms, guessed: !unit, note: null };
  }
  const zoned = (w: WallTime, kind: InputKind): ParseResult => {
    if (!validDate(w.year, w.month, w.day, w.hour, w.minute, w.second)) return { ok: false, code: 'invalid' };
    const r = zonedToEpoch(w, timeZone);
    if ('gap' in r) return { ok: false, code: 'gap' };
    return { ok: true, kind, ms: r.ms, guessed: true, note: r.note };
  };
  // ISO 8601: 2026-11-23, 2026-11-23T14:30, …:00.123Z, …+01:00
  let m = /^(-?\d{4,6})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:[.,](\d{1,9}))?)?)?\s*(Z|[+-]\d{2}(?::?\d{2})?)?$/i.exec(t);
  if (m) {
    const w: WallTime = {
      year: Number(m[1]),
      month: Number(m[2]),
      day: Number(m[3]),
      hour: Number(m[4] ?? 0),
      minute: Number(m[5] ?? 0),
      second: Number(m[6] ?? 0),
      ms: m[7] ? Number(`0.${m[7]}`) * 1000 : 0,
    };
    if (!m[8]) return zoned(w, 'iso');
    if (!validDate(w.year, w.month, w.day, w.hour, w.minute, w.second)) return { ok: false, code: 'invalid' };
    return { ok: true, kind: 'iso', ms: utcOf(w) + w.ms - offsetMs(m[8]), guessed: true, note: null };
  }
  // Dag først (dansk og britisk): 23.11.2026, 23/11/2026, 23-11-2026 [kl.] 14.30[.05] eller 14:30
  m = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})(?:[\sT,]+(?:kl\.?\s*)?(\d{1,2})[.:](\d{2})(?:[.:](\d{2}))?)?$/i.exec(t);
  if (m)
    return zoned(
      { year: Number(m[3]), month: Number(m[2]), day: Number(m[1]), hour: Number(m[4] ?? 0), minute: Number(m[5] ?? 0), second: Number(m[6] ?? 0), ms: 0 },
      'date',
    );
  // HTTP-dato / RFC 2822: "Mon, 23 Nov 2026 14:30:00 GMT"
  m = /^(?:[a-z]{3},?\s+)?(\d{1,2})\s+([a-z]{3})\s+(\d{4})\s+(\d{2}):(\d{2})(?::(\d{2}))?\s*(GMT|UTC|Z|[+-]\d{4})$/i.exec(t);
  if (m) {
    const month = MONTHS.indexOf(m[2]!.toLowerCase()) + 1;
    const w = { year: Number(m[3]), month, day: Number(m[1]), hour: Number(m[4]), minute: Number(m[5]), second: Number(m[6] ?? 0), ms: 0 };
    if (!month || !validDate(w.year, w.month, w.day, w.hour, w.minute, w.second)) return { ok: false, code: 'invalid' };
    return { ok: true, kind: 'http', ms: utcOf(w) - offsetMs(m[7]!), guessed: true, note: null };
  }
  return { ok: false, code: 'invalid' };
}

/** Uden for 32-bit-tidsstemplers område (efter 19. januar 2038 03:14:07 UTC eller før 13. december 1901). */
export function beyond32Bit(ms: number): boolean {
  const s = Math.floor(ms / 1000);
  return s > 2_147_483_647 || s < -2_147_483_648;
}

/** Alle tidszoner, browseren kender (eller en kort liste i ældre browsere). */
export function timeZones(): string[] {
  const intl = Intl as unknown as { supportedValuesOf?: (k: string) => string[] };
  const list = intl.supportedValuesOf?.('timeZone') ?? ['Europe/Copenhagen', 'Europe/London', 'America/New_York', 'Asia/Tokyo'];
  return list.includes('UTC') ? list : ['UTC', ...list];
}
