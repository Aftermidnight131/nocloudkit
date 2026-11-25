// Backup af alle fakturadata som én JSON-fil og CSV-oversigten over udstedte fakturaer. Ren logik.
import { DEFAULT_SETTINGS, formatDate, type Customer, type Doc, type Product, type RegisterEntry, type Settings } from './model';

export const BACKUP_FORMAT = 'offsky-faktura';
/** Formatnavnet fra før navneskiftet; import tager stadig imod det, så backups lavet under test kan læses. */
export const LEGACY_BACKUP_FORMAT = 'nocloudkit-faktura';
export const BACKUP_VERSION = 1;

export interface InvoiceData {
  settings: Settings;
  customers: Customer[];
  products: Product[];
  docs: Doc[];
  register: RegisterEntry[];
}

export interface Backup extends InvoiceData {
  format: typeof BACKUP_FORMAT;
  version: number;
  /** ISO-tidspunkt for backuppen. */
  createdAt: string;
}

export function buildBackup(data: InvoiceData, now = new Date()): string {
  const backup: Backup = { format: BACKUP_FORMAT, version: BACKUP_VERSION, createdAt: now.toISOString(), ...data };
  return JSON.stringify(backup, null, 2);
}

export class BackupError extends Error {}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const arr = (v: unknown, name: string): unknown[] => {
  if (v === undefined) return [];
  if (!Array.isArray(v)) throw new BackupError(`${name} er ikke en liste`);
  return v;
};

/**
 * Læser en backup. Alt indlæses – også flere kunder og produkter end gratis-grænsen (data slettes aldrig pga. grænsen).
 * Manglende indstillinger fyldes med standardværdier, så ældre backupper kan læses.
 */
export function parseBackup(json: string): InvoiceData {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new BackupError('Ikke gyldig JSON');
  }
  if (!isObj(raw) || (raw.format !== BACKUP_FORMAT && raw.format !== LEGACY_BACKUP_FORMAT)) throw new BackupError('Ikke en Offsky-fakturabackup');
  if (typeof raw.version !== 'number' || raw.version > BACKUP_VERSION) throw new BackupError('Ukendt backup-version');
  const s = isObj(raw.settings) ? raw.settings : {};
  const settings: Settings = {
    ...DEFAULT_SETTINGS,
    ...s,
    seller: { ...DEFAULT_SETTINGS.seller, ...(isObj(s.seller) ? s.seller : {}) },
    payment: { ...DEFAULT_SETTINGS.payment, ...(isObj(s.payment) ? s.payment : {}) },
    numbering: { ...DEFAULT_SETTINGS.numbering, ...(isObj(s.numbering) ? s.numbering : {}) },
  } as Settings;
  const withId = (list: unknown[], name: string) =>
    list.map((x) => {
      if (!isObj(x) || typeof x.id !== 'string') throw new BackupError(`${name} mangler id`);
      return x;
    });
  return {
    settings,
    customers: withId(arr(raw.customers, 'customers'), 'customers') as unknown as Customer[],
    products: withId(arr(raw.products, 'products'), 'products') as unknown as Product[],
    docs: withId(arr(raw.docs, 'docs'), 'docs') as unknown as Doc[],
    register: arr(raw.register, 'register') as RegisterEntry[],
  };
}

const CSV_HEADER = {
  da: ['Fakturanr.', 'Dato', 'Kunde', 'Beløb ekskl. moms', 'Moms', 'I alt', 'Valuta', 'Type'],
  en: ['Invoice no.', 'Date', 'Customer', 'Amount excl. VAT', 'VAT', 'Total', 'Currency', 'Type'],
};

/**
 * Oversigt over udstedte fakturaer til bogføring/revisor. Dansk: semikolon, komma som decimaltegn, dd-mm-åååå og
 * UTF-8 med BOM (åbner rigtigt i dansk Excel). Sorteret efter dato og nummer, med totaler pr. valuta til sidst.
 */
export function registerCsv(entries: RegisterEntry[], lang: 'da' | 'en'): string {
  const sep = lang === 'da' ? ';' : ',';
  const num = (ore: number) => {
    const s = (ore / 100).toFixed(2);
    return lang === 'da' ? s.replace('.', ',') : s;
  };
  // Kun separatoren, anførselstegn og linjeskift kræver anførselstegn (ikke kommaet i danske beløb).
  const cell = (v: string) => (v.includes(sep) || /["\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const type = lang === 'da' ? 'Faktura' : 'Invoice';
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date) || a.number.localeCompare(b.number, undefined, { numeric: true }));
  const rows = [CSV_HEADER[lang].map(cell).join(sep)];
  for (const e of sorted) rows.push([e.number, formatDate(e.date, 'da'), e.customer, num(e.net), num(e.vat), num(e.total), e.currency, type].map(cell).join(sep));
  const totalLabel = lang === 'da' ? 'I alt' : 'Total';
  for (const currency of [...new Set(sorted.map((e) => e.currency))]) {
    const list = sorted.filter((e) => e.currency === currency);
    const sum = (k: 'net' | 'vat' | 'total') => num(list.reduce((s, e) => s + e[k], 0));
    rows.push([totalLabel, '', '', sum('net'), sum('vat'), sum('total'), currency, ''].map(cell).join(sep));
  }
  return '﻿' + rows.join('\r\n') + '\r\n';
}
