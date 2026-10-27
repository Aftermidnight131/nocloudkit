// Klientlogik for ClassPicker.astro (Mine klasser). Værktøjet giver adgang til sit navnefelt via `getNames`/`setNames`.
import { fmt } from '../i18n/format';
import { download } from './browser';
import { canSaveMore } from './pro';
import {
  BackupError,
  CLASSES_KEY,
  buildBackup,
  kindOf,
  mergeBackup,
  parseStore,
  removeClass,
  selectedOf,
  upsertClass,
  withSelected,
  type ClassStore,
  type ListKind,
  type SavedClass,
} from './classes';

interface Strings {
  noClass: string;
  saved: string;
  updated: string;
  deleteClass: string;
  deleteClassConfirm: string;
  deleted: string;
  backupLoaded: string;
  backupError: string;
  backupFileBase: string;
  deleteAll: string;
  deleteAllConfirm: string;
  allDeleted: string;
  noneSaved: string;
  savedCount: string;
  nameMissing: string;
  namesMissing: string;
  classesLimit: string;
  limit: number;
  kind: ListKind;
}

export interface ClassPickerOptions {
  getNames(): string[];
  /** Kaldes, når en klasse vælges (også den sidst valgte ved opstart). */
  setNames(names: string[]): void;
}

export interface ClassPicker {
  /** Den valgte klasse ved opstart (sidst valgte), hvis der er en. */
  readonly initial: SavedClass | null;
}

function readStorage(): { store: ClassStore; available: boolean } {
  try {
    const raw = localStorage.getItem(CLASSES_KEY);
    // Tjek, at der også kan skrives (Safari i privat tilstand m.fl. kan læse, men ikke skrive).
    localStorage.setItem(`${CLASSES_KEY}:test`, '1');
    localStorage.removeItem(`${CLASSES_KEY}:test`);
    return { store: parseStore(raw), available: true };
  } catch {
    return { store: parseStore(null), available: false };
  }
}

