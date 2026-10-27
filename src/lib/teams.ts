// Holdinddeler (ClassKit): fordeler navne på hold, så holdene højst afviger med én, og overholder regler om, hvem der
// skal eller ikke må være sammen. Løses med tilfældig fordeling og genforsøg (random.ts). Kan reglerne ikke opfyldes,
// findes de regler, der støder sammen – aldrig en stille fejl.
import { shuffle, randomInt } from './random';

export type RuleKind = 'together' | 'apart';

export interface Rule {
  kind: RuleKind;
  a: string;
  b: string;
}

export type TeamMode = { kind: 'teams'; count: number } | { kind: 'size'; size: number };

export type TeamsResult =
  | { ok: true; teams: string[][] }
  | { ok: false; reason: 'tooFewPeople' | 'tooManyTeams' | 'unknownName' | 'duplicateNames' | 'conflict'; rules: Rule[]; names?: string[] };

export const MAX_PEOPLE = 500;
const ATTEMPTS = 400;

/** Antal hold. "Personer pr. hold" runder ned, så intet hold bliver mindre end ønsket (10 personer à 3 → 3, 3, 4). */
export function teamCount(people: number, mode: TeamMode): number {
  if (mode.kind === 'teams') return mode.count;
  return Math.max(1, Math.floor(people / mode.size));
}

/** Holdstørrelserne: højst én i forskel, de største først. */
export function teamSizes(people: number, teams: number): number[] {
  const base = Math.floor(people / teams);
  const extra = people % teams;
  return Array.from({ length: teams }, (_, i) => base + (i < extra ? 1 : 0));
}

/** Union-find over personer (indekser). */
function clustersOf(n: number, together: [number, number][]): number[][] {
  const parent = Array.from({ length: n }, (_, i) => i);
  const find = (x: number): number => (parent[x] === x ? x : (parent[x] = find(parent[x])));
  for (const [a, b] of together) parent[find(a)] = find(b);
  const groups = new Map<number, number[]>();
  for (let i = 0; i < n; i++) {
    const r = find(i);
    groups.set(r, [...(groups.get(r) ?? []), i]);
  }
  return [...groups.values()];
}

/**
 * Forsøger at fordele `n` personer på `k` hold med reglerne (indekser). Returnerer holdene som lister af indekser
 * eller null, hvis det ikke lykkedes på `attempts` forsøg.
 */
function solve(n: number, k: number, together: [number, number][], apart: [number, number][], attempts = ATTEMPTS): number[][] | null {
  const max = Math.ceil(n / k);
  const min = Math.floor(n / k);
  const clusters = clustersOf(n, together);
  if (clusters.some((c) => c.length > max)) return null;
  const clusterOf = new Array<number>(n);
  clusters.forEach((c, i) => c.forEach((p) => (clusterOf[p] = i)));
  const enemies = clusters.map(() => new Set<number>());
  for (const [a, b] of apart) {
    const ca = clusterOf[a];
    const cb = clusterOf[b];
    if (ca === cb) return null;
    enemies[ca].add(cb);
    enemies[cb].add(ca);
  }
  for (let attempt = 0; attempt < attempts; attempt++) {
    // Store grupper og grupper med mange "ikke sammen" først; ellers tilfældig rækkefølge.
    const order = shuffle(clusters.map((_, i) => i)).sort((x, y) => clusters[y].length - clusters[x].length || enemies[y].size - enemies[x].size);
    const teamOf = new Array<number>(clusters.length).fill(-1);
    const sizes = new Array<number>(k).fill(0);
    let failed = false;
    for (const c of order) {
      const len = clusters[c].length;
      const fits: number[] = [];
      for (let t = 0; t < k; t++) {
        if (sizes[t] + len > max) continue;
        let clash = false;
        for (const e of enemies[c]) if (teamOf[e] === t) clash = true;
        if (!clash) fits.push(t);
      }
      if (!fits.length) {
        failed = true;
        break;
      }
      // Hvert andet forsøg fylder de mindste hold først (holder størrelserne lige); de andre vælger frit blandt de
      // mulige hold. Uden de frie forsøg findes nogle gyldige fordelinger aldrig.
      const smallest = Math.min(...fits.map((t) => sizes[t]));
      const candidates = attempt % 2 === 0 ? fits.filter((t) => sizes[t] === smallest) : fits;
      const t = candidates[randomInt(candidates.length)];
      teamOf[c] = t;
      sizes[t] += len;
    }
    if (failed || sizes.some((s) => s < min)) continue;
    const teams: number[][] = Array.from({ length: k }, () => []);
    clusters.forEach((members, c) => teams[teamOf[c]].push(...members));
    // Tilfældig rækkefølge inden for holdene og mellem dem.
    return shuffle(teams.map((t) => shuffle(t)));
  }
  return null;
}

/**
 * Fordeler navnene. Reglerne bruger navne; navnene skal derfor være entydige, når der er regler.
 */
export function makeTeams(names: readonly string[], mode: TeamMode, rules: readonly Rule[] = []): TeamsResult {
  const n = names.length;
  if (n < 2) return { ok: false, reason: 'tooFewPeople', rules: [] };
  const k = teamCount(n, mode);
  if (k < 1 || k > n) return { ok: false, reason: 'tooManyTeams', rules: [] };
  const index = new Map<string, number>();
  const dupes = new Set<string>();
  names.forEach((name, i) => {
    const key = name.toLocaleLowerCase();
    if (index.has(key)) dupes.add(name);
    index.set(key, i);
  });
  const used = rules.filter((r) => r.a.toLocaleLowerCase() !== r.b.toLocaleLowerCase());
  if (used.length) {
    const unknown = used.filter((r) => !index.has(r.a.toLocaleLowerCase()) || !index.has(r.b.toLocaleLowerCase()));
    if (unknown.length) return { ok: false, reason: 'unknownName', rules: unknown };
    const ruleDupes = [...dupes].filter((d) => used.some((r) => [r.a, r.b].some((x) => x.toLocaleLowerCase() === d.toLocaleLowerCase())));
    if (ruleDupes.length) return { ok: false, reason: 'duplicateNames', rules: [], names: ruleDupes };
  }
  const toPairs = (kind: RuleKind, list: readonly Rule[]) =>
    list.filter((r) => r.kind === kind).map((r) => [index.get(r.a.toLocaleLowerCase())!, index.get(r.b.toLocaleLowerCase())!] as [number, number]);
  const run = (list: readonly Rule[], attempts?: number) => solve(n, k, toPairs('together', list), toPairs('apart', list), attempts);
  const result = run(used);
  if (result) return { ok: true, teams: result.map((t) => t.map((i) => names[i])) };
  return { ok: false, reason: 'conflict', rules: conflictingRules(used, run) };
}

/**
 * Finder en mindste mængde regler, der stadig ikke kan opfyldes: hver regel prøves fjernet, og kan resten stadig
 * ikke opfyldes, er reglen ikke en del af konflikten.
 */
function conflictingRules(rules: readonly Rule[], run: (list: readonly Rule[], attempts?: number) => number[][] | null): Rule[] {
  let core = [...rules];
  for (const rule of rules) {
    const without = core.filter((r) => r !== rule);
    if (!run(without, 150)) core = without;
  }
  return core;
}

/** Holdnavne: numre eller farver (farverne bruges, så længe der er nok af dem). */
export function teamNames(count: number, style: 'numbers' | 'colors', labels: { team: string; colors: readonly string[] }): string[] {
  if (style === 'colors' && count <= labels.colors.length) return labels.colors.slice(0, count);
  return Array.from({ length: count }, (_, i) => labels.team.replace('{n}', String(i + 1)));
}
