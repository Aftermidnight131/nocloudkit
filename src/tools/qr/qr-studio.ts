// QR-studiet: forhåndsvisning, to-trins scan-tjek, design, logo og eksport med tjek af selve filen.
// Bruges af alle værktøjer, der laver QR-koder. Værktøjet leverer kun indholdet via getPayload().
import QRCodeStyling, { type Options } from 'qr-code-styling';
import { toUtf8ByteString } from '../../lib/qr/payload';
import { checkQrContrast, normalizeHex } from '../../lib/qr/contrast';
import { detectMode, makeQr, minPrintSizeMm, quietZonePx, QrTooLongError, type EcLevel } from '../../lib/qr/matrix';
import { buildImagePdf, rgbaToRgb } from '../../lib/pdf';
import { attachDropzone, blobToImageData, download, rasterizeSvg } from '../../lib/browser';
import { readImageFile } from '../../lib/image-file';
import { fmt } from '../../i18n/format';
import { decodeQrAsync, scanCheckAsync } from '../../lib/qr/scan-client';

export type QrMessages = {
  empty: string;
  checking: string;
  verified: string;
  unscannable: string;
  tooLong: string;
  lowContrast: string;
  inverted: string;
  ecAuto: string;
  logoError: string;
  exportError: string;
  fragile: string;
  exportUnscannable: string;
  exportChanged: string;
  copied: string;
  copyError: string;
  printSize: string;
  printSizeLarger: string;
  /** Uden logo må teksterne ikke sige "gør logoet mindre" (besked 032). */
  fragileNoLogo?: string;
  unscannableNoLogo?: string;
  exportUnscannableNoLogo?: string;
};

/** pending: tjekket kører. fail: koden kunne ikke læses i fuld størrelse. */
type CheckLevel = 'pending' | 'verified' | 'fragile' | 'fail';

type StatusKind = 'neutral' | 'ok' | 'warn' | 'danger';

interface Design {
  fg: string;
  bg: string;
  dots: NonNullable<Options['dotsOptions']>['type'];
  corners: NonNullable<Options['cornersSquareOptions']>['type'];
  cornerDots: NonNullable<Options['cornersDotOptions']>['type'];
  /** Gennemsigtig baggrund i PNG/SVG. Scan-tjek og PDF bruger hvid. */
  transparent: boolean;
  logo: string | null;
  logoSize: number;
}

/** Det, "Husk mit design" gemmer. Logoet gemmes ikke. */
type SavedDesign = Pick<Design, 'fg' | 'bg' | 'dots' | 'corners' | 'cornerDots' | 'transparent'>;

const DESIGN_STORAGE_KEY = 'offsky:qr-design';
/** En gennemsigtig kode tjekkes, som om den ligger på hvidt papir. */
const CHECK_BACKGROUND = '#ffffff';

interface Spec {
  payload: string;
  bytes: string;
  ec: EcLevel;
  moduleCount: number;
  design: Design;
  level: CheckLevel;
  /** Brugeren har aktivt valgt "Hent alligevel" for en kode, der ikke kan scannes. */
  override: boolean;
}

export interface QrStudioOptions {
  msg: QrMessages;
  lang: string;
  /** Filnavn uden endelse for PNG/SVG/PDF. */
  fileBase: string;
  /** Det, der skal i QR-koden lige nu, eller null, hvis formularen ikke er udfyldt nok. */
  getPayload: () => string | null;
  /** Kaldes efter hver opdatering, fx så værktøjet kan slå sine egne knapper til og fra. */
  /** Kaldes ved hver opdatering med indholdet og den fejlkorrektion, koden laves med (H med logo, ellers M). */
  onUpdate?: (payload: string | null, ec: EcLevel) => void;
}

export interface QrStudio {
  /** Opdaterer efter en kort pause (til tastetryk). */
  schedule(): void;
  /** Opdaterer med det samme. */
  update(): Promise<void>;
}

const PREVIEW_SIZE = 640;
const PDF_IMAGE_MM = 100;