export function initClassPicker(root: HTMLElement, options: ClassPickerOptions): ClassPicker {
  const t = JSON.parse(root.dataset.strings ?? '{}') as Strings;
  const $ = <T extends Element>(sel: string) => root.querySelector<T>(sel)!;
  const select = $<HTMLSelectElement>('[data-class-select]');
  const saveOpen = $<HTMLButtonElement>('[data-class-save-open]');
  const deleteButton = $<HTMLButtonElement>('[data-class-delete]');
  const saveForm = $<HTMLElement>('[data-class-save-form]');
  const nameInput = $<HTMLInputElement>('[data-class-name]');
  const note = $<HTMLElement>('[data-class-note]');
  const countEl = $<HTMLElement>('[data-class-count]');
  const deleteAll = $<HTMLButtonElement>('[data-class-delete-all]');
  const backupFile = $<HTMLInputElement>('[data-class-backup-file]');

  let { store, available } = readStorage();
  if (!available) {
    $<HTMLElement>('[data-class-blocked]').hidden = false;
    saveOpen.disabled = true;
    $<HTMLButtonElement>('[data-class-backup]').disabled = true;
    backupFile.disabled = true;
    deleteAll.disabled = true;
  }

  function persist() {
    try {
      if (store.classes.length) localStorage.setItem(CLASSES_KEY, JSON.stringify(store));
      else localStorage.removeItem(CLASSES_KEY);
    } catch {
      // Blokeret undervejs: beskeden vises allerede ved opstart, ellers sker intet.
    }
  }

  function say(text: string) {
    note.textContent = text;
    note.hidden = false;
  }

  // Klasser (elevnavne) eller ordlister (ord-bingo); begge ligger i samme lager og backup.
  const kind: ListKind = t.kind ?? 'class';
  const mine = () => store.classes.filter((c) => kindOf(c) === kind);

  function current(): SavedClass | null {
    return mine().find((c) => c.id === select.value) ?? null;
  }

  function render() {
    const selected = selectedOf(store, kind);
    select.replaceChildren(new Option(t.noClass, ''), ...mine().map((c) => new Option(`${c.name} (${c.names.length})`, c.id)));
    select.value = selected ?? '';
    deleteButton.hidden = !current();
    disarm(deleteButton, t.deleteClass);
    disarm(deleteAll, t.deleteAll);
    // Antallet tæller alt i lageret, fordi backup og "Slet alle" gælder både klasser og ordlister.
    countEl.textContent = store.classes.length ? fmt(t.savedCount, { n: store.classes.length }) : t.noneSaved;
  }

  // To-trins knapper til sletning: første klik beder om bekræftelse, andet klik sletter. Nulstilles efter 6 s.
  const timers = new WeakMap<HTMLButtonElement, number>();
  function arm(button: HTMLButtonElement, text: string) {
    button.dataset.armed = 'true';
    button.textContent = text;
    clearTimeout(timers.get(button));
    timers.set(button, window.setTimeout(() => render(), 6000));
  }
  function disarm(button: HTMLButtonElement, text: string) {
    delete button.dataset.armed;
    button.textContent = text;
    clearTimeout(timers.get(button));
  }

  select.addEventListener('change', () => {
    const c = current();
    store = withSelected(store, kind, c?.id ?? null);
    persist();
    if (c) options.setNames(c.names);
    note.hidden = true;
    render();
  });

  saveOpen.addEventListener('click', () => {
    saveForm.hidden = false;
    nameInput.value = current()?.name ?? '';
    nameInput.focus();
  });
  $<HTMLButtonElement>('[data-class-save-cancel]').addEventListener('click', () => {
    saveForm.hidden = true;
    saveOpen.focus();
  });

  function save() {
    const name = nameInput.value.trim();
    const names = options.getNames();
    if (!name) return say(t.nameMissing);
    if (!names.length) return say(t.namesMissing);
    const exists = mine().some((c) => c.name.toLocaleLowerCase() === name.toLocaleLowerCase());
    if (!exists && !canSaveMore('classes', store.classes.length)) return say(fmt(t.classesLimit, { n: t.limit }));
    const result = upsertClass(store, name, names, kind);
    store = result.store;
    persist();
    saveForm.hidden = true;
    render();
    say(fmt(result.updated ? t.updated : t.saved, { name: result.saved.name }));
  }
  $<HTMLButtonElement>('[data-class-save]').addEventListener('click', save);
  nameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      save();
    }
  });

  deleteButton.addEventListener('click', () => {
    const c = current();
    if (!c) return;
    if (deleteButton.dataset.armed !== 'true') return arm(deleteButton, fmt(t.deleteClassConfirm, { name: c.name }));
    store = removeClass(store, c.id);
    persist();
    render();
    say(fmt(t.deleted, { name: c.name }));
    select.focus();
  });

  deleteAll.addEventListener('click', () => {
    if (deleteAll.dataset.armed !== 'true') return arm(deleteAll, t.deleteAllConfirm);
    store = { version: 1, classes: [], selected: null };
    persist();
    render();
    say(t.allDeleted);
  });

  $<HTMLButtonElement>('[data-class-backup]').addEventListener('click', () => {
    const date = new Date().toISOString().slice(0, 10);
    download(new Blob([buildBackup(store)], { type: 'application/json' }), `${t.backupFileBase}-${date}.json`);
  });

  backupFile.addEventListener('change', async () => {
    const file = backupFile.files?.[0];
    backupFile.value = '';
    if (!file) return;
    try {
      const result = mergeBackup(store, await file.text());
      store = result.store;
      persist();
      render();
      say(fmt(t.backupLoaded, { n: result.count }));
    } catch (e) {
      if (!(e instanceof BackupError)) throw e;
      say(t.backupError);
    }
  });

  render();
  const initial = mine().find((c) => c.id === selectedOf(store, kind)) ?? null;
  if (initial) options.setNames(initial.names);
  return { initial };
}
