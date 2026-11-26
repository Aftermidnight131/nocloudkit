// Klientlogik for CSV-renseren. Siden styrer formularen; al indlæsning, rensning og eksport sker i csv-worker.ts.
import type { CsvEncoding } from '../../lib/csv/encoding';
import type { Delimiter } from '../../lib/csv/io';
import type { CleanOptions, ColumnRoles, IssueKind } from '../../lib/csv/clean';
import { attachDropzone, download, resetFields } from '../../lib/browser';
import { fmt } from '../../i18n/format';
import type { WorkerRequest, WorkerResponse } from './csv-worker';

/** Tegnsættene skrives som i listen (ikke WINDOWS-1252). */
const ENCODING_NAMES: Record<CsvEncoding, string> = { 'utf-8': 'UTF-8', 'windows-1252': 'Windows-1252' };

type Strings = {
  msg: Record<'empty' | 'working' | 'ready' | 'readError' | 'noRows' | 'exportError', string>;
  exampleNote: string;
  fileLoaded: string;
  detected: string;
  roleNone: string;
  issues: Record<IssueKind, string>;
  issueColumn: string;
  previewHeading: string;
  showFlagged: string;
  hideFlagged: string;
  flaggedMore: string;
  sepNames: Record<Delimiter, string>;
};

const PREVIEW_ROWS = 20;
const FLAGGED_ROWS = 200;
type Pending = (r: WorkerResponse) => void;
// Fordeler request-typer til deres svar-typer.
type Reply<T extends WorkerRequest['type']> = Extract<
  WorkerResponse,
  { type: T extends 'load' ? 'loaded' : T extends 'clean' ? 'cleaned' : 'exported' }
>;

