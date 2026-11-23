// Klientlogik for e-mailsignaturen: formularen bygger signaturen med det samme (ingen pause), så knapperne altid
// kopierer det, skærmen viser. Alt sker i browseren.
import {
  DEFAULT_DESIGN,
  EMPTY_SIGNATURE,
  FONT_SIZES,
  GREETINGS,
  LABEL_STYLES,
  SOCIAL_KEYS,
  TEMPLATES,
  buildSignatureDocument,
  buildSignatureHtml,
  buildSignatureText,
  checkImageUrl,
  webUrl,
  type SignatureDesign,
  type SignatureInput,
  type SignatureLabels,
} from '../../lib/signature';
import { contrastRatio, normalizeHex } from '../../lib/qr/contrast';
import { download, resetFields } from '../../lib/browser';
import { HANDOFF_KEY, HANDOFF_MARKER, signatureToVcard } from '../../lib/handoff';
import { fmt } from '../../i18n/format';

interface Strings {
  msg: Record<'empty' | 'ready' | 'copied' | 'textCopied' | 'htmlCopied' | 'copyError' | 'htmlCopyError', string>;
  warnings: Record<'logoInvalid' | 'logoInsecure' | 'logoData' | 'logoLoad' | 'logoSvg' | 'badLink' | 'lowContrast' | 'darkContrast', string>;
  labels: SignatureLabels;
  fields: Record<keyof SignatureInput, string>;
  title: string;
}

const DESIGN_STORAGE_KEY = 'nocloudkit:signature-design';
/** Under denne kontrast mod hvid advares der om accentfarven (WCAG for store tekster og grafik). */
const MIN_ACCENT_CONTRAST = 3;
/** Baggrunden i den mørke forhåndsvisning (som Gmails mørke tema). */
const DARK_BACKGROUND = '#202124';

