// Klientlogik for vCard-visitkortet. Kortet bygges lokalt; QR-delen klares af QR-studiet.
import { EMPTY_VCARD, buildVCard, vcardFileName, type VCardInput } from '../../lib/vcard';
import { download, resetFields } from '../../lib/browser';
import { HANDOFF_KEY, HANDOFF_MARKER, parseHandoff } from '../../lib/handoff';
import { createQrStudio, type QrMessages } from '../qr/qr-studio';
import { makeQr, minPrintSizeMm, type EcLevel } from '../../lib/qr/matrix';
import { toUtf8ByteString } from '../../lib/qr/payload';
import { fmt } from '../../i18n/format';

type Field = HTMLInputElement | HTMLTextAreaElement;

/** Overførte værdier fra e-mailsignaturen, 'failed' hvis en overførsel blev sat i gang, men ikke kan læses, ellers 'none'. */
function takeHandoff(): VCardInput | 'failed' | 'none' {
  if (window.name !== HANDOFF_MARKER) {
    // En afbrudt overførsel må ikke blive liggende.
    try {
      sessionStorage.removeItem(HANDOFF_KEY);
    } catch {
      // Lageret er blokeret; så ligger der heller intet.
    }
    return 'none';
  }
  window.name = '';
  try {
    const raw = sessionStorage.getItem(HANDOFF_KEY);
    sessionStorage.removeItem(HANDOFF_KEY);
    return parseHandoff(raw) ?? 'failed';
  } catch {
    return 'failed';
  }
}

