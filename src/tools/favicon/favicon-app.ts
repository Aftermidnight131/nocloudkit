// Klientlogik for favicon-generatoren. Alle ikoner tegnes på canvas i browseren, og ZIP-filen bygges lokalt.
import { buildHeadSnippet, buildManifest, fitContain, ICO_SIZES, MIN_SOURCE_PX, outsideSafeZone, PNG_FILES, type FaviconFile } from '../../lib/favicon';
import { buildIco } from '../../lib/ico';
import { buildZip, type ZipEntry } from '../../lib/zip';
import { attachDropzone, download, resetFields } from '../../lib/browser';
import { isSvgFile, readImageFile } from '../../lib/image-file';
import { fmt } from '../../i18n/format';

type Messages = Record<
  'empty' | 'working' | 'ready' | 'smallSource' | 'outsideSafe' | 'imageError' | 'exportError' | 'copied' | 'copyError',
  string
>;

interface Source {
  img: HTMLImageElement;
  width: number;
  height: number;
  /** SVG skalerer uden tab, så der advares ikke om lille størrelse. */
  vector: boolean;
}

/** Andel af indholdet, der må ligge uden for den sikre zone, før der advares (kantudglatning giver lidt). */
const SAFE_ZONE_TOLERANCE = 0.005;
const SAFE_CHECK_PX = 128;