export function initSignatureTool(root: HTMLElement): void {
  resetFields(root);
  const t = JSON.parse(root.dataset.strings ?? '{}') as Strings;
  const lang = root.dataset.lang ?? 'da';
  const fileBase = root.dataset.fileBase ?? 'signature';
  const $ = <T extends Element>(sel: string) => root.querySelector<T>(sel)!;

  const form = $<HTMLFormElement>('[data-form]');
  const settings = $<HTMLElement>('[data-settings]');
  const preview = $<HTMLElement>('[data-preview]');
  const statusEl = $<HTMLElement>('[data-status]');
  const warningsEl = $<HTMLElement>('[data-warnings]');
  const htmlEl = $<HTMLElement>('[data-html]');
  const copySignatureButton = $<HTMLButtonElement>('[data-copy-signature]');
  const copyHtmlButton = $<HTMLButtonElement>('[data-copy-html]');
  const copyTextButton = $<HTMLButtonElement>('[data-copy-text]');
  const downloadButton = $<HTMLButtonElement>('[data-download-html]');
  const toVcardButton = $<HTMLButtonElement>('[data-to-vcard]');
  const darkToggle = $<HTMLButtonElement>('[data-dark-toggle]');
  /** Mørk forhåndsvisning; gemmes ikke og påvirker aldrig den kopierede signatur. */
  let dark = false;
  const copiedEl = $<HTMLElement>('[data-copied]');
  const clearButton = $<HTMLButtonElement>('[data-clear-all]');
  const exampleNote = $<HTMLElement>('[data-example-note]');
  const accentInput = $<HTMLInputElement>('#sig-accent');
  const accentHex = $<HTMLInputElement>('#sig-accent-hex');
  const accentError = $<HTMLElement>('#sig-accent-hex-error');
  const fontSizeSelect = $<HTMLSelectElement>('#sig-font-size');
  const rememberInput = $<HTMLInputElement>('#sig-remember');
  const greetingSelect = $<HTMLSelectElement>('[data-greeting]');
  const greetingCustom = $<HTMLElement>('[data-greeting-custom]');
  const keys = Object.keys(EMPTY_SIGNATURE) as (keyof SignatureInput)[];
  const field = (key: keyof SignatureInput) => form.elements.namedItem(key) as HTMLInputElement | null;

  function read(): SignatureInput {
    const input = { ...EMPTY_SIGNATURE };
    for (const key of keys) input[key] = field(key)?.value ?? '';
    return input;
  }

  function readDesign(): SignatureDesign {
    const template = settings.querySelector<HTMLInputElement>('input[name="template"]:checked')?.value as SignatureDesign['template'];
    const labelStyle = settings.querySelector<HTMLInputElement>('input[name="labelStyle"]:checked')?.value as SignatureDesign['labelStyle'];
    const greeting = greetingSelect.value as SignatureDesign['greeting'];
    return {
      template: TEMPLATES.includes(template) ? template : DEFAULT_DESIGN.template,
      accent: normalizeHex(accentInput.value) ?? DEFAULT_DESIGN.accent,
      fontSize: fontSizeSelect.value in FONT_SIZES ? (fontSizeSelect.value as SignatureDesign['fontSize']) : DEFAULT_DESIGN.fontSize,
      greeting: GREETINGS.includes(greeting) ? greeting : DEFAULT_DESIGN.greeting,
      labelStyle: LABEL_STYLES.includes(labelStyle) ? labelStyle : DEFAULT_DESIGN.labelStyle,
    };
  }

  // Siden åbner med et eksempel. Det må aldrig ende i brugerens signatur: ved første ændring ryddes resten af det.
  const example = read();
  let exampleActive = keys.some((k) => example[k]);
  clearButton.hidden = false;

  function endExample(keep: EventTarget | null) {
    if (!exampleActive) return;
    exampleActive = false;
    for (const key of keys) {
      const el = field(key);
      if (el && el !== keep && el.value === example[key]) el.value = '';
    }
    exampleNote.hidden = false;
  }

  let html: string | null = null;
  let text: string | null = null;
  /** Logo-adresser, der ikke kunne indlæses (tjekkes i baggrunden). */
  const failedLogos = new Set<string>();
  const checkedLogos = new Set<string>();
  let copiedTimer: ReturnType<typeof setTimeout> | undefined;

  function setStatus(kind: 'neutral' | 'ok' | 'danger', message: string, state: string) {
    statusEl.className = `notice notice-${kind}`;
    statusEl.textContent = message;
    statusEl.dataset.state = state;
  }

  function showCopied(message: string, ok: boolean) {
    copiedEl.textContent = message;
    copiedEl.dataset.state = ok ? 'ok' : 'error';
    copiedEl.hidden = false;
    clearTimeout(copiedTimer);
    // En fejlbesked bliver stående; den fortæller, hvad brugeren skal gøre i stedet.
    if (ok) copiedTimer = setTimeout(() => (copiedEl.hidden = true), 4000);
  }

  function renderWarnings(input: SignatureInput, design: SignatureDesign) {
    const list: { key: string; text: string }[] = [];
    const logo = input.logoUrl.trim();
    const check = checkImageUrl(logo);
    if (check === 'invalid') list.push({ key: 'logo-invalid', text: t.warnings.logoInvalid });
    else if (check === 'insecure') list.push({ key: 'logo-insecure', text: t.warnings.logoInsecure });
    else if (check === 'data') list.push({ key: 'logo-data', text: t.warnings.logoData });
    else if (check === 'ok') {
      if (/\.svg(?:[?#]|$)/i.test(logo)) list.push({ key: 'logo-svg', text: t.warnings.logoSvg });
      if (failedLogos.has(logo)) list.push({ key: 'logo-load', text: t.warnings.logoLoad });
      else probeLogo(logo);
    }
    for (const key of ['website', ...SOCIAL_KEYS] as const) {
      if (input[key].trim() && !webUrl(input[key])) list.push({ key: `link-${key}`, text: fmt(t.warnings.badLink, { field: t.fields[key] }) });
    }
    if (contrastRatio(design.accent, '#ffffff') < MIN_ACCENT_CONTRAST) list.push({ key: 'contrast', text: t.warnings.lowContrast });
    if (dark && contrastRatio(design.accent, DARK_BACKGROUND) < MIN_ACCENT_CONTRAST) list.push({ key: 'dark-contrast', text: t.warnings.darkContrast });
    warningsEl.replaceChildren(
      ...list.map(({ key, text }) => {
        const p = document.createElement('p');
        p.className = 'notice notice-warn';
        p.dataset.warning = key;
        p.textContent = text;
        return p;
      }),
    );
  }

  /** Prøver at hente logoet én gang pr. adresse; fejler det, vises en advarsel. Intet sendes nogen steder hen. */
  function probeLogo(url: string) {
    if (checkedLogos.has(url)) return;
    checkedLogos.add(url);
    const img = new Image();
    img.onerror = () => {
      failedLogos.add(url);
      if (read().logoUrl.trim() === url) update();
    };
    img.src = url;
  }

  function update() {
    const input = read();
    const design = readDesign();
    html = buildSignatureHtml(input, design, t.labels);
    text = buildSignatureText(input, t.labels, design);
    greetingCustom.hidden = design.greeting !== 'custom';
    renderWarnings(input, design);
    const ready = !!html;
    for (const b of [copySignatureButton, copyTextButton, copyHtmlButton, downloadButton, toVcardButton]) b.disabled = !ready;
    // Uden billedadresse: forklar, hvordan logoet tilføjes i mailprogrammet i stedet.
    $<HTMLElement>('[data-logo-alt]').hidden = !!input.logoUrl.trim();
    // Signaturen er bygget af escapet brugerinput (src/lib/signature.ts), så den kan vises direkte.
    preview.innerHTML = html ?? '';
    htmlEl.textContent = html ?? '';
    if (ready) setStatus('ok', t.msg.ready, 'ready');
    else setStatus('neutral', t.msg.empty, 'empty');
  }

  /** Markerer signaturen i forhåndsvisningen og kopierer den som formateret tekst (ældre browsere uden ClipboardItem). */
  function copySelection(node: Node): boolean {
    const selection = getSelection();
    if (!selection) return false;
    const range = document.createRange();
    range.selectNodeContents(node);
    selection.removeAllRanges();
    selection.addRange(range);
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    // Står markeringen tilbage, kan brugeren selv trykke Ctrl+C.
    if (ok) selection.removeAllRanges();
    return ok;
  }

  async function onCopySignature() {
    update();
    if (!html || !text) return;
    try {
      if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write) throw new Error('ClipboardItem mangler');
      await navigator.clipboard.write([
        new ClipboardItem({
          'text/html': new Blob([html], { type: 'text/html' }),
          'text/plain': new Blob([text], { type: 'text/plain' }),
        }),
      ]);
      showCopied(t.msg.copied, true);
    } catch (err) {
      console.error(err);
      if (copySelection(preview)) showCopied(t.msg.copied, true);
      else showCopied(t.msg.copyError, false);
    }
  }

  /** Tekstversionen til Gmail-appen og iPhone Mail, der kun kan bruge tekstsignaturer. */
  async function onCopyText() {
    update();
    if (!text) return;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Udklipsholder mangler');
      await navigator.clipboard.writeText(text);
      showCopied(t.msg.textCopied, true);
    } catch {
      showCopied(t.msg.copyError, false);
    }
  }

  async function onCopyHtml() {
    update();
    if (!html) return;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Udklipsholder mangler');
      await navigator.clipboard.writeText(html);
      showCopied(t.msg.htmlCopied, true);
    } catch {
      const details = htmlEl.closest('details');
      if (details) details.open = true;
      if (copySelection(htmlEl)) showCopied(t.msg.htmlCopied, true);
      else showCopied(t.msg.htmlCopyError, false);
    }
  }

  function onDownload() {
    update();
    if (!html) return;
    const doc = buildSignatureDocument(html, t.title, lang);
    download(new Blob([doc], { type: 'text/html;charset=utf-8' }), `${fileBase}.html`);
  }

  /**
   * "Lav matchende vCard": felterne lægges i sessionStorage, og vCard-siden åbnes i samme fane. Markøren i window.name
   * (uden persondata) får vCard-siden til at vise en besked, hvis lageret er blokeret.
   */
  function onToVcard() {
    window.name = HANDOFF_MARKER;
    try {
      sessionStorage.setItem(HANDOFF_KEY, JSON.stringify(signatureToVcard(read())));
    } catch {
      // vCard-siden finder ingen data og viser, at overførslen ikke kunne lade sig gøre.
    }
    location.assign(toVcardButton.dataset.href!);
  }

  // "Husk mit design": skabelon, farve, skriftstørrelse, hilsen-valg og etiketter – aldrig personlige oplysninger eller
  // egen hilsen (den er en del af input). Lageret kan være blokeret.
  function saveDesign() {
    if (!rememberInput.checked) return;
    try {
      localStorage.setItem(DESIGN_STORAGE_KEY, JSON.stringify(readDesign()));
    } catch {
      // Ikke tilgængeligt; designet gemmes bare ikke.
    }
  }

  function restoreDesign() {
    let saved: Partial<SignatureDesign> | null = null;
    try {
      saved = JSON.parse(localStorage.getItem(DESIGN_STORAGE_KEY) ?? 'null');
    } catch {
      return;
    }
    if (!saved || typeof saved !== 'object') return;
    const radio = settings.querySelector<HTMLInputElement>(`input[name="template"][value="${CSS.escape(String(saved.template))}"]`);
    if (radio) radio.checked = true;
    const accent = typeof saved.accent === 'string' ? normalizeHex(saved.accent) : null;
    if (accent) accentInput.value = accentHex.value = accent;
    if (typeof saved.fontSize === 'string' && saved.fontSize in FONT_SIZES) fontSizeSelect.value = saved.fontSize;
    if (typeof saved.greeting === 'string' && (GREETINGS as readonly string[]).includes(saved.greeting)) greetingSelect.value = saved.greeting;
    const labelRadio = settings.querySelector<HTMLInputElement>(`input[name="labelStyle"][value="${CSS.escape(String(saved.labelStyle))}"]`);
    if (labelRadio) labelRadio.checked = true;
    rememberInput.checked = true;
  }

  function onEdit(e: Event) {
    if (e.target === clearButton) return;
    // Hilsenen er ikke en del af eksemplet: at vælge eller skrive den rydder ikke eksemplets oplysninger.
    // Valget er design (gemmes med "Husk mit design"); egen tekst gemmes aldrig.
    if (e.target === greetingSelect || e.target === field('greetingText')) {
      if (e.target === greetingSelect) saveDesign();
      update();
      return;
    }
    endExample(e.target);
    update();
  }

  clearButton.addEventListener('click', () => {
    exampleActive = false;
    exampleNote.hidden = true;
    for (const key of keys) {
      const el = field(key);
      if (el) el.value = '';
    }
    update();
    field('firstName')?.focus();
  });

  // Hex-feltet ved farvevælgeren, synkroniseret begge veje. Ugyldig værdi markeres, men ændrer ikke farven.
  const setHexInvalid = (invalid: boolean) => {
    accentHex.setAttribute('aria-invalid', String(invalid));
    accentError.hidden = !invalid;
  };
  accentInput.addEventListener('input', () => {
    accentHex.value = accentInput.value;
    setHexInvalid(false);
  });
  accentHex.addEventListener('input', () => {
    const value = normalizeHex(accentHex.value);
    setHexInvalid(!value);
    if (!value || value === accentInput.value) return;
    accentInput.value = value;
    saveDesign();
    update();
  });
  accentHex.addEventListener('blur', () => {
    if (normalizeHex(accentHex.value)) accentHex.value = accentInput.value;
  });

  const onDesignEdit = (e: Event) => {
    if (e.target === rememberInput || e.target === accentHex) return;
    saveDesign();
    update();
  };
  settings.addEventListener('input', onDesignEdit);
  settings.addEventListener('change', onDesignEdit);
  rememberInput.addEventListener('change', () => {
    if (rememberInput.checked) saveDesign();
    else {
      try {
        localStorage.removeItem(DESIGN_STORAGE_KEY);
      } catch {
        // Intet at gøre.
      }
    }
  });

  form.addEventListener('submit', (e) => e.preventDefault());
  // `change` fanger også browserens autofyld, som ikke altid udløser `input`.
  form.addEventListener('input', onEdit);
  form.addEventListener('change', onEdit);
  copySignatureButton.addEventListener('click', () => void onCopySignature());
  copyHtmlButton.addEventListener('click', () => void onCopyHtml());
  copyTextButton.addEventListener('click', () => void onCopyText());
  downloadButton.addEventListener('click', onDownload);
  toVcardButton.addEventListener('click', onToVcard);
  darkToggle.addEventListener('click', () => {
    dark = !dark;
    darkToggle.setAttribute('aria-pressed', String(dark));
    preview.classList.toggle('dark', dark);
    update();
  });

  restoreDesign();
  root.dataset.ready = 'true';
  update();
}
