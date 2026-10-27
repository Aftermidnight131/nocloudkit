// Fælles tilfældighed for ClassKit (navnehjul, tilfældigt tal, holdinddeler m.fl.). Altid crypto.getRandomValues og
// rejection sampling, så alle udfald er lige sandsynlige (ingen skævhed fra `% n`). Kilden kan skiftes i unit-tests.

/** Fylder et Uint32Array med tilfældige tal. */
export type RandomSource = (buffer: Uint32Array) => void;

const cryptoSource: RandomSource = (buffer) => {
  crypto.getRandomValues(buffer);
};

let source: RandomSource = cryptoSource;

/** Kun til unit-tests: en forudsigelig kilde. `null` vender tilbage til crypto. */
export function setRandomSourceForTests(next: RandomSource | null): void {
  source = next ?? cryptoSource;
}

const RANGE = 2 ** 32;
const word = new Uint32Array(1);
/** crypto-tal hentes i portioner; ét kald pr. tal er langsomt, når der laves hundredvis af plader. */
const pool = new Uint32Array(256);
let poolIndex = pool.length;

function nextUint32(): number {
  if (source !== cryptoSource) {
    source(word);
    return word[0];
  }
  if (poolIndex === pool.length) {
    crypto.getRandomValues(pool);
    poolIndex = 0;
  }
  return pool[poolIndex++];
}

/** Største antal udfald, randomInt kan håndtere (2^32). */
export const MAX_OUTCOMES = RANGE;

/** Et heltal i [0, n) med lige stor sandsynlighed for hvert udfald. */
export function randomInt(n: number): number {
  if (!Number.isInteger(n) || n < 1 || n > RANGE) throw new RangeError(`Ugyldigt antal udfald: ${n}`);
  // Tal over det største multiplum af n kasseres; ellers ville de laveste udfald komme oftere.
  const limit = RANGE - (RANGE % n);
  for (;;) {
    const x = nextUint32();
    if (x < limit) return x % n;
  }
}

/** Et heltal mellem `min` og `max`, begge inklusive. */
export function randomIntBetween(min: number, max: number): number {
  if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min > max) throw new RangeError(`Ugyldigt interval: ${min}–${max}`);
  return min + randomInt(max - min + 1);
}

/** Ny, blandet kopi (Fisher–Yates). */
export function shuffle<T>(items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Ét tilfældigt element. */
export function pick<T>(items: readonly T[]): T {
  if (items.length === 0) throw new RangeError('Tom liste');
  return items[randomInt(items.length)];
}

/** Grænse for, hvornår hele intervallet lægges i en liste (delvis Fisher–Yates) i stedet for at trække med et sæt. */
const DENSE_LIMIT = 100_000;

/**
 * `count` forskellige heltal mellem `min` og `max` (inklusive) i tilfældig rækkefølge. Kaster en RangeError, hvis
 * intervallet har færre tal end `count`. Fryser ikke ved store intervaller: over DENSE_LIMIT trækkes med et sæt, og
 * gentagelser kasseres (få, så længe `count` er lille i forhold til intervallet – i værktøjet højst 1.000).
 */
export function uniqueInts(min: number, max: number, count: number): number[] {
  if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min > max) throw new RangeError(`Ugyldigt interval: ${min}–${max}`);
  const size = max - min + 1;
  if (!Number.isInteger(count) || count < 0 || count > size) throw new RangeError(`Kan ikke trække ${count} forskellige tal fra ${size}`);
  if (size <= DENSE_LIMIT) {
    // Delvis Fisher–Yates over hele intervallet.
    const all = Array.from({ length: size }, (_, i) => min + i);
    for (let i = 0; i < count; i++) {
      const j = i + randomInt(size - i);
      [all[i], all[j]] = [all[j], all[i]];
    }
    return all.slice(0, count);
  }
  const seen = new Set<number>();
  const out: number[] = [];
  while (out.length < count) {
    const v = min + randomInt(size);
    if (seen.has(v)) continue;
    seen.add(v);
    out.push(v);
  }
  return out;
}
