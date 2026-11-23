// UUID- og ULID-generator (DevKit): generering i browseren med crypto.getRandomValues og "Undersøg".
// Kun valg (type, antal, bogstaver, bindestreger) gemmes; de genererede id'er og det undersøgte aldrig.
import { fmt } from '../../i18n/format';
import { Editor } from '../../lib/devkit/editor';
import { DevSession } from '../../lib/devkit/session';
import { formatClaimDate } from '../../lib/devkit/time';
import { generateIds, inspectId, MAX_COUNT, Ulid, UuidV7, type IdKind } from '../../lib/devkit/uuid';

type Strings = Record<string, string> & {
  variants: Record<string, string>;
  versions: Record<string, string>;
  cleared: string;
  clearedClipboard: string;
};

const SETTINGS_KEY = 'nocloudkit:devkit-uuid';

export function initUuidTool(root: HTMLElement) {
  const lang = root.dataset.lang ?? 'da';
  const s = JSON.parse(root.dataset.strings ?? '{}') as Strings;
  const $ = <T extends Element>(sel: string) => root.querySelector<T>(sel)!;
  const gens = { v7: new UuidV7(), ulid: new Ulid() };

  const session = new DevSession(root, () => clearAll(), s);
  const output = new Editor($('#uuid-output').closest<HTMLElement>('[data-editor]')!, {
    lang,
    onCopied: () => session.markCopied(),
    downloadName: () => s.downloadName,
  });
  const count = $<HTMLInputElement>('#uuid-count');
  const upper = $<HTMLInputElement>('[data-upper]');
  const hyphens = $<HTMLInputElement>('[data-hyphens]');
  const generated = $<HTMLElement>('[data-generated]');
  const inspectField = $<HTMLInputElement>('#uuid-inspect');
  const inspectError = $<HTMLElement>('[data-inspect-error]');
  const inspectResult = $<HTMLElement>('[data-inspect-result]');

  const kind = () => (root.querySelector<HTMLInputElement>('input[name="uuid-kind"]:checked')?.value ?? 'v4') as IdKind;

  function loadSettings() {
    try {
      const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? 'null') as { kind?: string; count?: number; upper?: boolean; hyphens?: boolean } | null;
      if (!saved) return;
      const k = root.querySelector<HTMLInputElement>(`input[name="uuid-kind"][value="${saved.kind}"]`);
      if (k) k.checked = true;
      if (typeof saved.count === 'number') count.value = String(Math.min(MAX_COUNT, Math.max(1, saved.count)));
      upper.checked = !!saved.upper;
      hyphens.checked = saved.hyphens !== false;
    } catch {
      /* standardindstillinger */
    }
  }
  function saveSettings() {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({ kind: kind(), count: Number(count.value), upper: upper.checked, hyphens: hyphens.checked }));
    } catch {
      /* ignoreres */
    }
  }

  function generate() {
    const n = Math.max(1, Math.min(MAX_COUNT, Math.floor(Number(count.value)) || 1));
    if (String(n) !== count.value) count.value = String(n);
    $<HTMLElement>('[data-hyphens-field]').hidden = kind() === 'ulid';
    const ids = generateIds({ kind: kind(), count: n, upper: upper.checked, hyphens: hyphens.checked }, gens);
    output.setValue(ids.join('\n'));
    generated.textContent = fmt(s.generated, { n: n.toLocaleString(lang) });
  }

  function row(term: string, value: string | Node) {
    const dt = document.createElement('dt');
    dt.textContent = term;
    const dd = document.createElement('dd');
    dd.append(value);
    return [dt, dd];
  }
  const code = (text: string) => {
    const c = document.createElement('code');
    c.textContent = text;
    return c;
  };

  function inspect() {
    const text = inspectField.value.trim();
    inspectError.hidden = true;
    inspectResult.hidden = true;
    inspectResult.replaceChildren();
    if (!text) return;
    const r = inspectId(text);
    if (r.kind === 'invalid') {
      inspectError.hidden = false;
      return;
    }
    const rows: Node[] = [];
    const when = (d: Date) =>
      `${formatClaimDate(d, lang, 'Europe/Copenhagen', d.getUTCMilliseconds() !== 0)} · ${formatClaimDate(d, lang, 'UTC', d.getUTCMilliseconds() !== 0)}`;
    if (r.kind === 'ulid') {
      rows.push(...row(s.type, 'ULID'), ...row(s.normalized, code(r.normalized)), ...row(s.time, when(r.date)));
    } else {
      rows.push(...row(s.type, r.special === 'nil' ? s.nil : r.special === 'max' ? s.max : 'UUID'), ...row(s.normalized, code(r.normalized)));
      if (!r.special) {
        rows.push(...row(s.version, s.versions[String(r.version)] ?? String(r.version)), ...row(s.variant, s.variants[r.variant] ?? r.variant));
        rows.push(...row(s.time, r.date ? when(r.date) : s.noTime));
      }
    }
    inspectResult.append(...rows);
    inspectResult.hidden = false;
  }

  root.addEventListener('change', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.name === 'uuid-kind' || t === upper || t === hyphens || t === count) {
      saveSettings();
      generate();
    }
  });
  count.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      saveSettings();
      generate();
    }
  });
  $('[data-generate]').addEventListener('click', generate);
  inspectField.addEventListener('input', inspect);

  function clearAll() {
    output.clear();
    generated.textContent = '';
    inspectField.value = '';
    inspect();
  }

  loadSettings();
  generate();
}
