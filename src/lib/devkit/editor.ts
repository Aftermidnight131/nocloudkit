// Logik til DevEditor.astro: linjenumre (kun de synlige), Indsæt, Vælg fil, Kopiér, Hent, eksempeltekst og
// store indhold: over LARGE tegn vises kun begyndelsen i feltet, mens Kopiér og Hent bruger det hele.
import { fmt } from '../../i18n/format';

/** Mere end dette vises ikke i et felt (browsere bliver langsomme med mange MB i en textarea). */
export const LARGE = 2_000_000;
/** Så meget vises af et stort resultat. */
export const PREVIEW = 100_000;

export interface EditorStrings {
  paste: string;
  upload: string;
  copy: string;
  copied: string;
  download: string;
  removeFile: string;
  fileLoaded: string;
  preview: string;
  lines: string;
  line: string;
  pasteFailed: string;
  copyFailed: string;
}

export function formatBytes(n: number, lang: string): string {
  const nf = (v: number, d: number) => v.toLocaleString(lang, { maximumFractionDigits: d });
  if (n < 1024) return `${nf(n, 0)} B`;
  if (n < 1024 * 1024) return `${nf(n / 1024, 1)} kB`;
  return `${nf(n / (1024 * 1024), 1)} MB`;
}

export interface EditorOptions {
  lang: string;
  /** Kaldes ved enhver ændring af indholdet (indtastning, indsæt, fil, ryd). */
  onChange?: (source: 'input' | 'paste' | 'file' | 'clear') => void;
  /** Kaldes med en valgt fil. Returnér true, hvis værktøjet selv håndterer filen (fx som binær fil). */
  onFile?: (file: File) => boolean | void;
  /** Ctrl+Enter. */
  onRun?: () => void;
  /** Når noget er kopieret herfra (så "Ryd alt" også kan tømme udklipsholderen). */
  onCopied?: () => void;
  downloadName?: () => string;
  downloadType?: () => string;
}

export class Editor {
  readonly root: HTMLElement;
  readonly textarea: HTMLTextAreaElement;
  private readonly gutter: HTMLElement;
  private readonly info: HTMLElement;
  private readonly chip: HTMLElement;
  private readonly strings: EditorStrings;
  private readonly opts: EditorOptions;
  /** Hele indholdet, når feltet kun viser begyndelsen (store resultater). */
  private full: string | null = null;
  /** En stor fil, der er indlæst uden at blive vist. */
  file: File | null = null;
  private lineCount = 1;
  private example = false;
  private copyTimer = 0;

