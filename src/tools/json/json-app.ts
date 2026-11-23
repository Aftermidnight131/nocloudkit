// JSON-formatering og validering (DevKit): formatering og gæt i Web Worker, fejl med linje/kolonne og
// forklaring, "Ret automatisk", store tal og trævisning. Kun indstillingerne gemmes (localStorage); inddata aldrig.
import { fmt } from '../../i18n/format';
import { Editor } from '../../lib/devkit/editor';
import { TREE_LIMIT, decodeString, REPAIRABLE, repairJson, scalarKind, type Indent, type JsonError, type JsonNode } from '../../lib/devkit/json';
import type { JsonReply } from '../../lib/devkit/devkit-worker';
import { DevSession } from '../../lib/devkit/session';
import { attachProgress } from '../../lib/devkit/progress';
import { DevWorker, Superseded } from '../../lib/devkit/worker-client';

type Strings = Record<string, string> & { errors: Record<string, string>; cleared: string; clearedClipboard: string };

const SETTINGS_KEY = 'nocloudkit:devkit-json';
/** Live-formatering ved indtastning op til denne størrelse; større kræver Formatér eller Ctrl+Enter. */
const LIVE_LIMIT = 1_000_000;
/** Højst så mange børn tegnes ad gangen i trævisningen. */
const TREE_PAGE = 500;

const EXAMPLE: Record<string, string> = {
  da: '{"firma":"Ærø Kaffe ApS","cvr":"12345678","aktiv":true,"ordre":{"id":12345678901234567890,"linjer":[{"vare":"Kaffe ☕","antal":2,"pris":49.5},{"vare":"Krus","antal":1,"pris":89}]},"note":null}',
  en: '{"company":"Harbour Coffee Ltd","vat":"GB123456789","active":true,"order":{"id":12345678901234567890,"lines":[{"item":"Coffee ☕","qty":2,"price":49.5},{"item":"Mug","qty":1,"price":89}]},"note":null}',
};

