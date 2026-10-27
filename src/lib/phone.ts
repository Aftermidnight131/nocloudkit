// Telefonnumre: én dansk regel, der deles af CSV-renseren og e-mailsignaturen. Ren logik uden DOM.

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

const pairs = (digits: string) => digits.replace(/(\d{2})(?=\d)/g, '$1 ');

/**
 * Et nummer til visning: danske numre i par (`22 22 19 66`, med `+45 ` foran, hvis det blev skrevet med landekode);
 * udenlandske og ukendte numre som skrevet, med enkelte mellemrum.
 */
export function formatPhoneDisplay(value: string): string {
  const raw = value.trim().replace(/\s+/g, ' ');
  const n = normalizePhoneDK(raw);
  if (!n.ok || !n.value.startsWith('+45')) return raw;
  const local = pairs(n.value.slice(3));
  const compact = raw.replace(/[\s\-.()/]/g, '');
  return /^\d{8}$/.test(compact) ? local : `+45 ${local}`;
}

/** `tel:`-adresse med det rene nummer: danske numre altid med +45, andre kun cifre og et foranstillet +. */
export function telHref(phone: string): string | null {
  const n = normalizePhoneDK(phone);
  if (n.ok && n.value) return `tel:${n.value}`;
  const digits = phone.trim().replace(/[^\d+]/g, '').replace(/(?!^)\+/g, '');
  return digits.replace('+', '').length >= 3 ? `tel:${digits}` : null;
}
