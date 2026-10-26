// Nummerserier for fakturaer og tilbud: fortløbende, valgfrit præfiks og startnummer, årstal som præfiks.
import type { Numbering } from './model';

/** Præfikset for en given dato: årstal + bindestreg, hvis det er valgt, ellers det faste præfiks. */
export function prefixFor(n: Numbering, isoDate: string): string {
  return n.yearPrefix ? `${isoDate.slice(0, 4)}-` : n.prefix;
}

/** Tælleren i et nummer med det givne præfiks, eller null hvis nummeret ikke hører til serien. */
function counterOf(number: string, prefix: string): number | null {
  if (!number.startsWith(prefix)) return null;
  const rest = number.slice(prefix.length);
  return /^\d+$/.test(rest) ? Number(rest) : null;
}

/**
 * Næste nummer i serien: højeste brugte tæller med samme præfiks + 1, mindst startnummeret. Med årstal som præfiks
 * starter et nyt år derfor forfra ved startnummeret.
 */
export function nextNumber(n: Numbering, used: string[], isoDate: string): string {
  const prefix = prefixFor(n, isoDate);
  const counters = used.map((u) => counterOf(u, prefix)).filter((c): c is number => c !== null);
  const next = Math.max(n.start, ...counters.map((c) => c + 1));
  return `${prefix}${String(next).padStart(Math.max(1, n.digits), '0')}`;
}

/** Om nummeret allerede er brugt af et andet dokument af samme slags (store/små bogstaver og mellemrum ignoreres). */
export function isDuplicate(number: string, used: string[]): boolean {
  const norm = (s: string) => s.trim().toLowerCase();
  return used.some((u) => norm(u) === norm(number));
}
