// Faktura og tilbud: datamodel og beregning. Alle beløb er heltal i øre/cent, så der aldrig opstår afrundingsfejl
// fra kommatal. Ren logik uden DOM.

export type DocKind = 'invoice' | 'quote';
export type Currency = 'DKK' | 'EUR';
export type DocLang = 'da' | 'en';
export const VAT_RATES = [25, 0] as const;
export type VatRate = (typeof VAT_RATES)[number];
export const CURRENCIES: Currency[] = ['DKK', 'EUR'];

export interface Line {
  description: string;
  /** Antal, fx 1, 1,5 eller 0,25 (timer). */
  quantity: number;
  unit: string;
  /** Enhedspris ekskl. moms i øre/cent. */
  unitPrice: number;
  /** Rabat i procent (0–100). */
  discount: number;
  vatRate: VatRate;
}

export interface Party {
  name: string;
  /** Adresse over flere linjer. */
  address: string;
  /** CVR/SE-nummer (sælger: påkrævet; køber: valgfrit). */
  cvr: string;
  email: string;
  phone: string;
}

export interface Payment {
  regNo: string;
  accountNo: string;
  iban: string;
  bic: string;
  /** MobilePay-nummer (vises på fakturaen, når det er udfyldt). */
  mobilePay: string;
  /** Tekst under betalingsoplysningerne; standardteksten oversættes til dokumentets sprog, tom = ingen tekst. */
  reference: string;
  /** Betalingsfrist i dage. */
  termsDays: number;
  note: string;
}

export interface Numbering {
  prefix: string;
  /** Årstal som præfiks (fx 2027-001): tælleren starter forfra hvert år. */
  yearPrefix: boolean;
  start: number;
  digits: number;
}

export const TEMPLATES = ['classic', 'minimal', 'modern', 'compact'] as const;
export type Template = (typeof TEMPLATES)[number];
/** De to første skabeloner er gratis; resten kræver Pro (besked 016). */
export const FREE_TEMPLATES: readonly Template[] = ['classic', 'minimal'];

export interface Settings {
  seller: Party;
  payment: Payment;
  numbering: Numbering;
  vatRegistered: boolean;
  /** Begrundelse, når sælger ikke er momsregistreret (vises på fakturaen). */
  vatExemptText: string;
  /** Logo som data-URL (PNG/JPG), eller tomt. */
  logo: string;
  accent: string;
  template: Template;
  currency: Currency;
  docLang: DocLang;
}

export interface Doc {
  id: string;
  kind: DocKind;
  number: string;
  /** ISO-dato (yyyy-mm-dd). */
  date: string;
  /** Leveringsdato, hvis den afviger fra fakturadatoen; ellers tom. */
  deliveryDate: string;
  customer: Party;
  lines: Line[];
  currency: Currency;
  lang: DocLang;
  note: string;
  /** Tilbud, som fakturaen er lavet af (nummer). */
  fromQuote: string;
}

export interface Customer extends Party {
  id: string;
}

export interface Product {
  id: string;
  description: string;
  unit: string;
  unitPrice: number;
  vatRate: VatRate;
}

/** Én udstedt faktura i registret (grundlag for CSV-oversigten). Gemmes, når fakturaens PDF hentes. */
export interface RegisterEntry {
  docId: string;
  number: string;
  date: string;
  customer: string;
  net: number;
  vat: number;
  total: number;
  currency: Currency;
  /** Fakturatype; kreditnotaer findes ikke endnu. */
  kind: 'invoice';
}

export const EMPTY_PARTY: Party = { name: '', address: '', cvr: '', email: '', phone: '' };

export const DEFAULT_SETTINGS: Settings = {
  seller: { ...EMPTY_PARTY },
  payment: { regNo: '', accountNo: '', iban: '', bic: '', mobilePay: '', reference: 'Angiv fakturanummeret ved betaling.', termsDays: 14, note: '' },
  numbering: { prefix: '', yearPrefix: true, start: 1, digits: 3 },
  vatRegistered: true,
  vatExemptText: '',
  logo: '',
  accent: '#0b6b4e',
  template: 'classic',
  currency: 'DKK',
  docLang: 'da',
};

/** Gemte indstillinger fra en ældre version får standardværdier for nye felter. */
export function withDefaults(s: Partial<Settings> | undefined): Settings {
  const d = structuredClone(DEFAULT_SETTINGS);
  if (!s) return d;
  return { ...d, ...s, seller: { ...d.seller, ...s.seller }, payment: { ...d.payment, ...s.payment }, numbering: { ...d.numbering, ...s.numbering } };
}

export const emptyLine = (): Line => ({ description: '', quantity: 1, unit: '', unitPrice: 0, discount: 0, vatRate: 25 });

