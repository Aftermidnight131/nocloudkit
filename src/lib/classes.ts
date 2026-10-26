// Mine klasser: navnelister med et navn (fx "7.A"), som navnehjul, holdinddeler m.fl. bruger. Gemmes kun efter
// aktivt valg ("Gem som klasse") i localStorage på enheden og sendes aldrig nogen steder hen. Backup er én JSON-fil.

export const CLASSES_KEY = 'nocloudkit:classes';
export const BACKUP_FORMAT = 'nocloudkit-classes';
/** Højeste antal navne i én klasse (samme loft som navnehjulet). */
export const MAX_NAMES = 500;
const MAX_NAME_LENGTH = 100;
const MAX_CLASS_NAME_LENGTH = 60;

export interface SavedClass {
  id: string;
  name: string;
  names: string[];
  updatedAt: string;
}

export interface ClassStore {
  version: 1;
  classes: SavedClass[];
  /** Sidst valgte klasse (id), så vælgeren husker den. */
  selected: string | null;
}

export const EMPTY_STORE: ClassStore = { version: 1, classes: [], selected: null };

/** Én linje pr. navn; tomme linjer og mellemrum i enderne fjernes. Tabulatorer (indsat fra regneark) bliver til linjer. */
export function parseNames(text: string): string[] {
  return text
    .split(/[\r\n\t]+/)
    .map((s) => s.trim().replace(/\s+/g, ' '))
    .filter(Boolean);
}

/** Navne, der står mere end én gang (uden hensyn til store/små bogstaver), i den rækkefølge de først optræder. */
export function duplicateNames(names: readonly string[]): string[] {
  const seen = new Map<string, number>();
  for (const n of names) seen.set(n.toLocaleLowerCase(), (seen.get(n.toLocaleLowerCase()) ?? 0) + 1);
  const out: string[] = [];
  for (const n of names) if (seen.get(n.toLocaleLowerCase())! > 1 && !out.some((o) => o.toLocaleLowerCase() === n.toLocaleLowerCase())) out.push(n);
  return out;
}

const sortByName = (classes: SavedClass[]) => [...classes].sort((a, b) => a.name.localeCompare(b.name, 'da', { numeric: true }));

function cleanClass(value: unknown): SavedClass | null {
  if (!value || typeof value !== 'object') return null;
  const c = value as Record<string, unknown>;
  if (typeof c.name !== 'string' || !c.name.trim() || !Array.isArray(c.names)) return null;
  const names = c.names
    .filter((n): n is string => typeof n === 'string')
    .map((n) => n.trim().slice(0, MAX_NAME_LENGTH))
    .filter(Boolean)
    .slice(0, MAX_NAMES);
  return {
    id: typeof c.id === 'string' && c.id ? c.id : newId(),
    name: c.name.trim().slice(0, MAX_CLASS_NAME_LENGTH),
    names,
    updatedAt: typeof c.updatedAt === 'string' ? c.updatedAt : new Date().toISOString(),
  };
}

function newId(): string {
  return crypto.randomUUID();
}

/** Læser lageret. Ødelagte data giver et tomt lager (de overskrives først, når brugeren gemmer). */
export function parseStore(raw: string | null): ClassStore {
  if (!raw) return { ...EMPTY_STORE, classes: [] };
  try {
    const data = JSON.parse(raw) as Partial<ClassStore>;
    const classes = Array.isArray(data.classes) ? data.classes.map(cleanClass).filter((c): c is SavedClass => !!c) : [];
    const selected = typeof data.selected === 'string' && classes.some((c) => c.id === data.selected) ? data.selected : null;
    return { version: 1, classes: sortByName(classes), selected };
  } catch {
    return { ...EMPTY_STORE, classes: [] };
  }
}

/** Gemmer en klasse. Findes der allerede en med samme navn (uden hensyn til store/små bogstaver), opdateres den. */
export function upsertClass(store: ClassStore, name: string, names: readonly string[]): { store: ClassStore; saved: SavedClass; updated: boolean } {
  const clean = cleanClass({ name, names })!;
  const existing = store.classes.find((c) => c.name.toLocaleLowerCase() === clean.name.toLocaleLowerCase());
  const saved: SavedClass = { ...clean, id: existing?.id ?? clean.id };
  const classes = sortByName([...store.classes.filter((c) => c.id !== saved.id), saved]);
  return { store: { ...store, classes, selected: saved.id }, saved, updated: !!existing };
}

export function removeClass(store: ClassStore, id: string): ClassStore {
  return { ...store, classes: store.classes.filter((c) => c.id !== id), selected: store.selected === id ? null : store.selected };
}

export function buildBackup(store: ClassStore, now = new Date()): string {
  return JSON.stringify({ format: BACKUP_FORMAT, version: 1, createdAt: now.toISOString(), classes: store.classes }, null, 2);
}

export class BackupError extends Error {}

/**
 * Indlæser en backup oven i det, der er gemt: klasser med samme navn erstattes, andre beholdes. Intet slettes.
 * Kaster BackupError ved en fil, der ikke er en klasse-backup.
 */
export function mergeBackup(store: ClassStore, text: string): { store: ClassStore; count: number } {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new BackupError('not-json');
  }
  const d = data as { format?: unknown; classes?: unknown };
  if (!d || d.format !== BACKUP_FORMAT || !Array.isArray(d.classes)) throw new BackupError('wrong-format');
  let next = store;
  let count = 0;
  for (const raw of d.classes) {
    const c = cleanClass(raw);
    if (!c) continue;
    next = upsertClass(next, c.name, c.names).store;
    count++;
  }
  return { store: { ...next, selected: store.selected }, count };
}