export function initJsonTool(root: HTMLElement) {
  const lang = root.dataset.lang ?? 'da';
  const s = JSON.parse(root.dataset.strings ?? '{}') as Strings;
  const $ = <T extends Element>(sel: string) => root.querySelector<T>(sel)!;

  const worker = new DevWorker();
  attachProgress(root, worker, () => showEmpty());

  const session = new DevSession(root, () => clearAll(), s);
  const input = new Editor($('#json-input').closest<HTMLElement>('[data-editor]')!, {
    lang,
    onChange: (source) => onInput(source),
    onRun: () => void run(),
  });
  const output = new Editor($('#json-output').closest<HTMLElement>('[data-editor]')!, {
    lang,
    onCopied: () => session.markCopied(),
    downloadName: () => s.downloadName,
    downloadType: () => 'application/json;charset=utf-8',
  });

  const sortBox = $<HTMLInputElement>('[data-sort]');
  const indentSel = $<HTMLSelectElement>('#json-indent');
  const runButton = $<HTMLButtonElement>('[data-run]');
  const valid = $<HTMLElement>('[data-valid]');
  const errorBox = $<HTMLElement>('[data-error]');
  const repairButton = $<HTMLButtonElement>('[data-repair]');
  const repaired = $<HTMLElement>('[data-repaired]');
  const big = $<HTMLElement>('[data-big]');
  const jwtField = $<HTMLElement>('[data-jwt-field]');
  const detectedBox = $<HTMLElement>('[data-detected]');
  const treeView = $<HTMLElement>('[data-tree-view]');
  const textView = $<HTMLElement>('[data-text-view]');
  const treeEl = $<HTMLElement>('[data-tree]');
  const treeNote = $<HTMLElement>('[data-tree-note]');

  /** false, når brugeren har valgt "Behandl som skrevet" for den nuværende indtastning. */
  let detect = true;
  let timer = 0;
  let lastTree: JsonNode | null = null;
  let lastError: JsonError | null = null;

  const mode = () => (root.querySelector<HTMLInputElement>('input[name="json-mode"]:checked')?.value ?? 'format') as 'format' | 'min';
  const view = () => (root.querySelector<HTMLInputElement>('input[name="json-view"]:checked')?.value ?? 'text') as 'text' | 'tree';
  const indent = (): Indent => (mode() === 'min' ? 'min' : indentSel.value === 'tab' ? 'tab' : (Number(indentSel.value) as 2 | 4));

  function loadSettings() {
    try {
      const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? 'null') as { mode?: string; indent?: string; sort?: boolean } | null;
      if (!saved) return;
      const m = root.querySelector<HTMLInputElement>(`input[name="json-mode"][value="${saved.mode === 'min' ? 'min' : 'format'}"]`);
      if (m) m.checked = true;
      if (saved.indent && [...indentSel.options].some((o) => o.value === saved.indent)) indentSel.value = saved.indent;
      sortBox.checked = !!saved.sort;
    } catch {
      /* ingen adgang til localStorage: standardindstillinger */
    }
  }
  function saveSettings() {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({ mode: mode(), indent: indentSel.value, sort: sortBox.checked }));
    } catch {
      /* ignoreres */
    }
  }
  function syncMode() {
    $<HTMLElement>('[data-indent-field]').hidden = mode() === 'min';
    runButton.textContent = mode() === 'min' ? s.runMinify : s.run;
  }

  function hideStatus() {
    valid.hidden = true;
    errorBox.hidden = true;
    big.hidden = true;
    jwtField.hidden = true;
    detectedBox.hidden = true;
  }

  function onInput(source: 'input' | 'paste' | 'file' | 'clear') {
    detect = true;
    repaired.hidden = true;
    clearTimeout(timer);
    if (source === 'clear' || input.isEmpty) {
      worker.reset();
      showEmpty();
      return;
    }
    if (source === 'paste' || source === 'file' || input.file) void run();
    else if (input.value.length <= LIVE_LIMIT) timer = window.setTimeout(() => void run(), 250);
  }

  function showEmpty() {
    hideStatus();
    output.clear();
    lastTree = null;
    treeEl.replaceChildren();
  }

  async function run() {
    clearTimeout(timer);
    if (input.isEmpty) {
      showEmpty();
      return;
    }
    let reply: JsonReply;
    try {
      reply = await worker.run<'json'>({
        type: 'json',
        text: input.file ? undefined : input.value,
        file: input.file ?? undefined,
        indent: indent(),
        sortKeys: sortBox.checked,
        detect,
        tree: view() === 'tree',
      });
    } catch (e) {
      if (e instanceof Superseded) return;
      throw e;
    }
    render(reply);
  }

  function render(r: JsonReply) {
    hideStatus();
    // Gæt
    if (r.detected) {
      detectedBox.hidden = false;
      $('[data-detected-text]').textContent =
        r.detected === 'stringified' ? s.detectedStringified : r.detected === 'base64' ? s.detectedBase64 : s.detectedJwt;
      $<HTMLElement>('[data-undo-guess]').hidden = r.detected === 'jwt';
      $<HTMLElement>('[data-open-jwt]').hidden = r.detected !== 'jwt';
    }
    if (!r.result.ok) {
      lastError = r.result.error;
      output.clear();
      lastTree = null;
      treeEl.replaceChildren();
      if (r.detected === 'jwt') return;
      const e = r.result.error;
      errorBox.hidden = false;
      $('[data-error-pos]').textContent = fmt(s.position, { line: e.line.toLocaleString(lang), column: e.column.toLocaleString(lang) });
      $('[data-error-text]').textContent = fmt(s.errors[e.code] ?? e.code, { found: e.found ?? '' });
      $('[data-error-snippet]').textContent = e.code === 'empty' ? '' : `${e.snippet}\n${' '.repeat(e.caret)}^`;
      $<HTMLElement>('[data-error-snippet]').hidden = e.code === 'empty';
      repairButton.hidden = !REPAIRABLE.includes(e.code) || !!input.file;
      return;
    }
    lastError = null;
    const st = r.result.stats;
    output.setValue(r.result.output);
    valid.hidden = false;
    valid.textContent = fmt(s.valid, { lines: st.lines.toLocaleString(lang), depth: st.depth });
    if (st.bigNumberCount) {
      big.hidden = false;
      const first = st.bigNumbers[0]!;
      big.textContent = fmt(s.bigNumbers, { n: st.bigNumberCount.toLocaleString(lang), example: first.raw, line: first.line.toLocaleString(lang) });
    }
    if (r.jwtField) {
      jwtField.hidden = false;
      jwtField.replaceChildren(fmt(s.jwtField, { field: r.jwtField }) + ' ');
      const a = document.createElement('a');
      a.href = root.dataset.jwtHref ?? '#';
      a.textContent = s.openJwt;
      jwtField.append(a);
    }
    lastTree = r.tree;
    renderTreeView(r.sourceLength);
  }

  // ——— Trævisning ———
  function renderTreeView(sourceLength = 0) {
    const showTree = view() === 'tree';
    treeView.hidden = !showTree;
    textView.hidden = showTree;
    if (!showTree) return;
    treeEl.replaceChildren();
    treeNote.hidden = true;
    if (!lastTree) {
      // Gyldig JSON uden træ: for stor til trævisning, eller træet er ikke hentet endnu (skiftet fra Tekst).
      if (!lastError && !input.isEmpty && output.value) {
        if (sourceLength > TREE_LIMIT) treeNote.hidden = false;
        else if (sourceLength === 0) void run();
      }
      return;
    }
    treeEl.append(renderNode(null, lastTree, 0));
  }

  function keyEl(key: string | null) {
    const span = document.createElement('span');
    span.className = 'jt-key';
    span.textContent = key === null ? '' : `${key}: `;
    return span;
  }

  function renderNode(key: string | null, node: JsonNode, depth: number): HTMLElement {
    if (typeof node === 'string') {
      const row = document.createElement('div');
      row.className = 'jt-row';
      row.setAttribute('role', 'treeitem');
      const v = document.createElement('span');
      const kind = scalarKind(node);
      v.className = `jt-${kind === 'boolean' || kind === 'null' ? 'literal' : kind}`;
      v.textContent = node;
      row.append(keyEl(key), v);
      return row;
    }
    const details = document.createElement('details');
    details.setAttribute('role', 'treeitem');
    const summary = document.createElement('summary');
    const count = node.t === 'o' ? node.e.length / 2 : node.e.length;
    const meta = document.createElement('span');
    meta.className = 'jt-meta';
    meta.textContent = `${node.t === 'o' ? '{ }' : '[ ]'} ${fmt(node.t === 'o' ? s.keys : s.items, { n: count.toLocaleString(lang) })}`;
    summary.append(keyEl(key), meta);
    const children = document.createElement('div');
    children.className = 'jt-children';
    children.setAttribute('role', 'group');
    details.append(summary, children);
    let rendered = 0;
    const more = () => {
      const end = Math.min(count, rendered + TREE_PAGE);
      const frag = document.createDocumentFragment();
      for (let k = rendered; k < end; k++) {
        if (node.t === 'o') frag.append(renderNode(decodeString(node.e[2 * k] as string), node.e[2 * k + 1]!, depth + 1));
        else frag.append(renderNode(String(k), node.e[k]!, depth + 1));
      }
      rendered = end;
      children.querySelector(':scope > .jt-more')?.remove();
      children.append(frag);
      if (rendered < count) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'link-button jt-more';
        b.textContent = `… ${(count - rendered).toLocaleString(lang)}`;
        b.addEventListener('click', more);
        children.append(b);
      }
    };
    details.addEventListener('toggle', () => {
      if (details.open && rendered === 0 && count > 0) more();
    });
    if (depth < 1) details.open = true;
    return details;
  }

  $('[data-expand]').addEventListener('click', () => {
    // Åbn højst 2.000 noder, så meget store træer ikke låser siden.
    let opened = 0;
    for (let round = 0; round < 50 && opened < 2000; round++) {
      const closed = [...treeEl.querySelectorAll<HTMLDetailsElement>('details:not([open])')];
      if (!closed.length) break;
      for (const d of closed) {
        if (opened++ >= 2000) break;
        d.open = true;
        d.dispatchEvent(new Event('toggle'));
      }
    }
  });
  $('[data-collapse]').addEventListener('click', () => {
    treeEl.querySelectorAll<HTMLDetailsElement>('details[open]').forEach((d, i) => (d.open = i === 0));
  });

  // ——— Hændelser ———
  root.addEventListener('change', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.name === 'json-view') {
      renderTreeView();
      return;
    }
    if (t.name === 'json-mode' || t === sortBox || (t as Element) === indentSel) {
      syncMode();
      saveSettings();
      if (!input.isEmpty) void run();
    }
  });
  runButton.addEventListener('click', () => void run());
  repairButton.addEventListener('click', () => {
    const { text, changes } = repairJson(input.value);
    input.setValue(text);
    const list = [
      changes.trailingCommas && fmt(s.repairCommas, { n: changes.trailingCommas }),
      changes.singleQuotes && fmt(s.repairQuotes, { n: changes.singleQuotes }),
      changes.comments && fmt(s.repairComments, { n: changes.comments }),
    ].filter(Boolean);
    repaired.hidden = false;
    repaired.textContent = fmt(s.repaired, { list: list.join(', ') });
    void run();
  });
  $('[data-undo-guess]').addEventListener('click', () => {
    detect = false;
    void run();
  });

  function clearAll() {
    clearTimeout(timer);
    worker.reset();
    input.clear();
    repaired.hidden = true;
    showEmpty();
  }

  loadSettings();
  syncMode();
  input.setExample(EXAMPLE[lang] ?? EXAMPLE.da!);
  void run();
}