export function createQrStudio(root: HTMLElement, opts: QrStudioOptions): QrStudio {
  const { msg, lang, fileBase, getPayload, onUpdate } = opts;
  const $ = <T extends Element>(sel: string) => root.querySelector<T>(sel)!;

  const design = $<HTMLDetailsElement>('[data-design]');
  const previewEl = $<HTMLElement>('[data-preview]');
  const statusEl = $<HTMLElement>('[data-status]');
  const warningsEl = $<HTMLElement>('[data-warnings]');
  const ecEl = $<HTMLElement>('[data-ec]');
  const exportButtons = [...root.querySelectorAll<HTMLButtonElement>('[data-export]')];
  const overrideButton = $<HTMLButtonElement>('[data-override]');
  const copyButton = $<HTMLButtonElement>('[data-copy]');
  const copiedEl = $<HTMLElement>('[data-copied]');
  const exportNote = $<HTMLElement>('[data-export-note]');
  const testHint = $<HTMLElement>('[data-test-hint]');
  const printSizeEl = $<HTMLElement>('[data-print-size]');
  const transparentInput = $<HTMLInputElement>('#qr-transparent');
  const transparentNote = $<HTMLElement>('[data-transparent-note]');
  const rememberInput = $<HTMLInputElement>('#qr-remember');
  // Alle knapper, der laver en fil; de låses samlet under eksport.
  const actionButtons = [...exportButtons, copyButton];
  const logoInput = $<HTMLInputElement>('#qr-logo');
  const logoRemove = $<HTMLButtonElement>('[data-logo-remove]');
  const logoSizeField = $<HTMLElement>('[data-logo-size-field]');
  const logoPreview = $<HTMLImageElement>('[data-logo-preview]');
  const dropzone = $<HTMLElement>('[data-dropzone]');
  const pngSize = $<HTMLSelectElement>('[data-png-size]');
  const logoSizeInput = $<HTMLInputElement>('#qr-logo-size');
  const logoSizeOut = $<HTMLOutputElement>('[data-logo-size-out]');
  const percent = new Intl.NumberFormat(lang, { style: 'percent' });

  let logo: string | null = null;
  /** Teksten, der passer til situationen: med logo nævnes logoet, uden logo bruges `…NoLogo`, hvis den findes. */
  const text = (key: 'fragile' | 'unscannable' | 'exportUnscannable') => (!logo && msg[`${key}NoLogo`]) || msg[key];
  let current: Spec | null = null;
  let seq = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let preview: QRCodeStyling | null = null;
  /** Eksport-lås: én fil ad gangen, og ingen knapper aktive imens. */
  let exporting = false;
  /** Tæller ændringer; ændres koden, mens en fil laves, afbrydes eksporten i stedet for at hente den gamle kode. */
  let edits = 0;
  let scheduledKey = '';
  let renderedKey = '';
  let copiedTimer: ReturnType<typeof setTimeout> | undefined;
  /** Knappernes tilstand fra sidste færdige tjek; under et nyt tjek bevares den (se refreshExport). */
  let exportOpen = false;
  /** Afsluttes, når det seneste tjek er færdigt. */
  let checkDone: Promise<void> = Promise.resolve();

  const designField = (name: string) => root.querySelector<HTMLInputElement>(`[name="${name}"]`)!;

  function readDesign(): Design {
    return {
      fg: designField('fg').value,
      bg: designField('bg').value,
      dots: designField('dots').value as Design['dots'],
      corners: designField('corners').value as Design['corners'],
      cornerDots: designField('cornerDots').value as Design['cornerDots'],
      transparent: transparentInput.checked,
      logo,
      logoSize: Number(logoSizeInput.value),
    };
  }

  function optionsFor(spec: Spec, size: number, type: 'svg' | 'canvas'): Options {
    const { design: d } = spec;
    return {
      type,
      width: size,
      height: size,
      margin: quietZonePx(size, spec.moduleCount),
      data: spec.bytes,
      image: d.logo ?? undefined,
      qrOptions: { errorCorrectionLevel: spec.ec, mode: detectMode(spec.bytes) },
      // saveAsBlob: false – logoet er allerede en data:-URL; true fik qr-code-styling til at hente den igen (connect-src).
      imageOptions: { hideBackgroundDots: true, imageSize: d.logoSize, margin: Math.round(size / 160), saveAsBlob: false },
      dotsOptions: { type: d.dots, color: d.fg },
      cornersSquareOptions: { type: d.corners, color: d.fg },
      cornersDotOptions: { type: d.cornerDots, color: d.fg },
      backgroundOptions: { color: d.transparent ? 'transparent' : d.bg },
    };
  }

  function setStatus(kind: StatusKind, text: string, state: string) {
    statusEl.className = `notice notice-${kind}`;
    statusEl.textContent = text;
    statusEl.dataset.state = state;
    markSettled();
  }

  /**
   * `data-settled` er "true", når status gælder den kode, formularen viser lige nu (intet tjek kører eller venter).
   * Statusteksten bliver stående i pausen efter et tastetryk; attributten fortæller, at den er forældet.
   */
  function markSettled() {
    statusEl.dataset.settled = String(statusEl.dataset.state !== 'checking' && snapshot() === renderedKey);
  }

  /** Eksport er kun åben for koder, der har bestået scan-tjekket – eller som brugeren aktivt har valgt at hente alligevel. */
  function exportAllowed(spec: Spec | null): spec is Spec {
    return !!spec && (spec.level === 'verified' || spec.level === 'fragile' || (spec.level === 'fail' && spec.override));
  }

  function refreshExport() {
    const spec = current;
    // Under et nyt tjek bevarer knapperne deres tilstand. Et klik venter så på tjekket (specOnScreen) i stedet for at
    // ramme en knap, der netop er slået fra – det klik ville forsvinde uden download og uden besked.
    if (!spec || spec.level !== 'pending') exportOpen = exportAllowed(spec);
    for (const b of actionButtons) b.disabled = !exportOpen || exporting;
    overrideButton.hidden = !(spec && spec.level === 'fail' && !spec.override);
  }

  function clearPreview() {
    testHint.hidden = true;
    printSizeEl.hidden = true;
    preview = null;
    previewEl.replaceChildren();
    previewEl.classList.remove('has-code');
    ecEl.textContent = '';
    ecEl.hidden = true;
  }

  /** Baggrunden, koden reelt står på: hvid, når den er gennemsigtig. */
  const effectiveBg = (d: Design) => (d.transparent ? CHECK_BACKGROUND : d.bg);

  function renderWarnings(d: Design) {
    warningsEl.replaceChildren();
    const c = checkQrContrast(d.fg, effectiveBg(d));
    const add = (text: string, key: string) => {
      const p = document.createElement('p');
      p.className = 'notice notice-warn';
      p.dataset.warning = key;
      p.textContent = text;
      warningsEl.append(p);
    };
    if (c.low) add(msg.lowContrast.replace('{ratio}', c.ratio.toFixed(1).replace('.', lang === 'da' ? ',' : '.')), 'contrast');
    if (c.inverted) add(msg.inverted, 'inverted');
  }

  function syncLogoUi() {
    logoRemove.hidden = !logo;
    logoSizeField.hidden = !logo;
    logoPreview.hidden = !logo;
    if (logo) logoPreview.src = logo;
    else logoPreview.removeAttribute('src');
    logoSizeOut.textContent = percent.format(Number(logoSizeInput.value));
  }

  async function update() {
    clearTimeout(timer);
    const key = snapshot();
    if (key === renderedKey) {
      // Fx en ændring, der blev fortrudt i pausen: koden på skærmen er stadig den tjekkede.
      markSettled();
      return;
    }
    const run = check(key);
    checkDone = run;
    await run;
  }

  /** Tegner og tjekker koden for `key`. Afbrydes stille, hvis et nyere tjek er startet imens. */
  async function check(key: string) {
    renderedKey = scheduledKey = key;
    const id = ++seq;
    syncLogoUi();
    const d = readDesign();
    renderWarnings(d);

    const payload = getPayload();
    onUpdate?.(payload, d.logo ? 'H' : 'M');
    if (!payload) {
      current = null;
      clearPreview();
      refreshExport();
      setStatus('neutral', msg.empty, 'empty');
      return;
    }

    const ec: EcLevel = d.logo ? 'H' : 'M';
    const bytes = toUtf8ByteString(payload);
    let moduleCount: number;
    try {
      moduleCount = makeQr(bytes, ec).getModuleCount();
    } catch (err) {
      if (!(err instanceof QrTooLongError)) throw err;
      current = null;
      clearPreview();
      refreshExport();
      setStatus('danger', msg.tooLong, 'too-long');
      return;
    }

    const spec: Spec = { payload, bytes, ec, moduleCount, design: d, level: 'pending', override: false };
    current = spec;
    refreshExport();
    testHint.hidden = true;
    // Trykstørrelsen bliver stående under tjekket (opdateres bagefter), så layoutet ikke hopper ved hvert tastetryk.
    // Fejlkorrektionen vises kun, når et logo tvinger niveau H.
    ecEl.textContent = d.logo ? msg.ecAuto : '';
    ecEl.hidden = !d.logo;
    setStatus('neutral', msg.checking, 'checking');

    const options = optionsFor(spec, PREVIEW_SIZE, 'canvas');
    if (!preview) {
      preview = new QRCodeStyling(options);
      previewEl.replaceChildren();
      preview.append(previewEl);
    } else {
      preview.update(options);
    }
    previewEl.classList.add('has-code');

    try {
      const blob = (await preview.getRawData('png')) as Blob;
      const image = await blobToImageData(blob, CHECK_BACKGROUND);
      if (id !== seq) return;
      // Tjekket kører i en Web Worker (scan-client.ts), så siden ikke hakker; svaret gælder kun, hvis intet nyere er startet.
      const level = await scanCheckAsync(image, payload, modulePx(spec, PREVIEW_SIZE), checkQrContrast(d.fg, effectiveBg(d)).inverted);
      if (id !== seq) return;
      spec.level = level;
      refreshExport();
      testHint.hidden = spec.level !== 'verified';
      // Anbefalet trykstørrelse; ved "svær at læse" opfordres til at gøre den større.
      printSizeEl.hidden = spec.level === 'fail';
      printSizeEl.textContent =
        fmt(msg.printSize, { n: minPrintSizeMm(spec.moduleCount) }) + (spec.level === 'fragile' ? ` ${msg.printSizeLarger}` : '');
      if (spec.level === 'verified') setStatus('ok', msg.verified, 'verified');
      else if (spec.level === 'fragile') setStatus('warn', text('fragile'), 'fragile');
      else setStatus('danger', text('unscannable'), 'unscannable');
    } catch (err) {
      if (id !== seq) return;
      console.error(err);
      current = null;
      refreshExport();
      setStatus('danger', d.logo ? msg.logoError : msg.exportError, 'error');
    }
  }

  /** Nøgle for indhold + design. Bruges til kun at tegne om og tælle ændringer, når noget faktisk er ændret. */
  function snapshot(): string {
    const d = readDesign();
    const logoKey = d.logo ? `${d.logo.length}:${d.logo.slice(-64)}` : '';
    return JSON.stringify([getPayload(), d.fg, d.bg, d.dots, d.corners, d.cornerDots, d.transparent, logoKey, d.logoSize]);
  }

  function schedule() {
    // `change` ved blur (fx når man klikker på "Hent PNG" lige efter at have skrevet) ændrer intet og må ikke afbryde eksporten.
    const key = snapshot();
    if (key !== scheduledKey) {
      scheduledKey = key;
      edits++;
    }
    if (key !== renderedKey) statusEl.dataset.settled = 'false';
    clearTimeout(timer);
    timer = setTimeout(() => void update(), 150);
  }

  async function onLogoFile(file: File | undefined) {
    if (!file) return;
    try {
      logo = await readImageFile(file);
    } catch {
      logo = null;
      logoInput.value = '';
      setStatus('danger', msg.logoError, 'logo-error');
      syncLogoUi();
      return;
    }
    void update();
  }

  /**
   * Koden, der skal eksporteres: den, skærmen viser, når dens tjek er færdigt. Er formularen ændret siden sidste tjek
   * (fx klik på "Hent PNG" mindre end 150 ms efter et tastetryk), tjekkes den nye kode først; kører et tjek, ventes der.
   * `changed`: koden blev ved med at ændre sig. Ellers er `spec` null, når status allerede forklarer hvorfor
   * (tom, for lang, kan ikke scannes eller fejl).
   */
  async function specOnScreen(): Promise<{ spec: Spec | null; changed: boolean }> {
    for (let i = 0; i < 5; i++) {
      if (snapshot() !== renderedKey) await update();
      else if (current?.level === 'pending') await checkDone;
      else return { spec: exportAllowed(current) ? current : null, changed: false };
    }
    return { spec: null, changed: true };
  }

  /** Besked under knapperne, når en eksport ikke blev til en fil, fordi koden ændrede sig. Bliver stående til næste klik. */
  function showChanged() {
    exportNote.textContent = msg.exportChanged;
    exportNote.hidden = false;
  }

  /**
   * Laver filen, afkoder den lokalt og henter den kun, hvis den kan scannes (eller brugeren har valgt "Hent alligevel").
   * Et klik på en aktiv knap ender altid i en download eller en synlig besked.
   */
  async function onExport(button: HTMLButtonElement) {
    // Knapperne er slået fra i begge tilfælde, så her kan intet klik gå tabt.
    if (!current || exporting) return;
    const kind = button.dataset.export;
    exporting = true;
    exportNote.hidden = true;
    refreshExport();
    try {
      const { spec, changed } = await specOnScreen();
      if (changed) showChanged();
      // Uden spec forklarer status, hvorfor intet hentes (tom, for lang, kan ikke scannes).
      if (!spec) return;
      const editsAtStart = edits;
      let file: Blob;
      let filename: string;
      let image: ImageData;
      if (kind === 'png') {
        const size = Number(pngSize.value);
        file = await render(spec, size, 'png');
        filename = `${fileBase}-${size}.png`;
        image = await blobToImageData(file, CHECK_BACKGROUND);
      } else if (kind === 'svg') {
        file = new Blob([await render(spec, 1024, 'svg')], { type: 'image/svg+xml' });
        filename = `${fileBase}.svg`;
        image = await rasterizeSvg(file, 1024);
      } else {
        // PDF'en bygges af denne PNG, så det er den, der tjekkes.
        // PDF bruger altid hvid baggrund (også ved gennemsigtig kode).
        image = await blobToImageData(await render(spec, 2048, 'png'), CHECK_BACKGROUND);
        file = new Blob([], { type: 'application/pdf' });
        filename = `${fileBase}.pdf`;
      }

      if ((await decodeQrAsync(image)) !== spec.payload && !spec.override) {
        setStatus('danger', text('exportUnscannable'), 'export-unscannable');
        return;
      }

      if (kind === 'pdf') {
        const pdf = await buildImagePdf({
          rgb: rgbaToRgb(image.data),
          width: image.width,
          height: image.height,
          imageMm: PDF_IMAGE_MM,
          title: fileBase,
        });
        file = new Blob([pdf as BlobPart], { type: 'application/pdf' });
      }
      // Er koden ændret undervejs, hentes intet – brugeren skal ikke få den gamle kode – men det siges.
      if (spec !== current || edits !== editsAtStart) {
        showChanged();
        return;
      }
      download(file, filename);
    } catch (err) {
      console.error(err);
      setStatus('danger', msg.exportError, 'export-error');
    } finally {
      exporting = false;
      refreshExport();
    }
  }

  /**
   * Kopierer PNG'en til udklipsholderen med samme tjek som ved download.
   * Safari kræver, at clipboard.write kaldes direkte i klikket med et Promise på billedet – derfor ingen await før write.
   */
  function onCopy() {
    if (!current || exporting) return;
    const size = Number(pngSize.value);
    exporting = true;
    exportNote.hidden = true;
    refreshExport();
    const png = (async () => {
      const { spec, changed } = await specOnScreen();
      if (changed) throw new Error('stale');
      // Status forklarer allerede, hvorfor koden ikke kan kopieres.
      if (!spec) throw new Error('blocked');
      const editsAtStart = edits;
      const file = await render(spec, size, 'png');
      const image = await blobToImageData(file, CHECK_BACKGROUND);
      if ((await decodeQrAsync(image)) !== spec.payload && !spec.override) throw new Error('unscannable');
      if (spec !== current || edits !== editsAtStart) throw new Error('stale');
      return file;
    })();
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
        const reason = await png.then(
          () => '',
          (e: Error) => e.message,
        );
        if (reason === 'blocked') return;
        if (reason === 'stale') showChanged();
        else if (reason === 'unscannable') setStatus('danger', text('exportUnscannable'), 'export-unscannable');
        else {
          console.error(err);
          setStatus('danger', msg.copyError, 'copy-error');
        }
      })
      .finally(() => {
        exporting = false;
        refreshExport();
      });
  }

  async function render(spec: Spec, size: number, ext: 'png' | 'svg'): Promise<Blob> {
    const qr = new QRCodeStyling(optionsFor(spec, size, ext === 'svg' ? 'svg' : 'canvas'));
    const data = await qr.getRawData(ext);
    if (!data) throw new Error('Tomt billede');
    return data as Blob;
  }

  /** Baggrundsvælgeren er slået fra ved gennemsigtig baggrund, og forhåndsvisningen viser et ternet mønster. */
  function syncDesignUi() {
    const transparent = transparentInput.checked;
    designField('bg').disabled = transparent;
    $<HTMLInputElement>('#qr-bg-hex').disabled = transparent;
    transparentNote.hidden = !transparent;
    previewEl.classList.toggle('transparent', transparent);
  }

  // "Husk mit design": localStorage kan være blokeret (privat vindue, indstillinger) – siden skal virke uanset.
  function saveDesign() {
    if (!rememberInput.checked) return;
    const { fg, bg, dots, corners, cornerDots, transparent } = readDesign();
    const saved: SavedDesign = { fg, bg, dots, corners, cornerDots, transparent };
    try {
      localStorage.setItem(DESIGN_STORAGE_KEY, JSON.stringify(saved));
    } catch {
      // Lageret er ikke tilgængeligt; designet gemmes bare ikke.
    }
  }

  function forgetDesign() {
    try {
      localStorage.removeItem(DESIGN_STORAGE_KEY);
    } catch {
      // Intet at gøre.
    }
  }

  function restoreDesign() {
    let saved: Partial<SavedDesign> | null = null;
    try {
      saved = JSON.parse(localStorage.getItem(DESIGN_STORAGE_KEY) ?? 'null');
    } catch {
      return;
    }
    if (!saved || typeof saved !== 'object') return;
    for (const name of ['fg', 'bg'] as const) {
      const value = typeof saved[name] === 'string' ? normalizeHex(saved[name]) : null;
      if (!value) continue;
      designField(name).value = value;
      $<HTMLInputElement>(`#qr-${name}-hex`).value = value;
    }
    for (const name of ['dots', 'corners', 'cornerDots'] as const) {
      const select = root.querySelector<HTMLSelectElement>(`select[name="${name}"]`)!;
      const value = saved[name];
      if (typeof value === 'string' && [...select.options].some((o) => o.value === value)) select.value = value;
    }
    transparentInput.checked = saved.transparent === true;
    rememberInput.checked = true;
  }

  const onDesignEdit = (e: Event) => {
    const target = e.target as HTMLElement;
    if (target === rememberInput || target === logoInput) return;
    syncDesignUi();
    saveDesign();
    if (!('hex' in target.dataset)) schedule();
  };
  design.addEventListener('input', onDesignEdit);
  // Tjekbokse udløser ikke "input" i alle browsere.
  design.addEventListener('change', onDesignEdit);
  rememberInput.addEventListener('change', () => {
    if (rememberInput.checked) saveDesign();
    else forgetDesign();
  });

  // Hex-felter ved farvevælgerne, synkroniseret begge veje. Ugyldig værdi markeres, men ændrer ikke farven.
  for (const name of ['fg', 'bg']) {
    const color = designField(name);
    const hex = $<HTMLInputElement>(`#qr-${name}-hex`);
    const error = $<HTMLElement>(`#qr-${name}-hex-error`);
    const setInvalid = (invalid: boolean) => {
      hex.setAttribute('aria-invalid', String(invalid));
      error.hidden = !invalid;
    };
    color.addEventListener('input', () => {
      hex.value = color.value;
      setInvalid(false);
    });
    hex.addEventListener('input', () => {
      const value = normalizeHex(hex.value);
      setInvalid(!value);
      if (!value || value === color.value) return;
      color.value = value;
      saveDesign();
      schedule();
    });
    hex.addEventListener('blur', () => {
      if (normalizeHex(hex.value)) hex.value = color.value;
    });
  }

  const canCopy = typeof ClipboardItem !== 'undefined' && typeof navigator.clipboard?.write === 'function';
  copyButton.hidden = !canCopy;
  copyButton.addEventListener('click', onCopy);
  attachDropzone(dropzone, logoInput, (file) => void onLogoFile(file));
  logoRemove.addEventListener('click', () => {
    logo = null;
    logoInput.value = '';
    void update();
    logoInput.focus();
  });
  for (const b of exportButtons) b.addEventListener('click', () => void onExport(b));
  overrideButton.addEventListener('click', () => {
    if (!current || current.level !== 'fail') return;
    current.override = true;
    refreshExport();
    exportButtons[0]?.focus();
  });

  restoreDesign();
  syncDesignUi();

  return { schedule, update };
}

/** Bredden af ét modul i px – qr-code-styling runder modulstørrelsen ned til hele pixels. */
function modulePx(spec: Spec, size: number): number {
  return Math.floor((size - 2 * quietZonePx(size, spec.moduleCount)) / spec.moduleCount);
}