export function initCsvTool(root: HTMLElement): void {
  resetFields(root);
  const t = JSON.parse(root.dataset.strings ?? '{}') as Strings;
  const fileBase = root.dataset.fileBase ?? 'cleaned';
  const $ = <T extends Element>(sel: string, scope: ParentNode = root) => scope.querySelector<T>(sel)!;
  const tables = root.nextElementSibling as HTMLElement;

  const form = $<HTMLFormElement>('[data-form]');
  const settings = $<HTMLElement>('[data-settings]');
  const fileInput = $<HTMLInputElement>('#csv-file');
  const fileInfo = $<HTMLElement>('[data-file-info]');
  const encodingSelect = $<HTMLSelectElement>('#csv-encoding');
  const separatorSelect = $<HTMLSelectElement>('#csv-separator');
  const detectedEl = $<HTMLElement>('[data-detected]');
  const headerInput = $<HTMLInputElement>('#csv-header');
  const roleSelects = [...root.querySelectorAll<HTMLSelectElement>('[data-role]')];
  const dedupeEl = $<HTMLElement>('[data-dedupe]');
  const statusEl = $<HTMLElement>('[data-status]');
  const exportButtons = [...root.querySelectorAll<HTMLButtonElement>('[data-export]')];
  const previewHeading = $<HTMLElement>('[data-preview-heading]', tables);
  const previewTable = $<HTMLTableElement>('[data-preview-table]', tables);
  const toggleFlagged = $<HTMLButtonElement>('[data-toggle-flagged]', tables);
  const flaggedBox = $<HTMLElement>('[data-flagged]', tables);
  const flaggedMore = $<HTMLElement>('[data-flagged-more]', tables);
  const flaggedTable = $<HTMLTableElement>('[data-flagged-table]', tables);

  const worker = new Worker(new URL('./csv-worker.ts', import.meta.url), { type: 'module' });
  const pending = new Map<number, Pending>();
  let nextId = 1;
  let bytes: ArrayBuffer | null = null;
  let fileName = '';
  let isExample = false;
  let busy = false;
  /** Seneste rensning; nyere anmodninger vinder over ældre svar. */
  let cleanSeq = 0;

  worker.onmessage = (e: MessageEvent<WorkerResponse>) => {
    pending.get(e.data.id)?.(e.data);
    pending.delete(e.data.id);
  };

  function ask<T extends WorkerRequest['type']>(req: Omit<Extract<WorkerRequest, { type: T }>, 'id'>): Promise<Reply<T>> {
    const id = nextId++;
    return new Promise((resolve, reject) => {
      pending.set(id, (r) => (r.type === 'error' ? reject(new Error(r.message)) : resolve(r as Reply<T>)));
      worker.postMessage({ ...req, id } as unknown as WorkerRequest);
    });
  }

  function setStatus(kind: 'neutral' | 'ok' | 'danger', text: string, state: string) {
    statusEl.className = `notice notice-${kind}`;
    statusEl.textContent = text;
    statusEl.dataset.state = state;
  }

  function setExport(enabled: boolean) {
    for (const b of exportButtons) b.disabled = !enabled || busy;
  }

  const checked = (name: string) => settings.querySelector<HTMLInputElement>(`input[name="${name}"]`)?.checked ?? false;

  function readRoles(): ColumnRoles {
    const roles: ColumnRoles = { email: null, phone: null, cvr: null, postal: null };
    for (const s of roleSelects) {
      const v = s.value;
      roles[s.dataset.role as keyof ColumnRoles] = v === '' ? null : Number(v);
    }
    return roles;
  }

  function readOptions(): Omit<CleanOptions, 'postalCodes'> {
    return {
      trim: checked('trim'),
      removeEmpty: checked('removeEmpty'),
      normalizeEmail: checked('normalizeEmail'),
      normalizePhone: checked('normalizePhone'),
      checkCvr: checked('checkCvr'),
      checkPostal: checked('checkPostal'),
      roles: readRoles(),
      dedupeColumns: [...dedupeEl.querySelectorAll<HTMLInputElement>('input:checked')].map((i) => Number(i.value)),
    };
  }

  /** Udfylder kolonnevalg og dublet-tjekbokse efter en ny fil. */
  function populateColumns(cols: string[], roles: ColumnRoles) {
    for (const s of roleSelects) {
      const none = new Option(t.roleNone, '');
      s.replaceChildren(none, ...cols.map((h, i) => new Option(h || `${i + 1}`, String(i))));
      const role = roles[s.dataset.role as keyof ColumnRoles];
      s.value = role === null ? '' : String(role);
    }
    // Standard: dubletter på e-mail, hvis der er en e-mailkolonne; ellers hele rækken.
    const defaults = roles.email !== null ? [roles.email] : cols.map((_, i) => i);
    dedupeEl.replaceChildren(
      ...cols.map((h, i) => {
        const label = document.createElement('label');
        label.className = 'check';
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.value = String(i);
        input.checked = defaults.includes(i);
        label.append(input, ` ${h || i + 1}`);
        return label;
      }),
    );
  }

  function fillTable(table: HTMLTableElement, head: string[], rows: string[][], issueCells?: string[]) {
    const thead = document.createElement('thead');
    const tr = document.createElement('tr');
    for (const h of issueCells ? [...head, t.issueColumn] : head) {
      const th = document.createElement('th');
      th.scope = 'col';
      th.textContent = h;
      tr.append(th);
    }
    thead.append(tr);
    const tbody = document.createElement('tbody');
    rows.forEach((row, i) => {
      const r = document.createElement('tr');
      for (const cell of row) {
        const td = document.createElement('td');
        td.textContent = cell;
        r.append(td);
      }
      if (issueCells) {
        const td = document.createElement('td');
        td.className = 'issue';
        td.textContent = issueCells[i];
        r.append(td);
      }
      tbody.append(r);
    });
    table.replaceChildren(thead, tbody);
  }

  async function clean() {
    const seq = ++cleanSeq;
    setStatus('neutral', t.msg.working, 'working');
    setExport(false);
    try {
      const r = await ask<'clean'>({ type: 'clean', options: readOptions(), previewRows: PREVIEW_ROWS, flaggedRows: FLAGGED_ROWS });
      if (seq !== cleanSeq) return;
      for (const [key, value] of Object.entries(r.stats)) {
        const dd = root.querySelector<HTMLElement>(`[data-stat="${key}"]`);
        if (!dd) continue;
        dd.textContent = value.toLocaleString(root.dataset.lang);
        const isIssue = ['invalidEmails', 'invalidPhones', 'invalidCvr', 'unknownPostal', 'possibleDuplicates'].includes(key);
        dd.parentElement!.classList.toggle('has-issues', isIssue && value > 0);
      }
      tables.hidden = false;
      previewHeading.textContent = fmt(t.previewHeading, { n: Math.min(PREVIEW_ROWS, r.preview.length) });
      fillTable(previewTable, r.header, r.preview);
      fillTable(
        flaggedTable,
        r.header,
        r.flagged.map((f) => f.row),
        r.flagged.map((f) => f.issues.map((k) => t.issues[k]).join('; ')),
      );
      flaggedMore.textContent = r.flaggedTotal > r.flagged.length ? fmt(t.flaggedMore, { n: r.flagged.length, total: r.flaggedTotal }) : '';
      toggleFlagged.hidden = r.flaggedTotal === 0;
      toggleFlagged.dataset.count = String(r.flaggedTotal);
      if (r.flaggedTotal === 0) flaggedBox.hidden = true;
      syncToggle();
      if (r.stats.rowsOut === 0) {
        setStatus('danger', t.msg.noRows, 'no-rows');
        return;
      }
      setStatus('ok', fmt(t.msg.ready, { rows: r.stats.rowsOut.toLocaleString(root.dataset.lang) }), 'ready');
      setExport(true);
    } catch (err) {
      if (seq !== cleanSeq) return;
      console.error(err);
      setStatus('danger', t.msg.readError, 'error');
    }
  }

  function syncToggle() {
    const n = Number(toggleFlagged.dataset.count ?? 0);
    toggleFlagged.textContent = flaggedBox.hidden ? fmt(t.showFlagged, { n }) : t.hideFlagged;
    toggleFlagged.setAttribute('aria-expanded', String(!flaggedBox.hidden));
  }

  async function load() {
    if (!bytes) return;
    setStatus('neutral', t.msg.working, 'working');
    setExport(false);
    try {
      // Bytes kopieres, så de kan sendes igen, hvis brugeren skifter tegnsæt eller separator.
      const r = await ask<'load'>({
        type: 'load',
        bytes: bytes.slice(0),
        encoding: encodingSelect.value as CsvEncoding | 'auto',
        delimiter: separatorSelect.value as Delimiter | 'auto',
        hasHeader: headerInput.checked,
      });
      const loaded = fmt(t.fileLoaded, { name: fileName, rows: r.rowCount.toLocaleString(root.dataset.lang) });
      fileInfo.textContent = isExample ? `${t.exampleNote} (${loaded})` : loaded;
      detectedEl.textContent = fmt(t.detected, { value: `${ENCODING_NAMES[r.encoding]}, ${t.sepNames[r.delimiter]}` });
      populateColumns(r.header, r.roles);
      await clean();
    } catch (err) {
      console.error(err);
      tables.hidden = true;
      setStatus('danger', t.msg.readError, 'error');
    }
  }

  async function loadFile(file: File | undefined) {
    if (!file) return;
    fileName = file.name;
    isExample = false;
    bytes = await file.arrayBuffer();
    await load();
  }

  async function onExport(variant: 'excel' | 'standard') {
    if (busy) return;
    busy = true;
    setExport(true);
    try {
      const r = await ask<'export'>({
        type: 'export',
        variant,
        issueColumn: checked('addIssueColumn') ? t.issueColumn : null,
        issueLabels: t.issues,
      });
      const name = variant === 'excel' ? `${fileBase}-excel.csv` : `${fileBase}.csv`;
      download(new Blob([r.text], { type: 'text/csv;charset=utf-8' }), name);
    } catch (err) {
      console.error(err);
      setStatus('danger', t.msg.exportError, 'export-error');
    } finally {
      busy = false;
      setExport(true);
    }
  }

  attachDropzone($<HTMLElement>('[data-dropzone]'), fileInput, (file) => void loadFile(file));
  form.addEventListener('submit', (e) => e.preventDefault());
  // Tegnsæt, separator og overskrift kræver ny indlæsning; kolonnevalg og dubletter kun ny rensning.
  for (const el of [encodingSelect, separatorSelect, headerInput]) el.addEventListener('change', () => void load());
  for (const s of roleSelects) s.addEventListener('change', () => void clean());
  dedupeEl.addEventListener('change', () => void clean());
  settings.addEventListener('change', (e) => {
    if ((e.target as HTMLInputElement).name !== 'addIssueColumn') void clean();
  });
  for (const b of exportButtons) b.addEventListener('click', () => void onExport(b.dataset.export as 'excel' | 'standard'));
  toggleFlagged.addEventListener('click', () => {
    flaggedBox.hidden = !flaggedBox.hidden;
    syncToggle();
  });

  // Eksempel ved første visning.
  fileName = root.dataset.exampleName ?? 'example.csv';
  isExample = true;
  bytes = new TextEncoder().encode(root.dataset.example ?? '').buffer as ArrayBuffer;
  root.dataset.ready = 'true';
  void load();
}
