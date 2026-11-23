// Unix-tidsstempel ↔ dato (DevKit). Live "Lige nu", gæt af enhed, dansk tid, UTC, valgfri tidszone, relativ tid,
// ISO 8601 og Unix-tid; dato → tidsstempel. Kun den valgte tidszone gemmes (localStorage), aldrig det indtastede.
import { fmt } from '../../i18n/format';
import { DevSession } from '../../lib/devkit/session';
import { beyond32Bit, formatClaimDate, parseTimeInput, relativeTime, timeZones, zonedToEpoch, type Unit } from '../../lib/devkit/time';

type Strings = Record<string, string> & {
  units: Record<Unit, string>;
  kinds: Record<string, string>;
  rows: Record<string, string>;
  errors: Record<string, string>;
  cleared: string;
  clearedClipboard: string;
};

const SETTINGS_KEY = 'nocloudkit:devkit-unix-time';
const CPH = 'Europe/Copenhagen';

export function initUnixTimeTool(root: HTMLElement) {
  const lang = root.dataset.lang ?? 'da';
  const s = JSON.parse(root.dataset.strings ?? '{}') as Strings;
  const $ = <T extends Element>(sel: string) => root.querySelector<T>(sel)!;

  const session = new DevSession(root, () => clearAll(), s);
  const input = $<HTMLInputElement>('#unix-input');
  const zoneSel = $<HTMLSelectElement>('[data-zone]');
  const dateField = $<HTMLInputElement>('#unix-date');
  const out = $<HTMLElement>('[data-out]');
  const guess = $<HTMLElement>('[data-guess]');
  const error = $<HTMLElement>('[data-error]');
  const ambiguous = $<HTMLElement>('[data-ambiguous]');
  const y2038 = $<HTMLElement>('[data-y2038]');
  /** Tidspunktet, der vises (ms), så relativ tid kan opdateres live. */
  let shown: number | null = null;

  // Tidszoner: dansk tid først, så UTC, så resten alfabetisk.
  const zones = timeZones().filter((z) => z !== CPH && z !== 'UTC');
  zoneSel.replaceChildren(...[CPH, 'UTC', ...zones].map((z) => new Option(z.replace(/_/g, ' '), z)));
  try {
    const saved = localStorage.getItem(SETTINGS_KEY);
    if (saved && [...zoneSel.options].some((o) => o.value === saved)) zoneSel.value = saved;
  } catch {
    /* standard: dansk tid */
  }

  const unit = () => {
    const v = root.querySelector<HTMLInputElement>('input[name="unix-unit"]:checked')?.value ?? 'auto';
    return v === 'auto' ? undefined : (v as Unit);
  };
  const setRow = (r: string, text: string) => {
    const tr = out.querySelector<HTMLElement>(`[data-row="${r}"]`)!;
    tr.querySelector('[data-value]')!.textContent = text;
  };

  function render() {
    guess.hidden = true;
    error.hidden = true;
    ambiguous.hidden = true;
    y2038.hidden = true;
    shown = null;
    const text = input.value;
    if (!text.trim()) {
      out.hidden = true;
      return;
    }
    const r = parseTimeInput(text, zoneSel.value, unit());
    if (!r.ok) {
      out.hidden = true;
      if (r.code !== 'empty') {
        error.hidden = false;
        error.textContent = s.errors[r.code] ?? r.code;
      }
      return;
    }
    guess.hidden = false;
    guess.textContent = fmt(r.guessed ? s.guessed : s.read, { kind: s.kinds[r.kind] ?? r.kind });
    ambiguous.hidden = r.note !== 'ambiguous';
    y2038.hidden = !beyond32Bit(r.ms);
    shown = r.ms;
    const d = new Date(r.ms);
    const withMs = r.ms % 1000 !== 0;
    const zone = zoneSel.value;
    setRow('local', formatClaimDate(d, lang, CPH, withMs));
    setRow('utc', formatClaimDate(d, lang, 'UTC', withMs));
    out.querySelector<HTMLElement>('[data-row="zone"]')!.hidden = zone === CPH || zone === 'UTC';
    out.querySelector('[data-row="zone"] [data-row-label]')!.textContent = zone.replace(/_/g, ' ');
    setRow('zone', formatClaimDate(d, lang, zone, withMs));
    setRow('iso', d.toISOString());
    setRow('seconds', String(Math.floor(r.ms / 1000)));
    setRow('ms', String(Math.round(r.ms)));
    renderRelative();
    out.hidden = false;
  }

  function renderRelative() {
    if (shown !== null) setRow('relative', relativeTime(shown - Date.now(), lang));
  }

  function renderNow() {
    const now = Date.now();
    $('[data-now="s"]').textContent = String(Math.floor(now / 1000));
    $('[data-now="ms"]').textContent = String(now);
    renderRelative();
  }

  /** Dato → tidsstempel: datovælgeren læses i den valgte tidszone og skrives i feltet som Unix-sekunder. */
  function fromPicker() {
    const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/.exec(dateField.value);
    if (!m) return;
    const r = zonedToEpoch({ year: +m[1]!, month: +m[2]!, day: +m[3]!, hour: +m[4]!, minute: +m[5]!, second: +(m[6] ?? 0), ms: 0 }, zoneSel.value);
    if ('gap' in r) {
      input.value = '';
      render();
      error.hidden = false;
      error.textContent = s.errors.gap!;
      return;
    }
    input.value = String(Math.floor(r.ms / 1000));
    const auto = root.querySelector<HTMLInputElement>('input[name="unix-unit"][value="auto"]')!;
    auto.checked = true;
    render();
    ambiguous.hidden = r.note !== 'ambiguous';
  }

  function syncPickerZone() {
    $('[data-picker-zone]').textContent = `${s.pickerZone}: ${zoneSel.value.replace(/_/g, ' ')}`;
  }

  async function copy(button: HTMLElement, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      session.markCopied();
      button.textContent = `${s.copied} ✓`;
      setTimeout(() => (button.textContent = s.copy), 2000);
    } catch {
      /* brugeren kan markere teksten */
    }
  }

  input.addEventListener('input', render);
  root.addEventListener('change', (e) => {
    const t = e.target as HTMLElement;
    if ((t as HTMLInputElement).name === 'unix-unit') render();
    if (t === zoneSel) {
      try {
        localStorage.setItem(SETTINGS_KEY, zoneSel.value);
      } catch {
        /* ignoreres */
      }
      syncPickerZone();
      if (dateField.value) fromPicker();
      else render();
    }
    if (t === dateField) fromPicker();
  });
  dateField.addEventListener('input', fromPicker);
  for (const b of root.querySelectorAll<HTMLElement>('[data-copy-now]'))
    b.addEventListener('click', () => void copy(b, $(`[data-now="${b.dataset.copyNow}"]`).textContent ?? ''));
  for (const b of root.querySelectorAll<HTMLElement>('[data-copy-row]'))
    b.addEventListener('click', () => void copy(b, out.querySelector(`[data-row="${b.dataset.copyRow}"] [data-value]`)?.textContent ?? ''));

  function clearAll() {
    input.value = '';
    dateField.value = '';
    render();
  }

  syncPickerZone();
  renderNow();
  setInterval(renderNow, 1000);
  // Eksempel ved første visning: tidsstemplet for "lige nu" (ryddes, så snart man skriver).
  input.value = String(Math.floor(Date.now() / 1000));
  input.addEventListener('focus', () => input.select(), { once: true });
  render();
}