  constructor(root: HTMLElement, opts: EditorOptions) {
    this.root = root;
    this.opts = opts;
    this.strings = JSON.parse(root.dataset.strings ?? '{}') as EditorStrings;
    this.textarea = root.querySelector<HTMLTextAreaElement>('[data-ed-text]')!;
    this.gutter = root.querySelector<HTMLElement>('[data-ed-gutter]')!;
    this.info = root.querySelector<HTMLElement>('[data-ed-info]')!;
    this.chip = root.querySelector<HTMLElement>('[data-ed-chip]')!;
    const ta = this.textarea;

    // Eksemplet ryddes ved første ændring, så det, man skriver eller indsætter, står alene. Det markeres, så
    // tastetrykket eller indsætningen erstatter det (WebKit mister tegnet, hvis feltet tømmes i beforeinput).
    const selectExample = () => {
      if (this.example) ta.setSelectionRange(0, ta.value.length);
    };
    ta.addEventListener('beforeinput', selectExample);
    ta.addEventListener('keydown', (e) => {
      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) selectExample();
    });
    ta.addEventListener('paste', selectExample);
    ta.addEventListener('input', (e) => {
      this.example = false;
      this.full = null;
      this.refresh();
      this.opts.onChange?.((e as InputEvent).inputType === 'insertFromPaste' ? 'paste' : 'input');
    });
    ta.addEventListener('scroll', () => this.drawGutter(), { passive: true });
    ta.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        this.opts.onRun?.();
      }
    });
    new ResizeObserver(() => this.drawGutter()).observe(ta);

    const paste = root.querySelector<HTMLButtonElement>('[data-ed-paste]');
    if (paste && navigator.clipboard?.readText) {
      paste.hidden = false;
      paste.addEventListener('click', async () => {
        try {
          const text = await navigator.clipboard.readText();
          this.example = false;
          this.setValue(text);
          this.opts.onChange?.('paste');
        } catch {
          this.setInfo(this.strings.pasteFailed);
        }
      });
    }

    const fileInput = root.querySelector<HTMLInputElement>('[data-ed-file]');
    fileInput?.addEventListener('change', () => {
      const f = fileInput.files?.[0];
      fileInput.value = '';
      if (f) void this.loadFile(f);
    });
    // Træk en fil ind i feltet.
    ta.addEventListener('dragover', (e) => {
      if (e.dataTransfer?.types.includes('Files')) e.preventDefault();
    });
    ta.addEventListener('drop', (e) => {
      const f = e.dataTransfer?.files?.[0];
      if (!f) return;
      e.preventDefault();
      void this.loadFile(f);
    });
    root.querySelector('[data-ed-chip-remove]')?.addEventListener('click', () => {
      this.clear();
      this.opts.onChange?.('clear');
      ta.focus();
    });

    root.querySelector('[data-ed-copy]')?.addEventListener('click', (e) => void this.copy(e.currentTarget as HTMLButtonElement));
    root.querySelector('[data-ed-download]')?.addEventListener('click', () => this.download());
    this.refresh();
  }

  /** Hele indholdet (også det, der ikke vises). Tom, når en stor fil er indlæst uden at blive vist. */
  get value(): string {
    return this.full ?? this.textarea.value;
  }

  get isEmpty(): boolean {
    return !this.file && !this.value;
  }

  setValue(text: string) {
    this.file = null;
    this.chip.hidden = true;
    this.textarea.hidden = false;
    this.gutter.hidden = false;
    if (text.length > LARGE) {
      this.full = text;
      this.textarea.value = text.slice(0, PREVIEW);
    } else {
      this.full = null;
      this.textarea.value = text;
    }
    this.refresh();
  }

  /** Eksempel ved første visning; ryddes ved første ændring. */
  setExample(text: string) {
    this.setValue(text);
    this.example = true;
  }

  get hasExample() {
    return this.example;
  }

  /** Viser en stor fil som en "chip" i stedet for i feltet. */
  showFile(file: File) {
    this.example = false;
    this.full = null;
    this.file = file;
    this.textarea.value = '';
    this.textarea.hidden = true;
    this.gutter.hidden = true;
    this.chip.hidden = false;
    this.chip.querySelector('[data-ed-chip-text]')!.textContent = fmt(this.strings.fileLoaded, {
      name: file.name,
      size: formatBytes(file.size, this.opts.lang),
    });
    this.refresh();
  }

  async loadFile(file: File) {
    this.example = false;
    if (this.opts.onFile?.(file)) return;
    if (file.size > LARGE) this.showFile(file);
    else this.setValue(await file.text());
    this.opts.onChange?.('file');
  }

  clear() {
    this.example = false;
    this.setValue('');
  }

  focus() {
    this.textarea.focus();
  }

  private setInfo(text: string) {
    this.info.textContent = text;
  }

  private refresh() {
    const v = this.textarea.value;
    let lines = 1;
    for (let i = v.indexOf('\n'); i !== -1; i = v.indexOf('\n', i + 1)) lines++;
    this.lineCount = lines;
    const empty = this.isEmpty;
    for (const b of this.root.querySelectorAll<HTMLButtonElement>('[data-ed-copy], [data-ed-download]')) b.disabled = empty || !!this.file;
    if (this.file) this.setInfo('');
    else if (this.full !== null)
      // Tegnantal frem for bytes: at regne bytes ud for mange MB låser siden (Base64 og JSON er næsten altid ASCII).
      this.setInfo(fmt(this.strings.preview, { shown: formatBytes(PREVIEW, this.opts.lang), total: formatBytes(this.full.length, this.opts.lang) }));
    else if (!empty) this.setInfo(fmt(lines === 1 ? this.strings.line : this.strings.lines, { lines: lines.toLocaleString(this.opts.lang), size: formatBytes(v.length < 200_000 ? new Blob([v]).size : v.length, this.opts.lang) }));
    else this.setInfo('');
    this.gutter.style.minWidth = `${Math.max(2, String(lines).length) + 1.5}ch`;
    this.drawGutter();
  }

  /** Tegner kun linjenumrene for de synlige linjer og flytter dem i takt med feltets rulning. */
  private drawGutter() {
    const ta = this.textarea;
    const lh = parseFloat(getComputedStyle(ta).lineHeight) || 20;
    const first = Math.floor(ta.scrollTop / lh);
    const count = Math.ceil(ta.clientHeight / lh) + 2;
    const last = Math.min(this.lineCount, first + count);
    const nums: number[] = [];
    for (let n = first + 1; n <= last; n++) nums.push(n);
    this.gutter.textContent = nums.join('\n') || '1';
    this.gutter.style.transform = `translateY(${first * lh - ta.scrollTop}px)`;
  }

  private async copy(button: HTMLButtonElement) {
    try {
      await navigator.clipboard.writeText(this.value);
      this.opts.onCopied?.();
      const label = this.strings.copy;
      button.textContent = `${this.strings.copied} ✓`;
      clearTimeout(this.copyTimer);
      this.copyTimer = window.setTimeout(() => (button.textContent = label), 2000);
    } catch {
      this.setInfo(this.strings.copyFailed);
    }
  }

  private download() {
    const blob = new Blob([this.value], { type: this.opts.downloadType?.() ?? 'text/plain;charset=utf-8' });
    downloadBlob(blob, this.opts.downloadName?.() ?? 'resultat.txt');
  }
}

export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
