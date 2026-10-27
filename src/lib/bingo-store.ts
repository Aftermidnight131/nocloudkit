// Lager til bankoplader og ord-bingo: de seneste sæt plader (til pladetjek) og opråberens runde, så en genindlæsning
// midt i spillet ikke mister de trukne tal. Ingen personoplysninger; kun på enheden (localStorage).

const MAX_BATCHES = 5;

export interface Round<T> {
  /** Hele rækkefølgen, trukket på forhånd (random.ts). */
  order: T[];
  /** Antal kaldt indtil nu. */
  called: number;
}

function readJson<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') as T | null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Blokeret eller fyldt lager: spillet virker stadig, så længe siden er åben.
  }
}

/** De seneste sæt (nyeste først). `T` er et sæt plader med et `series`-bogstav. */
export function loadBatches<T extends { series: string }>(key: string): T[] {
  const list = readJson<T[]>(key);
  return Array.isArray(list) ? list.filter((b) => b && typeof b.series === 'string') : [];
}

/** Gemmer et nyt sæt forrest; et ældre sæt med samme bogstav erstattes. */
export function saveBatch<T extends { series: string }>(key: string, batch: T): void {
  writeJson(key, [batch, ...loadBatches<T>(key).filter((b) => b.series !== batch.series)].slice(0, MAX_BATCHES));
}

export function loadRound<T>(key: string): Round<T> | null {
  const r = readJson<Round<T>>(key);
  return r && Array.isArray(r.order) && Number.isInteger(r.called) && r.called >= 0 && r.called <= r.order.length ? r : null;
}

export function saveRound<T>(key: string, round: Round<T> | null): void {
  writeJson(key, round);
}
