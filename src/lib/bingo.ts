// Bankoplader (ClassKit): dansk banko med 90 tal og amerikansk bingo med 75 tal, opråber og pladetjek.
// Al tilfældighed går gennem random.ts. Ren logik uden DOM.
import { randomInt, shuffle, uniqueInts } from './random';

export type BingoKind = 'banko' | 'bingo75';

/** En plade: rækker af felter; null er et tomt felt (banko) eller den fri midte (bingo 75). */
export interface Card {
  id: string;
  kind: BingoKind;
  rows: (number | null)[][];
}

export const MAX_CARDS = 500;

// ---------- Dansk banko: 3 × 9, 15 tal, 5 pr. række, mindst ét pr. kolonne, stigende nedad ----------

/** Tallene i kolonne c: 1–9, 10–19 … 70–79, 80–90. */
export function bankoColumnRange(c: number): [number, number] {
  if (c === 0) return [1, 9];
  if (c === 8) return [80, 90];
  return [c * 10, c * 10 + 9];
}

/** Hvor mange tal hver kolonne får (1–3, i alt 15). */
function bankoColumnCounts(): number[] {
  const counts = new Array(9).fill(1);
  for (let extra = 0; extra < 6; ) {
    const c = randomInt(9);
    if (counts[c] < 3) {
      counts[c]++;
      extra++;
    }
  }
  return counts;
}

/** Hvilke rækker hver kolonne bruger, så hver række får præcis 5 tal. */
function bankoLayout(counts: number[]): boolean[][] | null {
  const rowsLeft = [5, 5, 5];
  const layout = Array.from({ length: 3 }, () => new Array(9).fill(false));
  // Kolonner med flest tal først; ellers tilfældig rækkefølge.
  const order = shuffle([...counts.keys()]).sort((a, b) => counts[b] - counts[a]);
  for (const c of order) {
    // Rækker med mest plads tilbage først (tilfældigt blandt lige gode).
    const rows = shuffle([0, 1, 2])
      .filter((r) => rowsLeft[r] > 0)
      .sort((a, b) => rowsLeft[b] - rowsLeft[a])
      .slice(0, counts[c]);
    if (rows.length < counts[c]) return null;
    for (const r of rows) {
      layout[r][c] = true;
      rowsLeft[r]--;
    }
  }
  return rowsLeft.every((n) => n === 0) ? layout : null;
}

export function makeBankoRows(): (number | null)[][] {
  for (;;) {
    const counts = bankoColumnCounts();
    const layout = bankoLayout(counts);
    if (!layout) continue;
    const rows: (number | null)[][] = Array.from({ length: 3 }, () => new Array(9).fill(null));
    for (let c = 0; c < 9; c++) {
      const [min, max] = bankoColumnRange(c);
      const numbers = uniqueInts(min, max, counts[c]).sort((a, b) => a - b);
      let i = 0;
      for (let r = 0; r < 3; r++) if (layout[r][c]) rows[r][c] = numbers[i++];
    }
    return rows;
  }
}

// ---------- Bingo 75: 5 × 5, B 1–15, I 16–30, N 31–45 (fri midte), G 46–60, O 61–75 ----------

export const BINGO_LETTERS = ['B', 'I', 'N', 'G', 'O'] as const;

export function bingoLetter(n: number): string {
  return BINGO_LETTERS[Math.min(4, Math.floor((n - 1) / 15))];
}

export function makeBingo75Rows(): (number | null)[][] {
  const columns = BINGO_LETTERS.map((_, c) => uniqueInts(c * 15 + 1, c * 15 + 15, 5));
  return Array.from({ length: 5 }, (_, r) => columns.map((col, c) => (r === 2 && c === 2 ? null : col[r])));
}

// ---------- Plader i et sæt ----------

const cardKey = (rows: (number | null)[][]) => rows.map((r) => r.map((n) => n ?? '-').join(',')).join('|');

/** Sættets bogstav: tilfældigt (uden I og O, der ligner 1 og 0), så plader fra to sæt ikke forveksles. */
export function newSeries(): string {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  return letters[randomInt(letters.length)];
}

export function cardId(series: string, index: number): string {
  return `${series}-${String(index + 1).padStart(3, '0')}`;
}

/** `count` plader, ingen to ens, med id'er `A-001` … */
export function makeCards(kind: BingoKind, count: number, series = newSeries()): Card[] {
  if (!Number.isInteger(count) || count < 1 || count > MAX_CARDS) throw new RangeError(`Antal plader: ${count}`);
  const seen = new Set<string>();
  const cards: Card[] = [];
  while (cards.length < count) {
    const rows = kind === 'banko' ? makeBankoRows() : makeBingo75Rows();
    const key = cardKey(rows);
    if (seen.has(key)) continue;
    seen.add(key);
    cards.push({ id: cardId(series, cards.length), kind, rows });
  }
  return cards;
}

// ---------- Opråber og pladetjek ----------

export const MAX_NUMBER: Record<BingoKind, number> = { banko: 90, bingo75: 75 };

/** Opråberen: alle tal i tilfældig rækkefølge; næste tal er det næste i listen (ingen gentagelser). */
export function callOrder(kind: BingoKind): number[] {
  return shuffle(Array.from({ length: MAX_NUMBER[kind] }, (_, i) => i + 1));
}

export interface CheckResult {
  /** Antal hele rækker (banko: vandrette rækker; bingo 75: rækker, kolonner og diagonaler). */
  lines: number;
  full: boolean;
  /** Pladens tal, der mangler. */
  missing: number[];
}

export function checkCard(card: Card, drawn: ReadonlySet<number>): CheckResult {
  const hit = (n: number | null) => n === null || drawn.has(n);
  const missing = card.rows.flat().filter((n): n is number => n !== null && !drawn.has(n));
  let lines: number;
  if (card.kind === 'banko') {
    lines = card.rows.filter((row) => row.every(hit)).length;
  } else {
    const size = card.rows.length;
    const rows = card.rows.filter((row) => row.every(hit)).length;
    const cols = Array.from({ length: size }, (_, c) => card.rows.every((row) => hit(row[c]))).filter(Boolean).length;
    const diag1 = card.rows.every((row, i) => hit(row[i])) ? 1 : 0;
    const diag2 = card.rows.every((row, i) => hit(row[size - 1 - i])) ? 1 : 0;
    lines = rows + cols + diag1 + diag2;
  }
  return { lines, full: missing.length === 0, missing };
}

/** Finder en plade ud fra id'et (store/små bogstaver, mellemrum og manglende nuller er ligegyldige: "a17" = "A-017"). */
export function findCard<T extends { id: string }>(cards: readonly T[], query: string): T | null {
  const m = /^\s*([a-z])\s*-?\s*0*(\d{1,3})\s*$/i.exec(query);
  if (!m) return null;
  const id = cardId(m[1].toUpperCase(), Number(m[2]) - 1);
  return cards.find((c) => c.id === id) ?? null;
}
