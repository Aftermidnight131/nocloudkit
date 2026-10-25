// Rensning af en tabel: trim, tomme rækker, dubletter, e-mail, telefon (+45), CVR og postnumre. Ren logik uden DOM.

export type IssueKind = 'email' | 'phone' | 'cvr' | 'postal';

export interface ColumnRoles {
  email: number | null;
  phone: number | null;
  cvr: number | null;
  postal: number | null;
}

export interface CleanOptions {
  trim: boolean;
  removeEmpty: boolean;
  /** Kolonner, der tilsammen afgør, om to rækker er dubletter. Tom liste = ingen dubletfjernelse. */
  dedupeColumns: number[];
  roles: ColumnRoles;
  normalizeEmail: boolean;
  normalizePhone: boolean;
  checkCvr: boolean;
  checkPostal: boolean;
  /** Kendte danske postnumre. Tom eller udeladt = intet postnummertjek. */
  postalCodes?: ReadonlySet<string>;
}

export interface CleanStats {
  rowsIn: number;
  rowsOut: number;
  emptyRemoved: number;
  duplicatesRemoved: number;
  invalidEmails: number;
  phonesNormalized: number;
  invalidPhones: number;
  invalidCvr: number;
  unknownPostal: number;
}

export interface CleanResult {
  header: string[];
  rows: string[][];
  /** Problemer pr. række i `rows` (samme index). */
  issues: IssueKind[][];
  stats: CleanStats;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidEmail(value: string): boolean {
  return EMAIL_RE.test(value);
}

/**
 * Danske numre til +45XXXXXXXX. Accepterer mellemrum, bindestreger, punktummer, parenteser og præfiks 0045/45/+45.
 * Udenlandske numre med + eller 00 beholdes (renset). Tomt felt er ikke en fejl.
 */
export function normalizePhoneDK(value: string): { value: string; ok: boolean } {
  const raw = value.trim();
  if (!raw) return { value: '', ok: true };
  let v = raw.replace(/[\s\-.()/]/g, '');
  if (v.startsWith('00')) v = `+${v.slice(2)}`;
  if (/^\d{8}$/.test(v)) return { value: `+45${v}`, ok: true };
  if (/^45\d{8}$/.test(v)) return { value: `+${v}`, ok: true };
  if (/^\+45\d{8}$/.test(v)) return { value: v, ok: true };
  if (/^\+(?!45)\d{6,15}$/.test(v)) return { value: v, ok: true };
  return { value: raw, ok: false };
}

/**
 * CVR-nummer til 8 cifre: fjerner mellemrum, punktummer, bindestreger og "DK"-præfiks.
 * Kun formatkontrol – vi har ikke kunnet bekræfte en kontrolciffer-regel fra en officiel kilde.
 */
export function normalizeCvr(value: string): { value: string; ok: boolean } {
  const raw = value.trim();
  if (!raw) return { value: '', ok: true };
  const v = raw.replace(/^DK/i, '').replace(/[\s.\-]/g, '');
  return /^\d{8}$/.test(v) ? { value: v, ok: true } : { value: raw, ok: false };
}

/** Postnummer: 4 cifre (evt. med "DK-"), der findes i listen. Tomt felt er ikke en fejl. */
export function checkPostal(value: string, codes: ReadonlySet<string>): { value: string; ok: boolean } {
  const raw = value.trim();
  if (!raw) return { value: '', ok: true };
  const v = raw.replace(/^DK-?/i, '');
  return { value: v, ok: /^\d{4}$/.test(v) && codes.has(v) };
}

const ROLE_HEADERS: Record<keyof ColumnRoles, RegExp> = {
  email: /e-?mail|mail/i,
  phone: /tlf|telefon|phone|mobil|mobile|tel\b/i,
  cvr: /cvr|vat|moms/i,
  postal: /post\s*(nr|nummer|kode)|postnr|zip|postcode|postal/i,
};

/** Gætter kolonnernes roller ud fra overskrift og indhold. */
export function detectRoles(header: string[], rows: string[][]): ColumnRoles {
  const roles: ColumnRoles = { email: null, phone: null, cvr: null, postal: null };
  for (const role of Object.keys(ROLE_HEADERS) as (keyof ColumnRoles)[]) {
    const i = header.findIndex((h) => ROLE_HEADERS[role].test(h));
    if (i >= 0) roles[role] = i;
  }
  if (roles.email === null) {
    // Kolonne, hvor mindst halvdelen af de udfyldte felter indeholder @.
    roles.email = header.findIndex((_, c) => {
      const values = rows.map((r) => (r[c] ?? '').trim()).filter(Boolean);
      return values.length > 0 && values.filter((v) => v.includes('@')).length / values.length >= 0.5;
    });
    if (roles.email < 0) roles.email = null;
  }
  return roles;
}

export function cleanTable(headerIn: string[], rowsIn: string[][], o: CleanOptions): CleanResult {
  const width = headerIn.length;
  const fix = (v: string | undefined) => (o.trim ? (v ?? '').trim() : (v ?? ''));
  const header = headerIn.map((h) => fix(h));
  const stats: CleanStats = {
    rowsIn: rowsIn.length,
    rowsOut: 0,
    emptyRemoved: 0,
    duplicatesRemoved: 0,
    invalidEmails: 0,
    phonesNormalized: 0,
    invalidPhones: 0,
    invalidCvr: 0,
    unknownPostal: 0,
  };
  const rows: string[][] = [];
  const issues: IssueKind[][] = [];
  const seen = new Set<string>();
  const postal = o.checkPostal && o.postalCodes && o.postalCodes.size > 0 ? o.postalCodes : null;

  for (const raw of rowsIn) {
    // Korte rækker fyldes op, så alle rækker har lige mange kolonner.
    const row = Array.from({ length: Math.max(width, raw.length) }, (_, i) => fix(raw[i]));
    if (o.removeEmpty && row.every((c) => c.trim() === '')) {
      stats.emptyRemoved++;
      continue;
    }

    const rowIssues: IssueKind[] = [];
    let phoneChanged = false;
    const { email, phone, cvr, postal: postalCol } = o.roles;
    if (email !== null && row[email]) {
      if (o.normalizeEmail) row[email] = row[email].trim().toLowerCase();
      if (!isValidEmail(row[email].trim())) {
        rowIssues.push('email');
        stats.invalidEmails++;
      }
    }
    if (phone !== null && o.normalizePhone && row[phone]) {
      const p = normalizePhoneDK(row[phone]);
      if (p.ok && p.value !== row[phone]) {
        stats.phonesNormalized++;
        phoneChanged = true;
      }
      if (!p.ok) {
        rowIssues.push('phone');
        stats.invalidPhones++;
      }
      row[phone] = p.value;
    }
    if (cvr !== null && o.checkCvr && row[cvr]) {
      const c = normalizeCvr(row[cvr]);
      row[cvr] = c.value;
      if (!c.ok) {
        rowIssues.push('cvr');
        stats.invalidCvr++;
      }
    }
    if (postalCol !== null && postal && row[postalCol]) {
      const p = checkPostal(row[postalCol], postal);
      row[postalCol] = p.value;
      if (!p.ok) {
        rowIssues.push('postal');
        stats.unknownPostal++;
      }
    }

    if (o.dedupeColumns.length) {
      const parts = o.dedupeColumns.map((c) => (row[c] ?? '').trim().toLowerCase());
      // Rækker uden værdi i dublet-kolonnerne regnes ikke som dubletter af hinanden.
      if (parts.some(Boolean)) {
        const key = parts.join('\u0001');
        if (seen.has(key)) {
          stats.duplicatesRemoved++;
          // Fejl og rettelser i en fjernet række tæller ikke med.
          if (phoneChanged) stats.phonesNormalized--;
          for (const kind of rowIssues) {
            if (kind === 'email') stats.invalidEmails--;
            if (kind === 'phone') stats.invalidPhones--;
            if (kind === 'cvr') stats.invalidCvr--;
            if (kind === 'postal') stats.unknownPostal--;
          }
          continue;
        }
        seen.add(key);
      }
    }
    rows.push(row);
    issues.push(rowIssues);
  }
  stats.rowsOut = rows.length;
  return { header, rows, issues, stats };
}
