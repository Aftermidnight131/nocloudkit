// Tilfældigt tal (ClassKit): læsning og tjek af felterne, og selve trækningen med random.ts.
import { randomInt, randomIntBetween, uniqueInts } from './random';

export const LIMIT = 1_000_000_000;
export const MAX_COUNT = 1000;

export interface DrawInput {
  from: number;
  to: number;
  count: number;
  unique: boolean;
  sort: boolean;
}

export type DrawError =
  | { kind: 'notInteger'; field: 'from' | 'to' | 'count' }
  | { kind: 'range' }
  | { kind: 'order' }
  | { kind: 'count' }
  | { kind: 'tooFewUnique'; size: number };

/**
 * Et helt tal som tekst: valgfrit fortegn (også −), og tusindtalsadskiller efter sproget (punktum på dansk, komma på
 * engelsk) eller mellemrum. Decimaler afvises. Returnerer null, hvis teksten ikke er et helt tal.
 */
export function parseInteger(text: string, lang: string): number | null {
  const sep = lang === 'da' ? '.' : ',';
  let s = text.trim().replace(/[\s  ]/g, '').replace(/^[−–]/, '-');
  if (s.includes(sep)) {
    // Tusindtalsadskiller kun i grupper af tre cifre.
    if (!/^[-+]?\d{1,3}(\.\d{3})+$|^[-+]?\d{1,3}(,\d{3})+$/.test(s)) return null;
    s = s.split(sep).join('');
  }
  if (!/^[-+]?\d+$/.test(s)) return null;
  const n = Number(s);
  return Number.isSafeInteger(n) ? n : null;
}

/** Tjekker felterne. Returnerer den første fejl eller null. */
export function validate(input: DrawInput): DrawError | null {
  const { from, to, count, unique } = input;
  if (Math.abs(from) > LIMIT || Math.abs(to) > LIMIT) return { kind: 'range' };
  if (from > to) return { kind: 'order' };
  if (!Number.isInteger(count) || count < 1 || count > MAX_COUNT) return { kind: 'count' };
  const size = to - from + 1;
  if (unique && count > size) return { kind: 'tooFewUnique', size };
  return null;
}

/** Trækker tallene. Kaster RangeError ved ugyldigt input (tjek med validate først). */
export function drawNumbers(input: DrawInput): number[] {
  const error = validate(input);
  if (error) throw new RangeError(error.kind);
  const { from, to, count, unique, sort } = input;
  const out = unique ? uniqueInts(from, to, count) : Array.from({ length: count }, () => randomIntBetween(from, to));
  return sort ? out.sort((a, b) => a - b) : out;
}

/**
 * "Træk ét ad gangen": ét nyt tal mellem from og to, som ikke er trukket før (lotteri, oplæsning). null, når alle tal i
 * intervallet er trukket. Små intervaller trækkes fra listen over de resterende; store med omtræk (få er trukket).
 */
export function drawNext(from: number, to: number, drawn: readonly number[]): number | null {
  const size = to - from + 1;
  const taken = new Set(drawn.filter((n) => n >= from && n <= to));
  if (taken.size >= size) return null;
  if (size <= 100_000) {
    const left: number[] = [];
    for (let n = from; n <= to; n++) if (!taken.has(n)) left.push(n);
    return left[randomInt(left.length)];
  }
  for (;;) {
    const n = randomIntBetween(from, to);
    if (!taken.has(n)) return n;
  }
}
