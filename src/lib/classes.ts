// Mine klasser: navnelister med et navn (fx "7.A"), som navnehjul, holdinddeler m.fl. bruger, og ordlister til
// ord-bingo (kind: 'list') i samme lager og backup. Gemmes kun efter
// aktivt valg ("Gem som klasse") i localStorage på enheden og sendes aldrig nogen steder hen. Backup er én JSON-fil.

export const CLASSES_KEY = 'offsky:classes';
export const BACKUP_FORMAT = 'offsky-classes';
/** Formatnavnet fra før navneskiftet; import tager stadig imod det, så backups lavet under test kan læses. */
export const LEGACY_BACKUP_FORMAT = 'nocloudkit-classes';
/** Højeste antal navne i én klasse (samme loft som navnehjulet). */
export const MAX_NAMES = 500;
const MAX_NAME_LENGTH = 100;
const MAX_CLASS_NAME_LENGTH = 60;

/** En klasse (elevnavne) eller en ordliste (ord-bingo). */
export type ListKind = 'class' | 'list';

export interface SavedClass {
  id: string;
  /** Udeladt = klasse. */
  kind?: 'list';
  name: string;
  names: string[];
  updatedAt: string;
}

export interface ClassStore {
  version: 1;
  classes: SavedClass[];
  /** Sidst valgte klasse (id), så vælgeren husker den. */
  selected: string | null;
  /** Sidst valgte ordliste (id). */
  selectedList?: string | null;
}

export const EMPTY_STORE: ClassStore = { version: 1, classes: [], selected: null };

export const kindOf = (c: SavedClass): ListKind => (c.kind === 'list' ? 'list' : 'class');
const selectedKey = (kind: ListKind) => (kind === 'list' ? 'selectedList' : 'selected');

/** Den sidst valgte klasse eller liste af den givne slags. */
export function selectedOf(store: ClassStore, kind: ListKind): string | null {
  return store[selectedKey(kind)] ?? null;
}

export function withSelected(store: ClassStore, kind: ListKind, id: string | null): ClassStore {
  return { ...store, [selectedKey(kind)]: id };
}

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
    ...(c.kind === 'list' ? { kind: 'list' as const } : {}),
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
    const valid = (id: unknown, kind: ListKind) => (typeof id === 'string' && classes.some((c) => c.id === id && kindOf(c) === kind) ? id : null);
    const out: ClassStore = { version: 1, classes: sortByName(classes), selected: valid(data.selected, 'class') };
    const selectedList = valid(data.selectedList, 'list');
    return selectedList ? { ...out, selectedList } : out;
  } catch {
    return { ...EMPTY_STORE, classes: [] };
  }
}

/**
 * Gemmer en klasse eller ordliste. Findes der allerede en af samme slags med samme navn (uden hensyn til store/små
 * bogstaver), opdateres den.
 */
export function upsertClass(store: ClassStore, name: string, names: readonly string[], kind: ListKind = 'class'): { store: ClassStore; saved: SavedClass; updated: boolean } {
  const clean = cleanClass({ name, names, kind })!;
  const existing = store.classes.find((c) => kindOf(c) === kind && c.name.toLocaleLowerCase() === clean.name.toLocaleLowerCase());
  const saved: SavedClass = { ...clean, id: existing?.id ?? clean.id };
  const classes = sortByName([...store.classes.filter((c) => c.id !== saved.id), saved]);
  return { store: withSelected({ ...store, classes }, kind, saved.id), saved, updated: !!existing };
}

export function removeClass(store: ClassStore, id: string): ClassStore {
  let next: ClassStore = { ...store, classes: store.classes.filter((c) => c.id !== id) };
  for (const kind of ['class', 'list'] as const) if (selectedOf(store, kind) === id) next = withSelected(next, kind, null);
  return next;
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
  if (!d || (d.format !== BACKUP_FORMAT && d.format !== LEGACY_BACKUP_FORMAT) || !Array.isArray(d.classes)) throw new BackupError('wrong-format');
  let next = store;
  let count = 0;
  for (const raw of d.classes) {
    const c = cleanClass(raw);
    if (!c) continue;
    next = upsertClass(next, c.name, c.names, kindOf(c)).store;
    count++;
  }
  return { store: withSelected(withSelected(next, 'class', store.selected), 'list', store.selectedList ?? null), count };
}
