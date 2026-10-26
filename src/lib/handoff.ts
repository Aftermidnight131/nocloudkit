// Overførsel fra e-mailsignaturen til vCard-siden i samme fane. Data ligger kortvarigt i sessionStorage under én nøgle;
// vCard-siden læser dem én gang og sletter dem med det samme. Intet skrives i URL'en.
import { EMPTY_VCARD, type VCardInput } from './vcard';
import type { SignatureInput } from './signature';

export const HANDOFF_KEY = 'nocloudkit:handoff-vcard';
/** Markør i window.name (uden persondata): fortæller vCard-siden, at en overførsel er sat i gang, også når lageret er blokeret. */
export const HANDOFF_MARKER = 'nocloudkit:handoff';

/** "Nørregade 12, 8000 Aarhus C" → gade, postnr. og by. Kan adressen ikke deles sikkert, kommer det hele i gadefeltet. */
export function splitAddress(address: string): Pick<VCardInput, 'street' | 'postalCode' | 'city'> {
  const v = address.trim();
  const comma = v.lastIndexOf(',');
  if (comma > 0) {
    const m = /^(\d{4,5})\s+(.+)$/.exec(v.slice(comma + 1).trim());
    if (m) return { street: v.slice(0, comma).trim(), postalCode: m[1], city: m[2].trim() };
  }
  return { street: v, postalCode: '', city: '' };
}

/** Kun de felter, vCard har. Logo-URL og sociale links kommer ikke med. */
export function signatureToVcard(s: SignatureInput): VCardInput {
  return {
    ...EMPTY_VCARD,
    firstName: s.firstName.trim(),
    lastName: s.lastName.trim(),
    title: s.title.trim(),
    org: s.company.trim(),
    phone: s.phone.trim(),
    mobile: s.mobile.trim(),
    email: s.email.trim(),
    url: s.website.trim(),
    ...splitAddress(s.address),
  };
}

/** Læser overførte værdier og tjekker, at de har den rigtige form. Ukendte felter og andet end tekst ignoreres. */
export function parseHandoff(raw: string | null): VCardInput | null {
  if (!raw) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!data || typeof data !== 'object') return null;
  const out = { ...EMPTY_VCARD };
  for (const key of Object.keys(EMPTY_VCARD) as (keyof VCardInput)[]) {
    const value = (data as Record<string, unknown>)[key];
    if (typeof value === 'string') out[key] = value;
  }
  return out;
}
