// Klientlogik for stregkode-generatoren. Validering i lib/barcode.ts, tegning med jsbarcode. Alt sker i browseren.
import JsBarcode from 'jsbarcode';
import {
  GTIN_BAR_HEIGHT_MODULES,
  GTIN_LENGTHS,
  QUIET_ZONE_MODULES,
  barcodeWidthMm,
  prepareBarcode,
  type BarcodeFormat,
} from '../../lib/barcode';
import { buildImagePdf, rgbaToRgb } from '../../lib/pdf';
import { download, resetFields } from '../../lib/browser';
import { fmt } from '../../i18n/format';

type Strings = {
  msg: Record<
    | 'empty'
    | 'ready'
    | 'computed'
    | 'valid'
    | 'checksum'
    | 'useCorrect'
    | 'length'
    | 'chars'
    | 'uppercased'
    | 'exportError'
    | 'validCheck'
    | 'copied'
    | 'copyError',
    string
  >;
  formats: Record<BarcodeFormat, string>;
  hints: Record<BarcodeFormat, string>;
};

/** PNG laves i 4 gange skærmstørrelse, så den står skarpt på tryk. */
const PNG_SCALE = 4;
const FONT_SIZE = 18;
const MARGIN = 10;
const TEXT_MARGIN = 4;
/** Opløsning i PDF'en: px pr. modul. Bredden i mm styres af GS1-modulbredden, ikke af px. */
const PDF_MODULE_PX = 8;
/** "Husk indstillinger": format, højde, stregbredde, forstørrelse og tekst. Selve indholdet gemmes ikke. */
const SETTINGS_STORAGE_KEY = 'nocloudkit:barcode-design';

interface SavedSettings {
  format: BarcodeFormat;
  height: string;
  barWidth: string;
  scale: string;
  showText: boolean;
}

