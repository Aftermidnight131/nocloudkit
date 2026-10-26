// Klientlogik for faktura og tilbud. Beregning, numre, PDF og backup ligger i src/lib/invoice/ (testet uden DOM);
// her kobles formularen til dem, og alt gemmes i IndexedDB (src/lib/invoice/store.ts). Intet sendes nogen steder hen.
import {
  EMPTY_PARTY,
  FREE_TEMPLATES,
  TEMPLATES,
  calcTotals,
  emptyLine,
  formatAmount,
  formatDate,
  formatQuantity,
  lineNet,
  parseAmount,
  parseDecimal,
  registerEntry,
  type Currency,
  type Customer,
  type Doc,
  type DocKind,
  type DocLang,
  type Line,
  type Product,
  type Settings,
  type Template,
  type VatRate,
} from '../../lib/invoice/model';
import { isDuplicate, nextNumber } from '../../lib/invoice/numbering';
import { missingFields, usedLines, type MissingField } from '../../lib/invoice/validate';
import { BackupError, buildBackup, parseBackup, registerCsv, type InvoiceData } from '../../lib/invoice/backup';
import { openStore, type InvoiceStore, type Meta } from '../../lib/invoice/store';
import { buildInvoicePdf, pdfFileName, type Logo } from '../../lib/invoice/pdf';
import { canSaveMore, isPro, isSaleActive, revealProOnly } from '../../lib/pro';
import { download, resetFields } from '../../lib/browser';
import { readImageFile } from '../../lib/image-file';
import { normalizeHex } from '../../lib/qr/contrast';
import { fmt } from '../../i18n/format';

interface Strings {
  kinds: Record<DocKind, string>;
  duplicate: string;
  customerSaved: string;
  productSaved: string;
  removeLine: string;
  missing: Record<MissingField, string>;
  msg: Record<'ready' | 'incomplete' | 'downloaded' | 'quoteDownloaded' | 'converted' | 'pdfError' | 'backupSaved' | 'backupLoaded' | 'backupError' | 'logoError', string>;
  backupReminder: Record<'never' | 'old' | 'many', string>;
  lastBackup: string;
  open: string;
  current: string;
  registerCount: string;
  pro: { customersLimit: string; productsLimit: string; text: string };
  limits: { customers: number; products: number };
}

