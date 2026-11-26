// vCard 3.0 (RFC 2426) som UTF-8-tekst. Ren logik uden DOM.

export interface VCardInput {
  firstName: string;
  lastName: string;
  title: string;
  org: string;
  phone: string;
  mobile: string;
  email: string;
  url: string;
  /** Profil-URL, fx LinkedIn (besked 032). */
  profile: string;
  street: string;
  postalCode: string;
  city: string;
  country: string;
  note: string;
}

export const EMPTY_VCARD: VCardInput = {
  firstName: '',
  lastName: '',
  title: '',
  org: '',
  phone: '',
  mobile: '',
  email: '',
  url: '',
  profile: '',
  street: '',
  postalCode: '',
  city: '',
  country: '',
  note: '',
};

/** Escaping af tekstværdier: \ ; , og linjeskift (RFC 2426, afsnit 4). */
export function escapeVCard(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n');
}

const enc = new TextEncoder();

/**
 * Folder en linje til højst 75 bytes pr. linje (CRLF + mellemrum), uden at dele et UTF-8-tegn.
 * Fortsættelseslinjer tæller mellemrummet med i de 75 bytes.
 */
export function foldLine(line: string): string {
  if (enc.encode(line).length <= 75) return line;
  const parts: string[] = [];
  let current = '';
  let bytes = 0;
  let limit = 75;
  for (const ch of line) {
    const size = enc.encode(ch).length;
    if (bytes + size > limit) {
      parts.push(current);
      current = '';
      bytes = 0;
      limit = 74;
    }
    current += ch;
    bytes += size;
  }
  parts.push(current);
  return parts.join('\r\n ');
}

function normalizeUrl(url: string): string {
  const v = url.trim();
  if (!v) return '';
  return /^[a-z][a-z\d+.-]*:/i.test(v) ? v : `https://${v}`;
}

/** Etiketten til profil-linket: "LinkedIn" for linkedin.com, ellers værtsnavnet uden www (fx github.com). */
export function profileLabel(url: string): string {
  let host = '';
  try {
    host = new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'Profil';
  }
  return /(^|\.)linkedin\.com$/.test(host) ? 'LinkedIn' : host || 'Profil';
}

/**
 * Bygger et vCard. Returnerer null, hvis der hverken er navn eller firma.
 * `fold: true` folder lange linjer (til .vcf-filen); QR-koden bruger ufoldede linjer for at spare plads.
 * `compact: true` tager kun navn, telefon og e-mail med (til en lille QR-kode på et trykt visitkort).
 */
export function buildVCard(input: VCardInput, { fold = false, compact = false } = {}): string | null {
  const v = Object.fromEntries(Object.entries(input).map(([k, x]) => [k, x.trim()])) as VCardInput;
  const fullName = [v.firstName, v.lastName].filter(Boolean).join(' ');
  if (!fullName && !v.org) return null;

  const lines = ['BEGIN:VCARD', 'VERSION:3.0'];
  lines.push(`N:${escapeVCard(v.lastName)};${escapeVCard(v.firstName)};;;`);
  lines.push(`FN:${escapeVCard(fullName || v.org)}`);
  if (v.org && !compact) lines.push(`ORG:${escapeVCard(v.org)}`);
  if (v.title && !compact) lines.push(`TITLE:${escapeVCard(v.title)}`);
  if (v.phone) lines.push(`TEL;TYPE=WORK,VOICE:${escapeVCard(v.phone)}`);
  if (v.mobile) lines.push(`TEL;TYPE=CELL:${escapeVCard(v.mobile)}`);
  if (v.email) lines.push(`EMAIL;TYPE=INTERNET:${escapeVCard(v.email)}`);
  if (compact) {
    lines.push('END:VCARD');
    return lines.join('\r\n') + '\r\n';
  }
  if (v.url) lines.push(`URL:${normalizeUrl(v.url)}`);
  if (v.profile) {
    // En almindelig ekstra URL-linje uden gruppe (besked 033): mange QR-scannere (ZXing og apps bygget på den) læser kun
    // linjer, der begynder med "URL", og sprang Apples `item1.URL` over. Ingen X-ABLabel og ingen X-SOCIALPROFILE.
    // Etiketten står som TYPE, fx TYPE=linkedin; iPhone viser den formentlig som en ekstra URL uden etiketten "LinkedIn".
    const url = normalizeUrl(v.profile);
    const type = profileLabel(url).toLowerCase().replace(/[^a-z0-9.-]/g, '');
    lines.push(`URL;TYPE=${type || 'profile'}:${url}`);
  }
  if (v.street || v.postalCode || v.city || v.country) {
    // ADR: postboks;udvidet adresse;gade;by;region;postnummer;land
    const adr = ['', '', v.street, v.city, '', v.postalCode, v.country].map(escapeVCard).join(';');
    lines.push(`ADR;TYPE=WORK:${adr}`);
  }
  if (v.note) lines.push(`NOTE:${escapeVCard(v.note)}`);
  lines.push('END:VCARD');

  return (fold ? lines.map(foldLine) : lines).join('\r\n') + '\r\n';
}

/** Filnavn uden tegn, som styresystemer ikke tillader. */
export function vcardFileName(input: VCardInput, fallback: string): string {
  const name = [input.firstName, input.lastName].filter(Boolean).join(' ').trim() || input.org.trim() || fallback;
  return `${name.replace(/[\\/:*?"<>|]+/g, '').replace(/\s+/g, '-')}.vcf`;
}
