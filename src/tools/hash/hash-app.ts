// Hash-generator (DevKit): tekst eller fil hashes i Web Worker (filer i bidder), vises som hex/HEX/Base64 og kan
// sammenlignes med en forventet hash. Kun valg af algoritmer og visning gemmes (localStorage); inddata og nøgle aldrig.
import { fmt } from '../../i18n/format';
import { cleanBase64, decodeClean, encodeBytes } from '../../lib/devkit/base64';
import { Editor, formatBytes } from '../../lib/devkit/editor';
import { algsForLength, HASH_ALGS, parseExpected, sameBytes, toHex, type HashAlg } from '../../lib/devkit/hash';
import { attachProgress } from '../../lib/devkit/progress';
import { DevSession } from '../../lib/devkit/session';
import { DevWorker, Superseded } from '../../lib/devkit/worker-client';

type Strings = Record<string, string> & { algNames: Record<HashAlg, string>; cleared: string; clearedClipboard: string };

const SETTINGS_KEY = 'nocloudkit:devkit-hash';
const EXAMPLE: Record<string, string> = { da: 'Hej fra NoCloudKit', en: 'Hello from NoCloudKit' };

export function initHashTool(root: HTMLElement) {
  const lang = root.dataset.lang ?? 'da';
  const s = JSON.parse(root.dataset.strings ?? '{}') as Strings;
  const $ = <T extends Element>(sel: string) => root.querySelector<T>(sel)!;

  const worker = new DevWorker();
  attachProgress(root, worker, () => showResults(null));
  const session = new DevSession(root, () => clearAll(), s);
  let file: File | null = null;
  let timer = 0;
  let digests: Partial<Record<HashAlg, Uint8Array>> | null = null;

  const input = new Editor($('#hash-input').closest<HTMLElement>('[data-editor]')!, {
    lang,
    onChange: (source) => {
      if (source !== 'file') file = null;
      schedule(source === 'paste' ? 0 : 200);
    },
    onRun: () => void run(),
    // Filer vises aldrig i feltet: de hashes som bytes, i bidder.
    onFile: (f) => {
      file = f;
      input.showFile(f);
      void run();
      return true;
    },
  });

  const results = $<HTMLElement>('[data-results]');
  const hashed = $<HTMLElement>('[data-hashed]');
  const hmacBox = $<HTMLInputElement>('[data-hmac]');
  const keyField = $<HTMLInputElement>('#hash-key');
  const keyB64 = $<HTMLInputElement>('[data-key-b64]');
  const keyError = $<HTMLElement>('[data-key-error]');
  const expected = $<HTMLInputElement>('#hash-expected');
  const compare = $<HTMLElement>('[data-compare]');

  const algs = () => [...root.querySelectorAll<HTMLInputElement>('input[name="alg"]:checked')].map((i) => i.value as HashAlg);
  const format = () => root.querySelector<HTMLInputElement>('input[name="hash-format"]:checked')?.value ?? 'hex';
  const show = (b: Uint8Array) => (format() === 'base64' ? encodeBytes(b) : toHex(b, format() === 'HEX'));

  function loadSettings() {
    try {
      const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? 'null') as { algs?: string[]; format?: string } | null;
      if (!saved) return;
      if (Array.isArray(saved.algs)) for (const i of root.querySelectorAll<HTMLInputElement>('input[name="alg"]')) i.checked = saved.algs.includes(i.value);
      const f = root.querySelector<HTMLInputElement>(`input[name="hash-format"][value="${saved.format}"]`);
      if (f) f.checked = true;
    } catch {
      /* standardindstillinger */
    }
  }
  function saveSettings() {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({ algs: algs(), format: format() }));
    } catch {
      /* ignoreres */
    }
  }

  function schedule(delay: number) {
    clearTimeout(timer);
    timer = window.setTimeout(() => void run(), delay);
  }

  /** HMAC-nøglen som bytes, null uden HMAC, eller undefined ved ugyldig Base64. */
  function hmacKey(): Uint8Array | null | undefined {
    keyError.hidden = true;
    if (!hmacBox.checked) return null;
    if (!keyB64.checked) return new TextEncoder().encode(keyField.value);
    const c = cleanBase64(keyField.value);
    if (!c.ok) {
      keyError.hidden = false;
      return undefined;
    }
    return decodeClean(c.value.data);
  }

  async function run() {
    clearTimeout(timer);
    const key = hmacKey();
    const chosen = algs();
    // Tom tekst har også en hash, men den vises først, når der er indhold eller en fil.
    if (key === undefined || !chosen.length || (input.isEmpty && !file)) {
      worker.reset();
      showResults(null);
      return;
    }
    try {
      const r = await worker.run<'hashed'>({ type: 'hash', text: file ? undefined : input.value, file: file ?? undefined, algs: chosen, key });
      digests = r.digests;
      hashed.textContent = fmt(key ? s.hashedHmac : s.hashed, { size: formatBytes(r.bytes, lang) });
      showResults(r.digests, !!key);
    } catch (e) {
      if (!(e instanceof Superseded)) throw e;
    }
  }

  function showResults(d: Partial<Record<HashAlg, Uint8Array>> | null, hmac = hmacBox.checked) {
    digests = d;
    results.replaceChildren();
    if (!d) {
      hashed.textContent = '';
      updateCompare();
      return;
    }
    for (const a of HASH_ALGS) {
      const bytes = d[a];
      if (!bytes) continue;
      const li = document.createElement('li');
      li.dataset.alg = a;
      const head = document.createElement('div');
      head.className = 'hash-head';
      const name = document.createElement('span');
      name.textContent = hmac ? `HMAC-${s.algNames[a]}` : s.algNames[a];
      const copy = document.createElement('button');
      copy.type = 'button';
      copy.className = 'link-button';
      copy.textContent = s.copy;
      copy.setAttribute('aria-label', `${s.copy} ${name.textContent}`);
      const code = document.createElement('code');
      code.textContent = show(bytes);
      copy.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(code.textContent ?? '');
          session.markCopied();
          copy.textContent = `${s.copied} ✓`;
          setTimeout(() => (copy.textContent = s.copy), 2000);
        } catch {
          /* brugeren kan markere teksten */
        }
      });
      head.append(name, copy);
      li.append(head, code);
      results.append(li);
    }
    updateCompare();
  }

  function updateCompare() {
    for (const li of results.querySelectorAll('li')) li.classList.remove('match');
    const text = expected.value.trim();
    compare.hidden = !text;
    if (!text) return;
    const want = parseExpected(text);
    if (!want) {
      compare.className = 'notice notice-warn';
      compare.textContent = s.notHash;
      return;
    }
    const hit = digests ? HASH_ALGS.find((a) => digests![a] && sameBytes(digests![a]!, want)) : undefined;
    if (hit) {
      compare.className = 'notice notice-ok';
      compare.textContent = fmt(s.match, { alg: s.algNames[hit] });
      results.querySelector(`li[data-alg="${hit}"]`)?.classList.add('match');
      return;
    }
    compare.className = 'notice notice-danger';
    const fits = algsForLength(want.length).filter((a) => !digests?.[a]);
    compare.textContent = s.noMatch + (fits.length ? ` ${fmt(s.noMatchHint, { algs: fits.map((a) => s.algNames[a]).join(', ') })}` : '');
  }

  root.addEventListener('change', (e) => {
    const t = e.target as HTMLInputElement;
    if (t.name === 'alg' || t.name === 'hash-format') saveSettings();
    if (t === hmacBox) $<HTMLElement>('[data-hmac-fields]').hidden = !hmacBox.checked;
    if (t.name === 'hash-format' && digests) showResults(digests);
    else if (t.name === 'alg' || t === hmacBox || t === keyB64) void run();
  });
  keyField.addEventListener('input', () => schedule(200));
  expected.addEventListener('input', updateCompare);
  $('[data-run]').addEventListener('click', () => void run());

  function clearAll() {
    clearTimeout(timer);
    worker.reset();
    file = null;
    input.clear();
    keyField.value = '';
    expected.value = '';
    showResults(null);
  }

  loadSettings();
  input.setExample(EXAMPLE[lang] ?? EXAMPLE.da!);
  void run();
}