export function initFaviconTool(root: HTMLElement): void {
  resetFields(root);
  const strings = JSON.parse(root.dataset.strings ?? '{}') as { msg: Messages; downloadZip: string };
  const msg = strings.msg;
  const fileBase = root.dataset.fileBase ?? 'favicon';
  const fileCount = Number(root.dataset.fileCount ?? 0);
  const $ = <T extends Element>(sel: string) => root.querySelector<T>(sel)!;

  const form = $<HTMLFormElement>('[data-form]');
  const settings = $<HTMLElement>('[data-settings]');
  const sourceInput = $<HTMLInputElement>('#fav-source');
  const sourcePreview = $<HTMLImageElement>('[data-source-preview]');
  const exampleNote = $<HTMLElement>('[data-example-note]');
  const nameInput = $<HTMLInputElement>('#fav-name');
  const shortInput = $<HTMLInputElement>('#fav-short');
  const themeInput = $<HTMLInputElement>('#fav-theme');
  const useBg = $<HTMLInputElement>('#fav-use-bg');
  const bgInput = $<HTMLInputElement>('#fav-bg');
  const paddingInput = $<HTMLInputElement>('#fav-padding');
  const paddingOut = $<HTMLOutputElement>('[data-padding-out]');
  const statusEl = $<HTMLElement>('[data-status]');
  const warningsEl = $<HTMLElement>('[data-warnings]');
  const downloadButton = $<HTMLButtonElement>('[data-download]');
  const copyButton = $<HTMLButtonElement>('[data-copy-html]');
  const copiedEl = $<HTMLElement>('[data-copied]');
  const htmlEl = $<HTMLElement>('[data-html]');
  const percent = new Intl.NumberFormat(root.dataset.lang ?? 'da', { style: 'percent' });

  let source: Source | null = null;
  let frame = 0;
  let exporting = false;

  function setStatus(kind: 'neutral' | 'ok' | 'danger', text: string, state: string) {
    statusEl.className = `notice notice-${kind}`;
    statusEl.textContent = text;
    statusEl.dataset.state = state;
  }

  function setReady(ready: boolean) {
    downloadButton.disabled = !ready || exporting;
    copyButton.disabled = !ready;
  }

  const background = () => (useBg.checked ? bgInput.value : null);
  const padding = () => Number(paddingInput.value);

  /** Tegner kilden i et kvadrat. Apple- og maskable-ikoner får altid fuld baggrund (de må ikke være gennemsigtige). */
  function draw(size: number, kind: FaviconFile['kind'] | 'ico', withBackground = true): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.imageSmoothingQuality = 'high';
    const opaque = kind === 'apple' || kind === 'maskable';
    const bg = background() ?? (opaque ? '#ffffff' : null);
    if (bg && withBackground) {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, size, size);
    }
    const pad = kind === 'maskable' ? padding() : 0;
    const r = fitContain(source!.width, source!.height, size, pad);
    ctx.drawImage(source!.img, r.x, r.y, r.w, r.h);
    return canvas;
  }

  function renderWarnings() {
    warningsEl.replaceChildren();
    const add = (text: string, key: string) => {
      const p = document.createElement('p');
      p.className = 'notice notice-warn';
      p.dataset.warning = key;
      p.textContent = text;
      warningsEl.append(p);
    };
    if (!source) return;
    if (!source.vector && Math.min(source.width, source.height) < MIN_SOURCE_PX) {
      add(fmt(msg.smallSource, { w: source.width, h: source.height }), 'small');
    }
    // Den sikre zone tjekkes på selve indholdet uden baggrund: ligger noget synligt uden for cirklen på 80 %?
    const content = draw(SAFE_CHECK_PX, 'maskable', false);
    const data = content.getContext('2d')!.getImageData(0, 0, SAFE_CHECK_PX, SAFE_CHECK_PX).data;
    const alpha = new Uint8Array(SAFE_CHECK_PX * SAFE_CHECK_PX);
    for (let i = 0; i < alpha.length; i++) alpha[i] = data[i * 4 + 3];
    if (outsideSafeZone(alpha, SAFE_CHECK_PX) > SAFE_ZONE_TOLERANCE) add(msg.outsideSafe, 'safe-zone');
  }

  function render() {
    cancelAnimationFrame(frame);
    paddingOut.textContent = percent.format(padding());
    bgInput.disabled = !useBg.checked;
    const theme = themeInput.value;
    htmlEl.textContent = buildHeadSnippet(theme);
    for (const t of root.querySelectorAll<HTMLElement>('[data-tab-title]')) t.textContent = nameInput.value;
    $<HTMLElement>('[data-app-name]').textContent = shortInput.value || nameInput.value;
    if (!source) {
      setReady(false);
      return;
    }
    const tab = draw(32, 'favicon').toDataURL('image/png');
    for (const img of root.querySelectorAll<HTMLImageElement>('[data-tab-icon]')) img.src = tab;
    const maskable = draw(256, 'maskable').toDataURL('image/png');
    $<HTMLImageElement>('[data-app-icon]').src = maskable;
    $<HTMLImageElement>('[data-maskable]').src = maskable;
    renderWarnings();
    setStatus('ok', msg.ready, 'ready');
    setReady(true);
  }

  function schedule() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(render);
  }

  async function loadSource(file: File | undefined, isExample = false) {
    if (!file) return;
    setStatus('neutral', msg.working, 'working');
    try {
      const url = await readImageFile(file);
      const img = new Image();
      img.src = url;
      await img.decode();
      source = { img, width: img.naturalWidth, height: img.naturalHeight, vector: isSvgFile(file) };
      sourcePreview.src = url;
      sourcePreview.hidden = false;
      exampleNote.hidden = !isExample;
      render();
    } catch (err) {
      console.error(err);
      source = null;
      warningsEl.replaceChildren();
      setReady(false);
      setStatus('danger', msg.imageError, 'error');
    }
  }

  function pngBytes(canvas: HTMLCanvasElement): Promise<Uint8Array> {
    return new Promise((resolve, reject) =>
      canvas.toBlob(async (blob) => (blob ? resolve(new Uint8Array(await blob.arrayBuffer())) : reject(new Error('Tomt billede'))), 'image/png'),
    );
  }

  async function onDownload() {
    if (!source || exporting) return;
    exporting = true;
    setReady(true);
    try {
      const entries: ZipEntry[] = [];
      const icoImages = [];
      for (const size of ICO_SIZES) icoImages.push({ size, png: await pngBytes(draw(size, 'ico')) });
      entries.push({ name: 'favicon.ico', data: buildIco(icoImages) });
      for (const f of PNG_FILES) entries.push({ name: f.name, data: await pngBytes(draw(f.size, f.kind)) });
      const enc = new TextEncoder();
      const manifest = buildManifest({
        name: nameInput.value.trim(),
        shortName: shortInput.value.trim(),
        themeColor: themeInput.value,
        backgroundColor: background() ?? '#ffffff',
      });
      entries.push({ name: 'site.webmanifest', data: enc.encode(manifest) });
      entries.push({ name: 'head-snippet.html', data: enc.encode(buildHeadSnippet(themeInput.value)) });
      download(new Blob([buildZip(entries) as BlobPart], { type: 'application/zip' }), `${fileBase}.zip`);
    } catch (err) {
      console.error(err);
      setStatus('danger', msg.exportError, 'export-error');
    } finally {
      exporting = false;
      setReady(!!source);
    }
  }

  async function onCopy() {
    try {
      await navigator.clipboard.writeText(htmlEl.textContent ?? '');
      copiedEl.textContent = msg.copied;
    } catch {
      copiedEl.textContent = msg.copyError;
    }
    copiedEl.hidden = false;
    setTimeout(() => (copiedEl.hidden = true), 3000);
  }

  downloadButton.textContent = fmt(strings.downloadZip, { n: fileCount });
  attachDropzone($<HTMLElement>('[data-dropzone]'), sourceInput, (file) => void loadSource(file));
  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('input', (e) => {
    if (e.target !== sourceInput) schedule();
  });
  settings.addEventListener('input', schedule);
  settings.addEventListener('change', schedule);
  downloadButton.addEventListener('click', () => void onDownload());
  copyButton.addEventListener('click', () => void onCopy());

  // Eksempel ved første visning: sidens eget ikon.
  void (async () => {
    try {
      const svg = await (await fetch(root.dataset.exampleSrc ?? '/icons/icon.svg')).text();
      await loadSource(new File([svg], 'icon.svg', { type: 'image/svg+xml' }), true);
    } catch {
      setStatus('neutral', msg.empty, 'empty');
    }
    root.dataset.ready = 'true';
  })();
}