export function initBarcodeTool(root: HTMLElement): void {
  resetFields(root);
  const { msg, formats, hints } = JSON.parse(root.dataset.strings ?? '{}') as Strings;
  const fileBase = root.dataset.fileBase ?? 'barcode';
  const $ = <T extends Element>(sel: string) => root.querySelector<T>(sel)!;

  const form = $<HTMLFormElement>('[data-form]');
  const valueInput = $<HTMLInputElement>('#bc-value');
  const hintEl = $<HTMLElement>('[data-hint]');
  const checkEl = $<HTMLElement>('[data-check]');
  const fixButton = $<HTMLButtonElement>('[data-fix]');
  const svg = $<SVGSVGElement>('[data-barcode]');
  const statusEl = $<HTMLElement>('[data-status]');
  const settings = $<HTMLElement>('[data-settings]');
  const exportButtons = [...root.querySelectorAll<HTMLButtonElement>('[data-export]')];
  const copyButton = $<HTMLButtonElement>('[data-copy]');
  const pdfScale = $<HTMLSelectElement>('#bc-pdf-scale');
  const copiedEl = $<HTMLElement>('[data-copied]');
  const actionButtons = [...exportButtons, copyButton];

  let current: { format: BarcodeFormat; value: string } | null = null;
  let corrected = '';
  // Sidste tegnede tilstand. I WebKit udløser et klik på "Brug X" først blur/change på feltet;
  // tegnes der om uden grund, skjules knappen et øjeblik, og WebKit dropper klikket.
  let lastKey = '';
  /** Eksport-lås: én fil ad gangen; ændres stregkoden undervejs, hentes intet. */
  let exporting = false;
  let copiedTimer: ReturnType<typeof setTimeout> | undefined;

  const setting = (name: string) => root.querySelector<HTMLInputElement>(`[name="${name}"]`)!;

  function selectedFormat(): BarcodeFormat {
    return (form.querySelector<HTMLInputElement>('input[name="format"]:checked')?.value ?? 'EAN13') as BarcodeFormat;
  }

  function renderOptions(format: BarcodeFormat, scale = 1): JsBarcode.Options {
    return {
      format,
      displayValue: setting('showText').checked,
      height: Number(setting('height').value) * scale,
      width: Number(setting('barWidth').value) * scale,
      margin: MARGIN * scale,
      fontSize: FONT_SIZE * scale,
      textMargin: TEXT_MARGIN * scale,
      font: 'monospace',
      background: '#ffffff',
      lineColor: '#000000',
    };
  }

  function setStatus(kind: 'neutral' | 'ok' | 'danger', text: string, state: string) {
    statusEl.className = `notice notice-${kind}`;
    statusEl.textContent = text;
    statusEl.dataset.state = state;
  }

  function setCheck(kind: 'ok' | 'warn' | 'danger' | 'neutral' | null, text = '', state = '') {
    checkEl.hidden = !kind;
    checkEl.className = kind ? `notice notice-${kind}` : 'notice';
    checkEl.textContent = text;
    checkEl.dataset.state = state;
  }

  function refreshButtons() {
    for (const b of actionButtons) b.disabled = !current || exporting;
  }

  function clearBarcode() {
    current = null;
    svg.replaceChildren();
    for (const a of ['viewBox', 'width', 'height', 'style', 'x', 'y']) svg.removeAttribute(a);
    refreshButtons();
  }

  function syncOutputs() {
    for (const out of root.querySelectorAll<HTMLOutputElement>('[data-out]')) out.textContent = setting(out.dataset.out!).value;
  }

  function update() {
    syncOutputs();
    const format = selectedFormat();
    const key = [format, valueInput.value, setting('showText').checked, setting('height').value, setting('barWidth').value].join('|');
    if (key === lastKey) return;
    lastKey = key;
    hintEl.textContent = hints[format];
    const p = prepareBarcode(format, valueInput.value);
    fixButton.hidden = p.ok || p.reason !== 'checksum';

    if (!p.ok) {
      clearBarcode();
      if (p.reason === 'empty') {
        setCheck(null);
        setStatus('neutral', msg.empty, 'empty');
        return;
      }
      if (p.reason === 'checksum') {
        corrected = p.corrected;
        setCheck('danger', fmt(msg.checksum, { given: p.given, correct: p.correct }), 'checksum');
        fixButton.textContent = fmt(msg.useCorrect, { correct: p.correct });
      } else if (p.reason === 'length') {
        const [short, full] = GTIN_LENGTHS[format]!;
        setCheck('danger', fmt(msg.length, { format: formats[format], short, full }), 'length');
      } else {
        setCheck('danger', fmt(msg.chars, { format: formats[format], chars: p.chars.join(' ') }), 'chars');
      }
      setStatus('neutral', msg.empty, 'invalid');
      return;
    }

    if (p.check === 'computed') setCheck('neutral', fmt(msg.computed, { digit: p.digit! }), 'computed');
    else if (p.check === 'valid') setCheck('ok', fmt(msg.valid, { digit: p.digit! }), 'valid');
    else if (p.uppercased) setCheck('neutral', msg.uppercased, 'uppercased');
    else setCheck(null);

    try {
      JsBarcode(svg, p.value, renderOptions(format));
    } catch (err) {
      console.error(err);
      clearBarcode();
      setStatus('danger', msg.exportError, 'error');
      return;
    }
    // jsbarcode sætter kun width/height; viewBox gør, at forhåndsvisningen kan skalere ned på mobil.
    svg.setAttribute('viewBox', `0 0 ${svg.getAttribute('width')} ${svg.getAttribute('height')}`.replace(/px/g, ''));
    svg.style.removeProperty('transform');
    current = { format, value: p.value };
    refreshButtons();
    // EAN/UPC: kontrolcifferet er beregnet eller tjekket – det er det, brugeren skal kunne stole på.
    setStatus('ok', p.check ? msg.validCheck : msg.ready, 'ready');
  }

  function pngBlob(code: { format: BarcodeFormat; value: string }): Promise<Blob> {
    const canvas = document.createElement('canvas');
    JsBarcode(canvas, code.value, renderOptions(code.format, PNG_SCALE));
    return new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Tomt billede'))), 'image/png'),
    );
  }

  /**
   * Stregkoden tegnet i hele moduler med GS1-stillezoner, så PDF'en kan placeres i ægte målestok.
   * EAN/UPC får den nominelle højde; Code 128/39 følger forholdet fra indstillingerne.
   */
  function pdfCanvas(code: { format: BarcodeFormat; value: string }): HTMLCanvasElement {
    const w = PDF_MODULE_PX;
    const showText = setting('showText').checked;
    const [left, right] = QUIET_ZONE_MODULES[code.format];
    // Med tekst lægger jsbarcode faste blokke (i moduler) til de yderste cifre i stillezonen: EAN-13 12 til venstre, UPC-A 8 + 8.
    const [textLeft, textRight] = !showText ? [0, 0] : code.format === 'EAN13' ? [12, 0] : code.format === 'UPC' ? [8, 8] : [0, 0];
    const heightModules = GTIN_LENGTHS[code.format]
      ? GTIN_BAR_HEIGHT_MODULES
      : Math.round(Number(setting('height').value) / Number(setting('barWidth').value));
    const fontSize = 8 * w;
    const marginTop = 2 * w;
    const height = heightModules * w;
    const source = document.createElement('canvas');
    JsBarcode(source, code.value, {
      format: code.format,
      displayValue: showText,
      width: w,
      height,
      margin: 0,
      marginLeft: Math.max(0, left - textLeft) * w,
      marginRight: Math.max(0, right - textRight) * w,
      marginTop,
      marginBottom: 2 * w,
      fontSize,
      textMargin: w,
      font: 'monospace',
      background: '#ffffff',
      lineColor: '#000000',
    });

    // EAN-13: jsbarcodes cifferblok (12) er ét modul bredere end GS1's venstre stillezone (11). Skær modulet væk,
    // og tegn det første ciffer igen på GS1-pladsen lige til venstre for startmarkeringen.
    const excess = Math.max(0, textLeft - left);
    if (!excess) return source;
    const canvas = document.createElement('canvas');
    canvas.width = source.width - excess * w;
    canvas.height = source.height;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(source, -excess * w, 0);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, marginTop + height, left * w, canvas.height - marginTop - height);
    ctx.fillStyle = '#000000';
    ctx.font = `${fontSize}px monospace`;
    ctx.textAlign = 'right';
    ctx.fillText(code.value[0], (left - 1) * w, marginTop + height + w + fontSize);
    return canvas;
  }

  async function pdfBlob(code: { format: BarcodeFormat; value: string }): Promise<Blob> {
    const canvas = pdfCanvas(code);
    const modules = canvas.width / PDF_MODULE_PX;
    const image = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
    const pdf = await buildImagePdf({
      rgb: rgbaToRgb(image.data),
      width: canvas.width,
      height: canvas.height,
      imageMm: barcodeWidthMm(modules, Number(pdfScale.value)),
      title: fileBase,
    });
    return new Blob([pdf as BlobPart], { type: 'application/pdf' });
  }

  async function onExport(kind: string) {
    const code = current;
    if (!code || exporting) return;
    exporting = true;
    refreshButtons();
    const name = `${fileBase}-${code.value.replace(/[^\w-]+/g, '_')}`;
    try {
      if (kind === 'svg') {
        const clone = svg.cloneNode(true) as SVGSVGElement;
        for (const a of ['role', 'aria-label', 'data-barcode', 'style']) clone.removeAttribute(a);
        for (const a of [...clone.attributes]) if (a.name.startsWith('data-astro')) clone.removeAttribute(a.name);
        clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        const xml = `<?xml version="1.0" encoding="UTF-8"?>\n${new XMLSerializer().serializeToString(clone)}`;
        if (code === current) download(new Blob([xml], { type: 'image/svg+xml' }), `${name}.svg`);
      } else if (kind === 'pdf') {
        const blob = await pdfBlob(code);
        if (code === current) download(blob, `${name}.pdf`);
      } else {
        const blob = await pngBlob(code);
        // Er stregkoden ændret, mens filen blev lavet, hentes intet.
        if (code === current) download(blob, `${name}.png`);
      }
    } catch (err) {
      console.error(err);
      setStatus('danger', msg.exportError, 'export-error');
    } finally {
      exporting = false;
      refreshButtons();
    }
  }

  /** Safari kræver, at clipboard.write kaldes direkte i klikket med et Promise på billedet. */
  function onCopy() {
    const code = current;
    if (!code || exporting) return;
    exporting = true;
    refreshButtons();
    const png = pngBlob(code).then((blob) => {
      if (code !== current) throw new Error('stale');
      return blob;
    });
    png.catch(() => {});
    navigator.clipboard
      .write([new ClipboardItem({ 'image/png': png })])
      .then(() => {
        copiedEl.textContent = msg.copied;
        copiedEl.hidden = false;
        clearTimeout(copiedTimer);
        copiedTimer = setTimeout(() => (copiedEl.hidden = true), 3000);
      })
      .catch(async (err) => {
        const stale = await png.then(
          () => false,
          (e: Error) => e.message === 'stale',
        );
        if (stale) return;
        console.error(err);
        setStatus('danger', msg.copyError, 'copy-error');
      })
      .finally(() => {
        exporting = false;
        refreshButtons();
      });
  }

  fixButton.addEventListener('click', () => {
    valueInput.value = corrected;
    update();
    valueInput.focus();
  });
  const rememberInput = $<HTMLInputElement>('#bc-remember');

  // localStorage kan være blokeret – siden skal virke uanset.
  function saveSettings() {
    if (!rememberInput.checked) return;
    const saved: SavedSettings = {
      format: selectedFormat(),
      height: setting('height').value,
      barWidth: setting('barWidth').value,
      scale: pdfScale.value,
      showText: setting('showText').checked,
    };
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(saved));
    } catch {
      // Ikke tilgængeligt; indstillingerne gemmes bare ikke.
    }
  }

  function restoreSettings() {
    let saved: Partial<SavedSettings> | null = null;
    try {
      saved = JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY) ?? 'null');
    } catch {
      return;
    }
    if (!saved || typeof saved !== 'object') return;
    const radio = form.querySelector<HTMLInputElement>(`input[name="format"][value="${saved.format}"]`);
    if (radio) radio.checked = true;
    // Skydere klemmer selv værdien inden for min/max; ikke-tal ignoreres.
    const setIf = (el: HTMLInputElement, v: unknown) => {
      if (typeof v === 'string' && /^\d+$/.test(v)) el.value = v;
    };
    setIf(setting('height'), saved.height);
    setIf(setting('barWidth'), saved.barWidth);
    if (typeof saved.scale === 'string' && [...pdfScale.options].some((o) => o.value === saved!.scale)) pdfScale.value = saved.scale;
    if (typeof saved.showText === 'boolean') setting('showText').checked = saved.showText;
    rememberInput.checked = true;
  }

  const onEdit = () => {
    saveSettings();
    update();
  };
  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('input', onEdit);
  form.addEventListener('change', onEdit);
  settings.addEventListener('input', (e) => {
    if (e.target !== rememberInput) onEdit();
  });
  pdfScale.addEventListener('change', saveSettings);
  rememberInput.addEventListener('change', () => {
    if (rememberInput.checked) saveSettings();
    else {
      try {
        localStorage.removeItem(SETTINGS_STORAGE_KEY);
      } catch {
        // Intet at gøre.
      }
    }
  });
  restoreSettings();
  for (const b of exportButtons) b.addEventListener('click', () => void onExport(b.dataset.export!));
  copyButton.hidden = !(typeof ClipboardItem !== 'undefined' && typeof navigator.clipboard?.write === 'function');
  copyButton.addEventListener('click', onCopy);

  root.dataset.ready = 'true';
  update();
}
