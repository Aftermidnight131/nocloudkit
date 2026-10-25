// Klientlogik for vCard-visitkortet. Kortet bygges lokalt; QR-delen klares af QR-studiet.
import { EMPTY_VCARD, buildVCard, vcardFileName, type VCardInput } from '../../lib/vcard';
import { download, resetFields } from '../../lib/browser';
import { createQrStudio, type QrMessages } from '../qr/qr-studio';

type Field = HTMLInputElement | HTMLTextAreaElement;

export function initVcardTool(root: HTMLElement): void {
  resetFields(root);
  const form = root.querySelector<HTMLFormElement>('[data-form]')!;
  const vcfButton = root.querySelector<HTMLButtonElement>('[data-vcf]')!;
  const clearButton = root.querySelector<HTMLButtonElement>('[data-clear-all]')!;
  const exampleNote = root.querySelector<HTMLElement>('[data-example-note]')!;
  const fallbackName = root.dataset.vcfFallback ?? 'contact';
  const keys = Object.keys(EMPTY_VCARD) as (keyof VCardInput)[];
  const field = (key: keyof VCardInput) => form.elements.namedItem(key) as Field | null;

  function read(): VCardInput {
    const input = { ...EMPTY_VCARD };
    for (const key of keys) input[key] = field(key)?.value ?? '';
    return input;
  }

  // Siden åbner med et eksempel. Det må aldrig ende i brugerens kort: ved første ændring ryddes resten af eksemplet.
  const example = read();
  let exampleActive = keys.some((k) => example[k]);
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
    getPayload: () => buildVCard(read()),
    onUpdate: (payload) => {
      vcfButton.disabled = !payload;
    },
  });

  function onEdit(e: Event) {
    endExample(e.target);
    // Med det samme, ikke først efter QR-tjekkets pause: et klik på .vcf må aldrig ramme en tom formular.
    vcfButton.disabled = !buildVCard(read());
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

  vcfButton.addEventListener('click', () => {
    const input = read();
    const text = buildVCard(input, { fold: true });
    // Knappen er slået fra, når formularen er tom (onEdit/onUpdate), så her går intet klik tabt.
    if (!text) return;
    download(new Blob([text], { type: 'text/vcard;charset=utf-8' }), vcardFileName(input, fallbackName));
  });

  form.addEventListener('submit', (e) => e.preventDefault());
  // `change` fanger også browserens autofyld, som ikke altid udløser `input`.
  form.addEventListener('input', onEdit);
  form.addEventListener('change', onEdit);

  root.dataset.ready = 'true';
  void studio.update();
}