export function initVcardTool(root: HTMLElement): void {
  resetFields(root);
  const form = root.querySelector<HTMLFormElement>('[data-form]')!;
  const vcfButton = root.querySelector<HTMLButtonElement>('[data-vcf]')!;
  const shareButton = root.querySelector<HTMLButtonElement>('[data-share]')!;
  const shareFailed = root.querySelector<HTMLElement>('[data-share-failed]')!;
  const clearButton = root.querySelector<HTMLButtonElement>('[data-clear-all]')!;
  const exampleNote = root.querySelector<HTMLElement>('[data-example-note]')!;
  const compactBox = root.querySelector<HTMLInputElement>('[data-compact-qr]')!;
  const sizesEl = root.querySelector<HTMLElement>('[data-qr-sizes]')!;
  const fallbackName = root.dataset.vcfFallback ?? 'contact';
  const keys = Object.keys(EMPTY_VCARD) as (keyof VCardInput)[];
  const field = (key: keyof VCardInput) => form.elements.namedItem(key) as Field | null;

  function read(): VCardInput {
    const input = { ...EMPTY_VCARD };
    for (const key of keys) input[key] = field(key)?.value ?? '';
    return input;
  }

  // Kommer brugeren fra e-mailsignaturens "Lav matchende vCard", fyldes felterne med de overførte værdier i stedet for
  // eksemplet. Nøglen slettes med det samme; kan lageret ikke læses, står felterne tomme med en besked.
  const handoff = takeHandoff();
  if (handoff !== 'none') {
    for (const key of keys) {
      const el = field(key);
      if (el) el.value = handoff === 'failed' ? '' : handoff[key];
    }
    root.querySelector<HTMLElement>(`[data-handoff="${handoff === 'failed' ? 'failed' : 'done'}"]`)!.hidden = false;
  }

  // Siden åbner med et eksempel. Det må aldrig ende i brugerens kort: ved første ændring ryddes resten af eksemplet.
  const example = read();
  let exampleActive = handoff === 'none' && keys.some((k) => example[k]);
  // "Ryd alle felter" kræver JS og vises derfor først her.
  clearButton.hidden = false;

  /** Rydder eksempelværdier. Felter, brugeren har ændret (og `keep`), bevares. */
  function endExample(keep: EventTarget | null) {
    if (!exampleActive) return;
    exampleActive = false;
    for (const key of keys) {
      const el = field(key);
      // Kun værdier, der stadig er eksemplets; fx autofyld, der allerede har udfyldt et felt, bevares.
      if (el && el !== keep && el.value === example[key]) el.value = '';
    }
    exampleNote.hidden = false;
  }

  const studio = createQrStudio(root, {
    msg: JSON.parse(root.dataset.strings ?? '{}') as QrMessages,
    lang: root.dataset.lang ?? 'da',
    fileBase: root.dataset.fileBase ?? 'vcard-qr',
    // QR-koden bruger ufoldede linjer for at spare plads; .vcf-filen foldes efter standarden.
    getPayload: () => buildVCard(read(), { compact: compactBox.checked }),
    onUpdate: (payload, ec) => {
      setCardReady(!!payload);
      renderSizes(ec);
    },
  });

  /** Mindste trykstørrelse for hele kortet og for den kompakte kode, så forskellen kan ses. */
  function renderSizes(ec: EcLevel) {
    const input = read();
    const size = (compact: boolean) => {
      const payload = buildVCard(input, { compact });
      if (!payload) return null;
      try {
        return minPrintSizeMm(makeQr(toUtf8ByteString(payload), ec).getModuleCount());
      } catch {
        return null;
      }
    };
    const full = size(false);
    const small = size(true);
    sizesEl.hidden = full === null || small === null;
    if (full !== null && small !== null) sizesEl.textContent = fmt(sizesEl.dataset.template ?? '', { full, compact: small });
  }

  function onEdit(e: Event) {
    // Valget af kompakt QR er ikke en del af kortet (rydder ikke eksemplet).
    if (e.target === compactBox) return studio.schedule();
    endExample(e.target);
    // Med det samme, ikke først efter QR-tjekkets pause: et klik på .vcf må aldrig ramme en tom formular.
    setCardReady(!!buildVCard(read()));
    studio.schedule();
  }

  // Tømmer hele formularen – også det, brugeren selv har skrevet.
  clearButton.addEventListener('click', () => {
    exampleActive = false;
    exampleNote.hidden = true;
    for (const key of keys) {
      const el = field(key);
      if (el) el.value = '';
    }
    void studio.update();
    field('firstName')?.focus();
  });

  /** Den færdige .vcf-fil, eller null hvis formularen er tom. */
  function cardFile(): File | null {
    const input = read();
    const text = buildVCard(input, { fold: true });
    return text ? new File([text], vcardFileName(input, fallbackName), { type: 'text/vcard' }) : null;
  }

  vcfButton.addEventListener('click', () => {
    const file = cardFile();
    // Knappen er slået fra, når formularen er tom (onEdit/onUpdate), så her går intet klik tabt.
    if (!file) return;
    download(new Blob([file], { type: 'text/vcard;charset=utf-8' }), file.name);
  });

  // "Del kortet" (Web Share API med filen) vises kun, hvor browseren kan dele en .vcf-fil – typisk på mobil.
  const canShareFiles = (() => {
    try {
      return typeof navigator.canShare === 'function' && navigator.canShare({ files: [new File(['BEGIN:VCARD'], 'x.vcf', { type: 'text/vcard' })] });
    } catch {
      return false;
    }
  })();
  shareButton.hidden = !canShareFiles;
  shareButton.addEventListener('click', async () => {
    const file = cardFile();
    if (!file) return;
    shareFailed.hidden = true;
    try {
      await navigator.share({ files: [file], title: file.name.replace(/\.vcf$/, '') });
    } catch (e) {
      // Brugeren lukkede delingsmenuen: ingen besked. Andre fejl: forklar, at filen kan hentes i stedet.
      if (!(e instanceof DOMException && e.name === 'AbortError')) shareFailed.hidden = false;
    }
  });

  function setCardReady(ready: boolean) {
    vcfButton.disabled = !ready;
    shareButton.disabled = !ready;
  }

  form.addEventListener('submit', (e) => e.preventDefault());
  // `change` fanger også browserens autofyld, som ikke altid udløser `input`.
  form.addEventListener('input', onEdit);
  form.addEventListener('change', onEdit);

  root.dataset.ready = 'true';
  void studio.update();
}
