// Base64 (DevKit): retningen gættes (eller vælges), tekst og filer kodes og afkodes i Web Worker, afkodede filer
// får en gættet filtype og evt. billedforhåndsvisning. Kun indstillingerne gemmes; inddata aldrig.
import { fmt } from '../../i18n/format';
import { guessDirection, type Direction } from '../../lib/devkit/base64';
import { Editor, downloadBlob, formatBytes, LARGE } from '../../lib/devkit/editor';
import { DevSession } from '../../lib/devkit/session';
import { attachProgress } from '../../lib/devkit/progress';
import { DevWorker, Superseded } from '../../lib/devkit/worker-client';

type Strings = Record<string, string> & { errors: Record<string, string>; cleared: string; clearedClipboard: string };

const SETTINGS_KEY = 'nocloudkit:devkit-base64';
const LIVE_LIMIT = 1_000_000;
const EXAMPLE: Record<string, string> = { da: 'Hej fra NoCloudKit – æøå og 🙂', en: 'Hello from NoCloudKit – café and 🙂' };

export function initBase64Tool(root: HTMLElement) {
  const lang = root.dataset.lang ?? 'da';
  const s = JSON.parse(root.dataset.strings ?? '{}') as Strings;
  const $ = <T extends Element>(sel: string) => root.querySelector<T>(sel)!;

  const worker = new DevWorker();
  attachProgress(root, worker, () => resetOutput());
  const session = new DevSession(root, () => clearAll(), s);

  /** En valgt fil, der skal kodes (eller afkodes) som den er. */
  let file: File | null = null;
  let timer = 0;
  let outName = s.downloadName;
  let blobUrl: string | null = null;
  let decoded: { bytes: ArrayBuffer; mime: string; ext: string } | null = null;

  const input = new Editor($('#b64-input').closest<HTMLElement>('[data-editor]')!, {
    lang,
    onChange: (source) => onInput(source),
    onRun: () => void run(),
    onFile: (f) => {
      file = f;
      input.showFile(f);
      void run();
      return true;
    },
  });
  const output = new Editor($('#b64-output').closest<HTMLElement>('[data-editor]')!, {
    lang,
    onCopied: () => session.markCopied(),
    downloadName: () => outName,
  });

  const info = $<HTMLElement>('[data-info]');
  const errorEl = $<HTMLElement>('[data-error]');
  const guessEl = $<HTMLElement>('[data-guess]');
  const binary = $<HTMLElement>('[data-binary]');
  const textOut = $<HTMLElement>('[data-text-out]');
  const image = $<HTMLImageElement>('[data-image]');
  const fileButton = $<HTMLButtonElement>('[data-download-file]');
  const opt = (name: string) => $<HTMLInputElement>(`[data-opt="${name}"]`);
  const chosen = () => (root.querySelector<HTMLInputElement>('input[name="b64-dir"]:checked')?.value ?? 'auto') as 'auto' | Direction;

  function loadSettings() {
    try {
      const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? 'null') as Record<string, boolean> | null;
      if (saved) for (const k of ['url', 'wrap', 'dataUri']) opt(k).checked = !!saved[k];
    } catch {
      /* standardindstillinger */
    }
  }
  function saveSettings() {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({ url: opt('url').checked, wrap: opt('wrap').checked, dataUri: opt('dataUri').checked }));
    } catch {
      /* ignoreres */
    }
  }

  function resetOutput() {
    info.hidden = true;
    errorEl.hidden = true;
    binary.hidden = true;
    textOut.hidden = false;
    output.clear();
    decoded = null;
    if (blobUrl) URL.revokeObjectURL(blobUrl);
    blobUrl = null;
    image.removeAttribute('src');
    image.hidden = true;
  }

  function onInput(source: 'input' | 'paste' | 'file' | 'clear') {
    clearTimeout(timer);
    if (source !== 'file') file = null;
    if (source === 'clear' || input.isEmpty) {
      worker.reset();
      resetOutput();
      guessEl.hidden = true;
      return;
    }
    if (source === 'paste' || input.file) void run();
    else if (input.value.length <= LIVE_LIMIT) timer = window.setTimeout(() => void run(), 250);
  }

  /** Retningen: valgt, eller gættet ud fra indholdet. En valgt binær fil kodes. */
  async function direction(): Promise<Direction> {
    const c = chosen();
    guessEl.hidden = true;
    if (c !== 'auto') return c;
    let d: Direction;
    if (file) {
      d = file.size <= LARGE && /\.(b64|base64|txt)$/i.test(file.name) ? guessDirection(await file.text()) : 'encode';
      if (d === 'encode') {
        guessEl.hidden = false;
        guessEl.textContent = s.fileEncode;
        return d;
      }
    } else if (input.file) {
      d = (await worker.run<'b64-guess'>({ type: 'b64-guess', text: await input.file.slice(0, 1_000_000).text() })).direction;
    } else d = guessDirection(input.value);
    guessEl.hidden = false;
    guessEl.textContent = d === 'decode' ? s.guessedDecode : s.guessedEncode;
    return d;
  }

  async function run() {
    clearTimeout(timer);
    if (input.isEmpty && !file) {
      resetOutput();
      return;
    }
    try {
      const dir = await direction();
      const source = file ?? input.file;
      if (dir === 'encode') {
        const r = await worker.run<'b64-encoded'>({
          type: 'b64-encode',
          text: source ? undefined : input.value,
          file: source ?? undefined,
          url: opt('url').checked,
          wrap: opt('wrap').checked,
          asDataUri: opt('dataUri').checked,
        });
        resetOutput();
        outName = s.downloadName;
        output.setValue(r.output);
        info.hidden = false;
        info.textContent = fmt(s.encoded, { input: formatBytes(r.inputBytes, lang), output: formatBytes(r.output.length, lang) });
        return;
      }
      const r = await worker.run<'b64-decoded'>({ type: 'b64-decode', text: source ? undefined : input.value, file: source ?? undefined });
      resetOutput();
      if (!r.ok) {
        errorEl.hidden = false;
        errorEl.textContent = fmt(s.errors[r.error.code] ?? r.error.code, {
          found: r.error.found ?? '',
          line: r.error.line.toLocaleString(lang),
          column: r.error.column.toLocaleString(lang),
        });
        return;
      }
      const variant = r.variant === 'url' ? s.variantUrl : s.variantStandard;
      const size = formatBytes(r.bytes.byteLength, lang);
      decoded = { bytes: r.bytes, mime: r.sniffed.mime, ext: r.sniffed.ext };
      info.hidden = false;
      if (r.text !== null) {
        outName = `${s.decodedName}.${r.sniffed.ext}`;
        output.setValue(r.text);
        info.textContent = fmt(s.decodedText, { size, variant });
        return;
      }
      info.textContent = fmt(s.decodedBinary, { type: `${r.sniffed.ext.toUpperCase()} (${r.sniffed.mime})`, size, variant });
      textOut.hidden = true;
      binary.hidden = false;
      fileButton.textContent = fmt(s.downloadFile, { ext: r.sniffed.ext });
      if (r.sniffed.image) {
        blobUrl = URL.createObjectURL(new Blob([r.bytes], { type: r.sniffed.mime }));
        image.src = blobUrl;
        image.hidden = false;
      }
    } catch (e) {
      if (e instanceof Superseded) return;
      throw e;
    }
  }

  fileButton.addEventListener('click', () => {
    if (decoded) downloadBlob(new Blob([decoded.bytes], { type: decoded.mime }), `${s.decodedName}.${decoded.ext}`);
  });
  root.addEventListener('change', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.name === 'b64-dir' || t.dataset.opt) {
      if (t.dataset.opt) saveSettings();
      if (!input.isEmpty || file) void run();
    }
  });
  $('[data-run]').addEventListener('click', () => void run());

  function clearAll() {
    clearTimeout(timer);
    worker.reset();
    file = null;
    input.clear();
    guessEl.hidden = true;
    resetOutput();
  }

  loadSettings();
  input.setExample(EXAMPLE[lang] ?? EXAMPLE.da!);
  void run();
}
