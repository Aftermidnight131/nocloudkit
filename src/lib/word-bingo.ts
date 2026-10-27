// Ord-bingo (ClassKit): plader med lærerens egne ord, gloser eller regnestykker. Ren logik uden DOM.
import { shuffle } from './random';
import { cardId, newSeries } from './bingo';

export const GRID_SIZES = [3, 4, 5] as const;
export type GridSize = (typeof GRID_SIZES)[number];
export const MIN_WORDS = 9;
export const MAX_WORDS = 100;
export const MAX_WORD_CARDS = 60;
export const FREE = '\u0000FREE';

export interface WordCard {
  id: string;
  /** Felter række for række; FREE er den fri midte. */
  cells: string[][];
}

/** Antal ord, en plade skal bruge. */
export function wordsPerCard(size: GridSize, freeCenter: boolean): number {
  return size * size - (size === 5 && freeCenter ? 1 : 0);
}

/** Binomialkoefficient, afskåret ved `cap` (vi skal kun vide, om der er "nok"). */
function choose(n: number, k: number, cap: number): number {
  if (k < 0 || k > n) return 0;
  let r = 1;
  for (let i = 1; i <= k; i++) {
    r = (r * (n - k + i)) / i;
    if (r >= cap) return cap;
  }
  return Math.round(r);
}

export type WordBingoIssue =
  /** For få ord til gitteret: kan ikke laves. */
  | { kind: 'tooFew'; need: number }
  /** Alle plader får de samme ord (kun rækkefølgen er forskellig): alle vinder samtidig på fuld plade. */
  | { kind: 'sameWords' }
  /** Ikke nok ord til, at hver plade får sit eget udvalg; nogle plader deler ord, men står i forskellig rækkefølge. */
  | { kind: 'sharedSets'; possible: number };

export function checkWords(words: readonly string[], size: GridSize, freeCenter: boolean, count: number): WordBingoIssue | null {
  const need = wordsPerCard(size, freeCenter);
  if (words.length < need) return { kind: 'tooFew', need };
  if (words.length === need && count > 1) return { kind: 'sameWords' };
  const possible = choose(words.length, need, count);
  if (possible < count) return { kind: 'sharedSets', possible };
  return null;
}

/**
 * `count` plader, ingen to ens. Er der ord nok, får hver plade sit eget udvalg af ord; ellers er rækkefølgen forskellig.
 * Kaster RangeError ved for få ord.
 */
export function makeWordCards(words: readonly string[], size: GridSize, freeCenter: boolean, count: number, series = newSeries()): WordCard[] {
  const need = wordsPerCard(size, freeCenter);
  if (words.length < need) throw new RangeError(`For få ord: ${words.length} < ${need}`);
  if (!Number.isInteger(count) || count < 1 || count > MAX_WORD_CARDS) throw new RangeError(`Antal plader: ${count}`);
  const uniqueSets = choose(words.length, need, count) >= count;
  const seenSets = new Set<string>();
  const seenCards = new Set<string>();
  const cards: WordCard[] = [];
  for (let attempts = 0; cards.length < count; attempts++) {
    // Træk ordenes pladser (indekser), så ens ord på listen tælles som forskellige felter.
    const picked = shuffle([...words.keys()]).slice(0, need);
    const setKey = [...picked].sort((a, b) => a - b).join(',');
    const cardKey = picked.join(',');
    if (seenCards.has(cardKey) || (uniqueSets && seenSets.has(setKey) && attempts < 10_000)) continue;
    seenSets.add(setKey);
    seenCards.add(cardKey);
    const flat = picked.map((i) => words[i]);
    if (size === 5 && freeCenter) flat.splice(12, 0, FREE);
    cards.push({ id: cardId(series, cards.length), cells: Array.from({ length: size }, (_, r) => flat.slice(r * size, r * size + size)) });
  }
  return cards;
}

/** Opråberens rækkefølge: alle ord i tilfældig rækkefølge (ens ord på listen kun én gang). */
export function wordCallOrder(words: readonly string[]): string[] {
  return shuffle([...new Set(words)]);
}