const DAY = 24 * 60 * 60 * 1000;
const uid = () => (typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);
/** Dagens dato som ISO-dato i brugerens tidszone. */
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export function initInvoiceTool(root: HTMLElement): void {
  resetFields(root);
  revealProOnly(root);
  const t = JSON.parse(root.dataset.strings ?? '{}') as Strings;
  const lang = (root.dataset.lang ?? 'da') as DocLang;
  const $ = <T extends Element>(sel: string) => root.querySelector<T>(sel)!;
  const form = $<HTMLFormElement>('[data-form]');
  const settingsEl = $<HTMLElement>('[data-settings]');
  const linesEl = $<HTMLElement>('[data-lines]');
  const lineTemplate = $<HTMLTemplateElement>('[data-line-template]');
  const statusEl = $<HTMLElement>('[data-status]');
  const missingEl = $<HTMLElement>('[data-missing]');
  const pdfButton = $<HTMLButtonElement>('[data-pdf]');
  const toInvoiceButton = $<HTMLButtonElement>('[data-to-invoice]');
  const customerPick = $<HTMLSelectElement>('[data-customer-pick]');
  const productPick = $<HTMLSelectElement>('[data-product-pick]');
  const accentInput = $<HTMLInputElement>('#inv-accent');
  const accentHex = $<HTMLInputElement>('#inv-accent-hex');
  const logoInput = $<HTMLInputElement>('#inv-logo');
  const logoPreview = $<HTMLImageElement>('[data-logo-preview]');
  const logoRemove = $<HTMLButtonElement>('[data-logo-remove]');
  const registerButton = $<HTMLButtonElement>('[data-register-csv]');
  const field = (name: string) => form.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

  let store: InvoiceStore;
  let data: InvoiceData & { meta: Meta };
  let doc: Doc;
  /** Den gemte kunde, felterne er udfyldt fra ("Gem kunde" opdaterer den i stedet for at lave en ny). */
  let pickedCustomerId = '';
  let saveTimer: ReturnType<typeof setTimeout> | undefined;
  let settingsTimer: ReturnType<typeof setTimeout> | undefined;

  const money = (ore: number) => `${formatAmount(ore, lang)} ${doc.currency}`;

  function setStatus(kind: 'neutral' | 'ok' | 'danger', text: string, state: string) {
    statusEl.className = `notice notice-${kind}`;
    statusEl.textContent = text;
    statusEl.dataset.state = state;
  }

  function note(sel: string, text: string) {
    const el = $<HTMLElement>(sel);
    el.textContent = text;
    el.hidden = !text;
  }

  // ---------- Nummerering ----------
  /** Numre brugt af andre dokumenter af samme slags (og af udstedte fakturaer, også hvis dokumentet er væk). */
  function usedNumbers(kind: DocKind, exceptId = ''): string[] {
    const fromDocs = data.docs.filter((d) => d.kind === kind && d.id !== exceptId).map((d) => d.number);
    const fromRegister = kind === 'invoice' ? data.register.filter((r) => r.docId !== exceptId).map((r) => r.number) : [];
    return [...fromDocs, ...fromRegister];
  }

  function newDoc(kind: DocKind): Doc {
    const date = today();
    return {
      id: uid(),
      kind,
      number: nextNumber(data.settings.numbering, usedNumbers(kind), date),
      date,
      deliveryDate: '',
      customer: { ...EMPTY_PARTY },
      lines: [emptyLine()],
      currency: data.settings.currency,
      lang: data.settings.docLang,
      note: '',
      fromQuote: '',
    };
  }

  // ---------- Formular ↔ dokument ----------
  function renderDoc() {
    for (const r of form.querySelectorAll<HTMLInputElement>('input[name="kind"]')) r.checked = r.value === doc.kind;
    field('number').value = doc.number;
    field('date').value = doc.date;
    field('deliveryDate').value = doc.deliveryDate;
    field('currency').value = doc.currency;
    field('docLang').value = doc.lang;
    field('customerName').value = doc.customer.name;
    field('customerAddress').value = doc.customer.address;
    field('customerCvr').value = doc.customer.cvr;
    field('customerEmail').value = doc.customer.email;
    field('note').value = doc.note;
    customerPick.value = '';
    pickedCustomerId = '';
    renderLines();
    refresh();
  }

  function readDoc() {
    doc.kind = (form.querySelector<HTMLInputElement>('input[name="kind"]:checked')?.value ?? 'invoice') as DocKind;
    doc.number = field('number').value.trim();
    doc.date = field('date').value;
    doc.deliveryDate = field('deliveryDate').value;
    doc.currency = field('currency').value as Currency;
    doc.lang = field('docLang').value as DocLang;
    doc.customer = {
      ...doc.customer,
      name: field('customerName').value,
      address: field('customerAddress').value,
      cvr: field('customerCvr').value,
      email: field('customerEmail').value,
    };
    doc.note = field('note').value;
  }

  function renderLines() {
    linesEl.replaceChildren();
    doc.lines.forEach((line, i) => linesEl.append(lineRow(line, i)));
  }

  function lineRow(line: Line, i: number): HTMLElement {
    const row = (lineTemplate.content.firstElementChild as HTMLElement).cloneNode(true) as HTMLElement;
    for (const el of row.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-k]')) {
      const k = el.dataset.k as keyof Line;
      const id = `inv-line-${i}-${k}`;
      el.id = id;
      el.closest('.field')!.querySelector('label')!.htmlFor = id;
      if (k === 'unitPrice') el.value = line.unitPrice ? formatAmount(line.unitPrice, lang) : '';
      else if (k === 'quantity' || k === 'discount') el.value = line[k] ? formatQuantity(line[k], lang) : k === 'quantity' ? '' : '';
      else el.value = String(line[k]);
    }
    row.querySelector<HTMLButtonElement>('[data-remove-line]')!.setAttribute('aria-label', `${t.removeLine} ${i + 1}`);
    row.querySelector('output')!.textContent = formatAmount(lineNet(line), lang);
    return row;
  }

  function onLineInput(target: HTMLInputElement | HTMLSelectElement) {
    const row = target.closest<HTMLElement>('[data-line]')!;
    const i = [...linesEl.children].indexOf(row);
    const line = doc.lines[i];
    const k = target.dataset.k as keyof Line;
    const error = row.querySelector<HTMLElement>('[data-line-error]')!;
    let ok = true;
    if (k === 'description' || k === 'unit') line[k] = target.value;
    else if (k === 'vatRate') line.vatRate = Number(target.value) as VatRate;
    else if (k === 'unitPrice') {
      const v = target.value.trim() ? parseAmount(target.value) : 0;
      ok = v !== null && v >= 0;
      if (ok) line.unitPrice = v!;
    } else {
      const v = target.value.trim() ? parseDecimal(target.value) : k === 'quantity' ? 0 : 0;
      ok = v !== null && v >= 0 && (k !== 'discount' || v <= 100);
      if (ok) line[k] = v!;
    }
    target.setAttribute('aria-invalid', String(!ok));
    error.hidden = ![...row.querySelectorAll('[aria-invalid="true"]')].length;
    row.querySelector('output')!.textContent = formatAmount(lineNet(line), lang);
    refresh();
    scheduleSave();
  }

  // ---------- Visning af totaler, mangler, dubletter og lister ----------
  function refresh() {
    const totals = calcTotals(usedLines(doc), data.settings.vatRegistered);
    $<HTMLElement>('[data-total="net"]').textContent = money(totals.net);
    $<HTMLElement>('[data-total="vat"]').textContent = money(totals.vat);
    $<HTMLElement>('[data-total="total"]').textContent = money(totals.total);

    const missing = missingFields(doc, data.settings);
    const list = missingEl.querySelector('ul')!;
    list.replaceChildren(
      ...missing.map((m) => {
        const li = document.createElement('li');
        li.textContent = t.missing[m];
        li.dataset.missing = m;
        return li;
      }),
    );
    missingEl.hidden = !missing.length;
    pdfButton.disabled = missing.length > 0;
    if (statusEl.dataset.state === 'ready' || statusEl.dataset.state === 'incomplete' || !statusEl.dataset.state) {
      if (missing.length) setStatus('neutral', t.msg.incomplete, 'incomplete');
      else setStatus('ok', t.msg.ready, 'ready');
    }

    const dup = doc.number && isDuplicate(doc.number, usedNumbers(doc.kind, doc.id));
    note('[data-duplicate]', dup ? fmt(t.duplicate, { number: doc.number }) : '');
    toInvoiceButton.hidden = doc.kind !== 'quote';
    renderDocs();
  }

  function renderDocs() {
    const docsEl = $<HTMLElement>('[data-docs]');
    const sorted = [...data.docs].sort((a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number, undefined, { numeric: true }));
    docsEl.replaceChildren(
      ...sorted.map((d) => {
        const li = document.createElement('li');
        const label = document.createElement('span');
        const total = calcTotals(usedLines(d), data.settings.vatRegistered).total;
        label.textContent = `${t.kinds[d.kind]} ${d.number || '–'} · ${d.customer.name || '–'} · ${formatAmount(total, lang)} ${d.currency}`;
        li.append(label);
        if (d.id === doc.id) {
          const cur = document.createElement('em');
          cur.textContent = t.current;
          li.append(cur);
        } else {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'link-button';
          b.textContent = t.open;
          b.dataset.openDoc = d.id;
          li.append(b);
        }
        return li;
      }),
    );
    $<HTMLElement>('[data-docs-empty]').hidden = data.docs.length > 0;
  }

  function renderCustomers() {
    const sorted = [...data.customers].sort((a, b) => a.name.localeCompare(b.name, lang));
    customerPick.replaceChildren(customerPick.options[0], ...sorted.map((c) => new Option(c.name || '–', c.id)));
    customerPick.value = pickedCustomerId;
  }

  function renderProducts() {
    const sorted = [...data.products].sort((a, b) => a.description.localeCompare(b.description, lang));
    productPick.replaceChildren(
      productPick.options[0],
      ...sorted.map((p) => new Option(`${p.description} – ${formatAmount(p.unitPrice, lang)}`, p.id)),
    );
    productPick.value = '';
  }

  function renderRegister() {
    note('[data-register-count]', fmt(t.registerCount, { n: data.register.length }));
    const pro = isPro();
    registerButton.disabled = !pro || data.register.length === 0;
    $<HTMLElement>('[data-register-locked]').hidden = !isSaleActive() || pro;
  }

  function renderBackupReminder() {
    const m = data.meta;
    const hasData = data.docs.length > 0 || data.register.length > 0;
    let text = '';
    if (hasData && !m.lastBackup) text = t.backupReminder.never;
    else if (m.lastBackup && Date.now() - Date.parse(m.lastBackup) > 30 * DAY) text = t.backupReminder.old;
    if (m.issuedSinceBackup >= 5) text = fmt(t.backupReminder.many, { n: m.issuedSinceBackup });
    note('[data-backup-reminder]', text);
    note('[data-last-backup]', m.lastBackup ? fmt(t.lastBackup, { date: formatDate(m.lastBackup.slice(0, 10), lang) }) : '');
  }

  // ---------- Gemning ----------
  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => void saveDoc(), 250);
  }

  async function saveDoc() {
    clearTimeout(saveTimer);
    const copy = structuredClone(doc);
    const i = data.docs.findIndex((d) => d.id === doc.id);
    if (i >= 0) data.docs[i] = copy;
    else data.docs.push(copy);
    data.meta.currentDocId = doc.id;
    await store.put('docs', copy);
    await store.saveMeta(data.meta);
    renderDocs();
    renderBackupReminder();
  }

  async function saveSettings() {
    clearTimeout(settingsTimer);
    await store.saveSettings(data.settings);
  }

  /** Gemmer det åbne dokument og skifter. `next` kaldes først bagefter, så et nyt nummer tager højde for det gemte. */
  async function switchTo(next: () => Doc) {
    // saveDoc opdaterer listen i hukommelsen synkront (før første await); derfor kan det nye dokument vises med det
    // samme, så intet, brugeren skriver lige efter klikket, bliver overskrevet, mens der gemmes i baggrunden.
    const saving = saveDoc();
    doc = next();
    const savingNew = saveDoc();
    renderDoc();
    await Promise.all([saving, savingNew]);
  }

  // ---------- Indstillinger ----------
  function renderSettings() {
    const s = data.settings;
    for (const el of settingsEl.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[data-s]')) {
      const value = el.dataset.s!.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], s);
      if (el instanceof HTMLInputElement && el.type === 'checkbox') el.checked = !!value;
      else el.value = String(value ?? '');
    }
    accentHex.value = s.accent;
    for (const r of settingsEl.querySelectorAll<HTMLInputElement>('input[name="template"]')) {
      r.checked = r.value === s.template;
      r.disabled = !!r.dataset.pro && !isPro();
    }
    $<HTMLElement>('[data-template-locked]').hidden = !isSaleActive() || isPro();
    syncSettingsUi();
    renderLogo();
  }

  function syncSettingsUi() {
    $<HTMLElement>('[data-vat-exempt-field]').hidden = data.settings.vatRegistered;
    $<HTMLElement>('[data-prefix-field]').hidden = data.settings.numbering.yearPrefix;
  }

  function onSettingInput(el: HTMLInputElement | HTMLTextAreaElement) {
    const path = el.dataset.s!.split('.');
    const last = path.pop()!;
    const target = path.reduce<Record<string, unknown>>((o, k) => o[k] as Record<string, unknown>, data.settings as unknown as Record<string, unknown>);
    if (el instanceof HTMLInputElement && el.type === 'checkbox') target[last] = el.checked;
    else if (el instanceof HTMLInputElement && el.type === 'number') {
      const n = Math.round(Number(el.value));
      if (!Number.isFinite(n) || el.value === '') return;
      target[last] = n;
    } else if (last === 'accent') {
      const hex = normalizeHex(el.value);
      if (!hex) return;
      target[last] = hex;
      accentHex.value = hex;
    } else target[last] = el.value;
    syncSettingsUi();
    refresh();
    clearTimeout(settingsTimer);
    settingsTimer = setTimeout(() => void saveSettings(), 250);
  }

  function renderLogo() {
    const logo = data.settings.logo;
    logoPreview.hidden = !logo;
    logoRemove.hidden = !logo;
    if (logo) logoPreview.src = logo;
    else logoPreview.removeAttribute('src');
  }

  /** Logoet som RGB på hvid baggrund til PDF'en (højst 600 px på den længste led). */
  async function logoPixels(dataUrl: string): Promise<Logo | null> {
    if (!dataUrl) return null;
    const img = new Image();
    img.src = dataUrl;
    await img.decode();
    const scale = Math.min(1, 600 / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const rgba = ctx.getImageData(0, 0, w, h).data;
    const rgb = new Uint8Array(w * h * 3);
    for (let p = 0, q = 0; p < rgba.length; p += 4, q += 3) {
      rgb[q] = rgba[p];
      rgb[q + 1] = rgba[p + 1];
      rgb[q + 2] = rgba[p + 2];
    }
    return { rgb, width: w, height: h };
  }

  // ---------- Handlinger ----------
  async function onPdf() {
    readDoc();
    if (missingFields(doc, data.settings).length) {
      refresh();
      return;
    }
    try {
      const bytes = await buildInvoicePdf(doc, data.settings, await logoPixels(data.settings.logo));
      download(new Blob([bytes as BlobPart], { type: 'application/pdf' }), pdfFileName(doc));
      await saveDoc();
      if (doc.kind === 'invoice') {
        const entry = registerEntry(doc, data.settings.vatRegistered);
        const i = data.register.findIndex((r) => r.docId === doc.id);
        if (i >= 0) data.register[i] = entry;
        else {
          data.register.push(entry);
          data.meta.issuedSinceBackup++;
        }
        await store.put('register', entry);
        await store.saveMeta(data.meta);
        renderRegister();
        renderBackupReminder();
        setStatus('ok', t.msg.downloaded, 'downloaded');
      } else {
        setStatus('ok', t.msg.quoteDownloaded, 'downloaded');
      }
    } catch (err) {
      console.error(err);
      setStatus('danger', t.msg.pdfError, 'error');
    }
  }

  async function onToInvoice() {
    readDoc();
    const quote = doc;
    await switchTo(() => ({
      ...newDoc('invoice'),
      customer: { ...quote.customer },
      lines: structuredClone(quote.lines),
      currency: quote.currency,
      lang: quote.lang,
      note: quote.note,
      fromQuote: quote.number,
    }));
    setStatus('ok', fmt(t.msg.converted, { number: quote.number }), 'converted');
  }

  async function onSaveCustomer() {
    readDoc();
    const c = doc.customer;
    const existing = data.customers.find((x) => x.id === pickedCustomerId);
    if (!existing && !canSaveMore('customers', data.customers.length)) {
      showLimit('customers');
      return;
    }
    const customer: Customer = { ...c, id: existing?.id ?? uid() };
    if (existing) data.customers[data.customers.indexOf(existing)] = customer;
    else data.customers.push(customer);
    pickedCustomerId = customer.id;
    await store.put('customers', customer);
    renderCustomers();
    note('[data-customer-note]', t.customerSaved);
  }

  async function onSaveProduct(row: HTMLElement) {
    const line = doc.lines[[...linesEl.children].indexOf(row)];
    if (!canSaveMore('products', data.products.length)) {
      showLimit('products');
      return;
    }
    const product: Product = { id: uid(), description: line.description, unit: line.unit, unitPrice: line.unitPrice, vatRate: line.vatRate };
    data.products.push(product);
    await store.put('products', product);
    renderProducts();
    note('[data-product-note]', t.productSaved);
  }

  /** Rolig besked ved grænsen: ingen pop-up, og selve fakturaen kan stadig laves. */
  function showLimit(kind: 'customers' | 'products') {
    const box = $<HTMLElement>(`[data-limit="${kind}"]`);
    box.querySelector('p')!.textContent = `${fmt(kind === 'customers' ? t.pro.customersLimit : t.pro.productsLimit, { n: t.limits[kind] })} ${t.pro.text}`;
    box.hidden = false;
  }

  function insertProduct(id: string) {
    const p = data.products.find((x) => x.id === id);
    if (!p) return;
    const line: Line = { description: p.description, quantity: 1, unit: p.unit, unitPrice: p.unitPrice, discount: 0, vatRate: p.vatRate };
    const last = doc.lines[doc.lines.length - 1];
    if (last && !last.description && !last.unitPrice) doc.lines[doc.lines.length - 1] = line;
    else doc.lines.push(line);
    renderLines();
    refresh();
    scheduleSave();
  }

  async function onBackupSave() {
    readDoc();
    await saveDoc();
    const { meta: _meta, ...rest } = data;
    download(new Blob([buildBackup(rest)], { type: 'application/json' }), `faktura-backup-${today()}.json`);
    data.meta.lastBackup = new Date().toISOString();
    data.meta.issuedSinceBackup = 0;
    await store.saveMeta(data.meta);
    renderBackupReminder();
    note('[data-backup-note]', t.msg.backupSaved);
  }

  async function onBackupLoad(file: File) {
    try {
      const loaded = parseBackup(await file.text());
      const meta: Meta = { lastBackup: new Date().toISOString(), issuedSinceBackup: 0, currentDocId: null };
      await store.replaceAll(loaded, meta);
      await loadAll();
      note('[data-backup-note]', fmt(t.msg.backupLoaded, { docs: loaded.docs.length, customers: loaded.customers.length, products: loaded.products.length }));
    } catch (err) {
      const reason = err instanceof BackupError ? err.message : String(err);
      note('[data-backup-note]', fmt(t.msg.backupError, { reason }));
    }
  }

  async function loadAll() {
    data = await store.load();
    const current = data.docs.find((d) => d.id === data.meta.currentDocId) ?? [...data.docs].sort((a, b) => b.date.localeCompare(a.date))[0];
    doc = current ? structuredClone(current) : newDoc('invoice');
    renderSettings();
    renderCustomers();
    renderProducts();
    renderRegister();
    renderDoc();
    renderBackupReminder();
    setStatus('neutral', '', '');
    refresh();
  }

  // ---------- Hændelser ----------
  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('input', (e) => {
    const target = e.target as HTMLInputElement | HTMLSelectElement;
    if (target.closest('[data-line]')) return onLineInput(target);
    if (target === customerPick || target === productPick) return;
    readDoc();
    refresh();
    scheduleSave();
  });
  form.addEventListener('change', (e) => {
    const target = e.target as HTMLInputElement | HTMLSelectElement;
    if (target.closest('[data-line]')) return onLineInput(target);
    if (target === customerPick) {
      const c = data.customers.find((x) => x.id === customerPick.value);
      pickedCustomerId = c?.id ?? '';
      if (c) {
        doc.customer = { name: c.name, address: c.address, cvr: c.cvr, email: c.email, phone: c.phone };
        for (const [name, k] of [['customerName', 'name'], ['customerAddress', 'address'], ['customerCvr', 'cvr'], ['customerEmail', 'email']] as const)
          field(name).value = doc.customer[k];
        refresh();
        scheduleSave();
      }
      return;
    }
    if (target === productPick) {
      insertProduct(productPick.value);
      productPick.value = '';
      return;
    }
    if (target.name === 'kind') {
      readDoc();
      // Nyt nummer i den valgte slags serie.
      doc.number = nextNumber(data.settings.numbering, usedNumbers(doc.kind, doc.id), doc.date || today());
      field('number').value = doc.number;
    }
    readDoc();
    refresh();
    scheduleSave();
  });
  root.addEventListener('click', (e) => {
    const target = (e.target as HTMLElement).closest<HTMLElement>('button');
    if (!target) return;
    if (target.matches('[data-add-line]')) {
      doc.lines.push(emptyLine());
      renderLines();
      linesEl.lastElementChild?.querySelector<HTMLInputElement>('[data-k="description"]')?.focus();
      refresh();
      scheduleSave();
    } else if (target.matches('[data-remove-line]')) {
      const row = target.closest<HTMLElement>('[data-line]')!;
      doc.lines.splice([...linesEl.children].indexOf(row), 1);
      if (!doc.lines.length) doc.lines.push(emptyLine());
      renderLines();
      refresh();
      scheduleSave();
    } else if (target.matches('[data-save-product]')) void onSaveProduct(target.closest<HTMLElement>('[data-line]')!);
    else if (target.matches('[data-save-customer]')) void onSaveCustomer();
    else if (target.matches('[data-pdf]')) void onPdf();
    else if (target.matches('[data-to-invoice]')) void onToInvoice();
    else if (target.matches('[data-new]')) void switchTo(() => newDoc(target.dataset.new as DocKind));
    else if (target.matches('[data-open-doc]')) {
      const d = data.docs.find((x) => x.id === target.dataset.openDoc);
      if (d) void switchTo(() => structuredClone(d));
    } else if (target.matches('[data-backup-save]')) void onBackupSave();
    else if (target.matches('[data-register-csv]') && isPro()) {
      download(new Blob([registerCsv(data.register, lang)], { type: 'text/csv;charset=utf-8' }), lang === 'da' ? 'fakturaoversigt.csv' : 'invoice-overview.csv');
    } else if (target === logoRemove) {
      data.settings.logo = '';
      logoInput.value = '';
      renderLogo();
      void saveSettings();
    }
  });

  settingsEl.addEventListener('input', (e) => {
    const el = e.target as HTMLInputElement;
    if (el.dataset.s) onSettingInput(el);
  });
  settingsEl.addEventListener('change', (e) => {
    const el = e.target as HTMLInputElement;
    if (el.dataset.s && el.type === 'checkbox') onSettingInput(el);
    if (el.name === 'template' && el.checked) {
      const tpl = el.value as Template;
      if (TEMPLATES.includes(tpl) && (FREE_TEMPLATES.includes(tpl) || isPro())) {
        data.settings.template = tpl;
        void saveSettings();
      }
    }
  });
  accentHex.addEventListener('input', () => {
    const hex = normalizeHex(accentHex.value);
    accentHex.setAttribute('aria-invalid', String(!hex));
    if (!hex) return;
    accentInput.value = hex;
    data.settings.accent = hex;
    void saveSettings();
  });
  logoInput.addEventListener('change', async () => {
    const file = logoInput.files?.[0];
    if (!file) return;
    try {
      data.settings.logo = await readImageFile(file);
      renderLogo();
      await saveSettings();
    } catch {
      logoInput.value = '';
      setStatus('danger', t.msg.logoError, 'logo-error');
    }
  });
  $<HTMLInputElement>('#inv-backup-file').addEventListener('change', (e) => {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (file) void onBackupLoad(file);
  });
  // Gem det sidste, før siden lukkes.
  addEventListener('pagehide', () => {
    if (doc) void saveDoc();
  });

  void (async () => {
    store = await openStore();
    $<HTMLElement>('[data-memory-only]').hidden = store.persistent;
    await loadAll();
    root.dataset.ready = 'true';
  })();
}