/** Afrunding til nærmeste hele øre; halve øre rundes væk fra nul (kaufmännisch), som i regnskaber. */
export function roundOre(value: number): number {
  return Math.sign(value) * Math.round(Math.abs(value) + 1e-9);
}

/** Linjens beløb ekskl. moms efter rabat, i øre. */
export function lineNet(line: Line): number {
  const discount = Math.min(100, Math.max(0, line.discount || 0));
  return roundOre(line.quantity * line.unitPrice * (1 - discount / 100));
}

/** Rabatten på en linje i øre (forskellen mellem fuld pris og linjebeløbet). */
export function lineDiscount(line: Line): number {
  return roundOre(line.quantity * line.unitPrice) - lineNet(line);
}

export interface VatGroup {
  rate: VatRate;
  /** Momsgrundlag (sum af linjebeløb ekskl. moms med denne sats). */
  base: number;
  vat: number;
}

export interface Totals {
  net: number;
  discount: number;
  vatGroups: VatGroup[];
  vat: number;
  total: number;
}

/**
 * Totaler. Linjebeløb afrundes til øre på linjeniveau; momsen beregnes én gang pr. sats af summen af linjebeløbene
 * (ikke pr. linje), så momsen passer med momsgrundlaget. Uden momsregistrering er momsen 0.
 */
export function calcTotals(lines: Line[], vatRegistered = true): Totals {
  const net = lines.reduce((s, l) => s + lineNet(l), 0);
  const discount = lines.reduce((s, l) => s + lineDiscount(l), 0);
  const groups = new Map<VatRate, number>();
  for (const l of lines) {
    const rate = vatRegistered ? l.vatRate : 0;
    groups.set(rate, (groups.get(rate) ?? 0) + lineNet(l));
  }
  const vatGroups = [...groups.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([rate, base]) => ({ rate, base, vat: roundOre((base * rate) / 100) }));
  const vat = vatGroups.reduce((s, g) => s + g.vat, 0);
  return { net, discount, vatGroups, vat, total: net + vat };
}

/** Beløb med dansk eller engelsk talformat uden valutategn, fx 1.234,50 / 1,234.50. */
export function formatAmount(ore: number, lang: DocLang): string {
  return new Intl.NumberFormat(lang === 'da' ? 'da-DK' : 'en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(ore / 100);
}

/** Antal med op til 2 decimaler. */
export function formatQuantity(q: number, lang: DocLang): string {
  return new Intl.NumberFormat(lang === 'da' ? 'da-DK' : 'en-GB', { maximumFractionDigits: 2 }).format(q);
}

/**
 * Læser et beløb eller antal, som brugeren skriver: "1.234,50", "1234,5", "1234.50" eller "1,234.50".
 * Det sidste af komma/punktum er decimaltegnet, hvis der står 1–2 cifre efter det. null ved ugyldigt input.
 */
export function parseDecimal(input: string): number | null {
  const v = input.replace(/\s|kr\.?|dkk|eur|€/gi, '');
  if (!v) return null;
  if (!/^-?[\d.,]+$/.test(v)) return null;
  const lastSep = Math.max(v.lastIndexOf(','), v.lastIndexOf('.'));
  let intPart = v;
  let frac = '';
  if (lastSep >= 0 && v.length - lastSep - 1 <= 2 && v.length - lastSep - 1 > 0) {
    intPart = v.slice(0, lastSep);
    frac = v.slice(lastSep + 1);
  } else if (lastSep >= 0 && v.length - lastSep - 1 === 0) {
    return null;
  }
  const digits = intPart.replace(/[.,]/g, '');
  if (!/^-?\d+$/.test(digits)) return null;
  return Number(`${digits}.${frac || '0'}`);
}

/** Beløb i øre fra brugerinput, eller null. */
export function parseAmount(input: string): number | null {
  const n = parseDecimal(input);
  return n === null ? null : roundOre(n * 100);
}

/** Forfaldsdato som ISO-dato. */
export function dueDate(date: string, termsDays: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + Math.max(0, Math.round(termsDays)));
  return d.toISOString().slice(0, 10);
}

/** Dansk datoformat dd-mm-åååå (også i CSV-oversigten) eller engelsk dd/mm/yyyy. */
export function formatDate(iso: string, lang: DocLang): string {
  const [y, m, d] = iso.split('-');
  return lang === 'da' ? `${d}-${m}-${y}` : `${d}/${m}/${y}`;
}

export function registerEntry(doc: Doc, vatRegistered: boolean): RegisterEntry {
  const t = calcTotals(doc.lines, vatRegistered);
  return { docId: doc.id, number: doc.number, date: doc.date, customer: doc.customer.name.trim(), net: t.net, vat: t.vat, total: t.total, currency: doc.currency, kind: 'invoice' };
}
