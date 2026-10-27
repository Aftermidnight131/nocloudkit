// E-mailsignatur: bygger signaturen som tabel-HTML med inline-styles og som ren tekst. Ren logik uden DOM.
// Mailprogrammer (især Outlook på Windows) viser kun det mest basale: tabeller, inline-styles, websikre skrifttyper
// og billeder fra offentlige https-adresser. Derfor ingen <style>, ingen webfonte, ingen SVG og ingen data:-billeder.
import { normalizeHex } from './qr/contrast';
import { formatPhoneDisplay, telHref } from './phone';

export { telHref };

export const SOCIAL_KEYS = ['linkedin', 'facebook', 'instagram', 'x', 'github'] as const;
export type SocialKey = (typeof SOCIAL_KEYS)[number];

export interface SignatureInput {
  /** Egen hilsen (kun når designets hilsen er "custom"); gemmes aldrig. */
  greetingText: string;
  firstName: string;
  lastName: string;
  title: string;
  company: string;
  phone: string;
  mobile: string;
  email: string;
  website: string;
  address: string;
  logoUrl: string;
  linkedin: string;
  facebook: string;
  instagram: string;
  x: string;
  github: string;
}

export const EMPTY_SIGNATURE: SignatureInput = {
  greetingText: '',
  firstName: '',
  lastName: '',
  title: '',
  company: '',
  phone: '',
  mobile: '',
  email: '',
  website: '',
  address: '',
  logoUrl: '',
  linkedin: '',
  facebook: '',
  instagram: '',
  x: '',
  github: '',
};

export const TEMPLATES = ['classic', 'compact', 'modern'] as const;
export type Template = (typeof TEMPLATES)[number];

export const FONT_SIZES = { small: 12, normal: 14, large: 16 } as const;
export type FontSize = keyof typeof FONT_SIZES;

/** Faste hilsner (teksten står i sprogfilen), egen tekst eller ingen. */
export const GREETINGS = ['none', 'g1', 'g2', 'g3', 'g4', 'custom'] as const;
export type Greeting = (typeof GREETINGS)[number];
export const MAX_GREETING_LENGTH = 40;

export const LABEL_STYLES = ['full', 'short', 'none'] as const;
export type LabelStyle = (typeof LABEL_STYLES)[number];

export interface SignatureDesign {
  template: Template;
  /** Accentfarve som #rrggbb. */
  accent: string;
  fontSize: FontSize;
  greeting: Greeting;
  /** Etiketter foran kontaktlinjerne: fulde ord, korte eller ingen. */
  labelStyle: LabelStyle;
}

export const DEFAULT_DESIGN: SignatureDesign = { template: 'classic', accent: '#0b6b4e', fontSize: 'normal', greeting: 'none', labelStyle: 'full' };

export const CONTACT_KEYS = ['phone', 'mobile', 'email', 'website', 'address'] as const;
export type ContactKey = (typeof CONTACT_KEYS)[number];

/** Tekster i selve signaturen (fx "Telefon"/"Tlf."), så den følger sidens sprog. */
export interface SignatureLabels {
  full: Record<ContactKey, string>;
  short: Record<ContactKey, string>;
  greetings: Record<Exclude<Greeting, 'none' | 'custom'>, string>;
  social: Record<SocialKey, string>;
}

/** Hilsenen, som den står i signaturen, eller ''. */
export function greetingText(input: SignatureInput, design: SignatureDesign, labels: SignatureLabels): string {
  if (design.greeting === 'none') return '';
  if (design.greeting === 'custom') return input.greetingText.trim().slice(0, MAX_GREETING_LENGTH);
  return labels.greetings[design.greeting] ?? '';
}

function contactLabels(design: SignatureDesign, labels: SignatureLabels): Record<ContactKey, string> | null {
  return design.labelStyle === 'none' ? null : (labels[design.labelStyle] ?? labels.full);
}

const FONT = 'Arial, Helvetica, sans-serif';
const TEXT_COLOR = '#222222';
const MUTED_COLOR = '#555555';
const LOGO_WIDTH: Record<Template, number> = { classic: 80, compact: 0, modern: 120 };

export function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/**
 * Et link, man kan klikke på: kun http og https. Uden protokol lægges https:// foran ("eksempel.dk").
 * Alt andet (fx `javascript:`) giver null og kommer ikke med.
 */
export function webUrl(value: string): string | null {
  const v = value.trim();
  if (!v) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(v) ? v : `https://${v}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    if (!url.hostname.includes('.')) return null;
    return url.href;
  } catch {
    return null;
  }
}

export type ImageUrlCheck = 'empty' | 'ok' | 'invalid' | 'insecure' | 'data';

/** Logoet skal være en offentlig https-adresse; data:-billeder blokeres eller fjernes af Gmail og Outlook. */
export function checkImageUrl(value: string): ImageUrlCheck {
  const v = value.trim();
  if (!v) return 'empty';
  if (/^data:/i.test(v)) return 'data';
  try {
    const url = new URL(v);
    if (url.protocol === 'http:') return 'insecure';
    if (url.protocol !== 'https:' || !url.hostname.includes('.')) return 'invalid';
    return 'ok';
  } catch {
    return 'invalid';
  }
}

export function mailHref(email: string): string | null {
  const v = email.trim();
  return /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(v) ? `mailto:${v}` : null;
}

/** Hjemmesiden som kort tekst: uden protokol, www og afsluttende skråstreg. */
export function displayUrl(href: string): string {
  return href.replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/$/, '');
}

function fullName(input: SignatureInput): string {
  return [input.firstName, input.lastName].map((s) => s.trim()).filter(Boolean).join(' ');
}

/** Der er noget at vise, når mindst ét felt (ud over logoet) er udfyldt. */
export function hasContent(input: SignatureInput): boolean {
  return (Object.keys(input) as (keyof SignatureInput)[]).some((k) => k !== 'logoUrl' && k !== 'greetingText' && input[k].trim() !== '');
}

interface Parts {
  greeting: string;
  name: string;
  /** "Titel, Firma" eller det, der er udfyldt. */
  role: string;
  /** Kontaktlinjer som færdig HTML. */
  contacts: string[];
  socials: string[];
  address: string;
  logo: string | null;
}

function parts(input: SignatureInput, design: SignatureDesign, labels: SignatureLabels): Parts {
  const accent = normalizeHex(design.accent) ?? DEFAULT_DESIGN.accent;
  const link = (href: string, text: string) =>
    `<a href="${escapeHtml(href)}" style="color:${accent};text-decoration:none;">${escapeHtml(text)}</a>`;
  // Etiketten skiller sig ud fra værdien: fed i Klassisk og Kompakt, accentfarve i Moderne.
  const names = contactLabels(design, labels);
  const labelCss = design.template === 'modern' ? `color:${accent};font-weight:bold;` : `color:${TEXT_COLOR};font-weight:bold;`;
  const label = (key: ContactKey) => (names ? `<span style="${labelCss}">${escapeHtml(names[key])}</span> ` : '');

  const contacts: string[] = [];
  for (const key of ['phone', 'mobile'] as const) {
    const v = input[key].trim();
    if (!v) continue;
    // Pæn visning (22 22 19 66), men det rene nummer i linket (tel:+4522221966).
    const href = telHref(v);
    const shown = formatPhoneDisplay(v);
    contacts.push(label(key) + (href ? link(href, shown) : escapeHtml(shown)));
  }
  const email = input.email.trim();
  if (email) {
    const href = mailHref(email);
    contacts.push(label('email') + (href ? link(href, email) : escapeHtml(email)));
  }
  const site = webUrl(input.website);
  if (site) contacts.push(label('website') + link(site, displayUrl(site)));

  const socials: string[] = [];
  for (const key of SOCIAL_KEYS) {
    const href = webUrl(input[key]);
    if (href) socials.push(link(href, labels.social[key]));
  }

  const name = fullName(input);
  const logoUrl = checkImageUrl(input.logoUrl) === 'ok' ? input.logoUrl.trim() : null;
  const width = LOGO_WIDTH[design.template];
  const logo =
    logoUrl && width
      ? `<img src="${escapeHtml(logoUrl)}" alt="${escapeHtml(input.company.trim() || name)}" width="${width}" style="display:block;border:0;width:${width}px;max-width:${width}px;height:auto;">`
      : null;

  const address = input.address.trim();
  return {
    greeting: escapeHtml(greetingText(input, design, labels)),
    name: escapeHtml(name),
    role: escapeHtml([input.title, input.company].map((s) => s.trim()).filter(Boolean).join(', ')),
    contacts,
    socials,
    address: address ? label('address') + `<span style="color:${MUTED_COLOR};">${escapeHtml(address)}</span>` : '',
    logo,
  };
}

/**
 * Signaturen som HTML: kun tabeller (med tbody, som browsere alligevel tilføjer ved kopiering), inline-styles og simple tekst-elementer (a, span, strong, br, img).
 * null, hvis intet er udfyldt.
 */
export function buildSignatureHtml(input: SignatureInput, design: SignatureDesign, labels: SignatureLabels): string | null {
  if (!hasContent(input)) return null;
  const p = parts(input, design, labels);
  const size = FONT_SIZES[design.fontSize] ?? FONT_SIZES.normal;
  const accent = normalizeHex(design.accent) ?? DEFAULT_DESIGN.accent;
  const nameHtml = p.name ? `<strong style="font-size:${size + 4}px;color:${design.template === 'modern' ? accent : TEXT_COLOR};">${p.name}</strong>` : '';
  const roleHtml = p.role ? `<span style="color:${MUTED_COLOR};">${p.role}</span>` : '';
  const addressHtml = p.address;
  // Hilsenen står på sin egen linje over navnet, i accentfarven og aldrig større end navnet (kursiv undtagen i Kompakt).
  const greetingHtml = p.greeting
    ? `<span style="color:${accent};${design.template === 'compact' ? '' : 'font-style:italic;'}">${p.greeting}</span>`
    : '';
  const socialHtml = p.socials.join(' &nbsp;|&nbsp; ');
  const td = (content: string, extra = '') => `<td style="padding:0;${extra}">${content}</td>`;
  const row = (content: string, extra = '') => `<tr>${td(content, extra)}</tr>`;
  const lines = (items: string[]) => items.filter(Boolean).map((c) => row(c)).join('');
  const table = (rows: string, extra = '') =>
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;${extra}"><tbody>${rows}</tbody></table>`;
  const outer = `font-family:${FONT};font-size:${size}px;line-height:1.45;color:${TEXT_COLOR};`;

  if (design.template === 'compact') {
    const head = [nameHtml, roleHtml].filter(Boolean).join(' &nbsp;·&nbsp; ');
    const contactLine = p.contacts.join(' &nbsp;|&nbsp; ');
    return table(lines([greetingHtml, head, contactLine, addressHtml, socialHtml]), outer);
  }

  if (design.template === 'modern') {
    const text = table(lines([greetingHtml, nameHtml, roleHtml]));
    const contacts = table(lines([...p.contacts, addressHtml, socialHtml]));
    return table(
      (p.logo ? row(p.logo, 'padding-bottom:8px;') : '') + row(text, 'padding-bottom:6px;') + row(contacts, `border-top:2px solid ${accent};padding-top:6px;`),
      outer,
    );
  }

  // Klassisk: logo til venstre, tekst til højre bag en lodret streg i accentfarven.
  const text = table(lines([greetingHtml, nameHtml, roleHtml]) + (p.contacts.length || addressHtml || socialHtml ? row('&nbsp;', 'font-size:6px;line-height:6px;') : '') + lines([...p.contacts, addressHtml, socialHtml]));
  const cells = (p.logo ? td(p.logo, 'vertical-align:top;padding-right:12px;') : '') + td(text, `vertical-align:top;border-left:2px solid ${accent};padding-left:12px;`);
  return table(`<tr>${cells}</tr>`, outer);
}

/** Signaturen som ren tekst (til text/plain og mailprogrammer, der ikke viser HTML). */
export function buildSignatureText(input: SignatureInput, labels: SignatureLabels, design: SignatureDesign = DEFAULT_DESIGN): string | null {
  if (!hasContent(input)) return null;
  const out: string[] = [];
  const names = contactLabels(design, labels);
  const label = (key: ContactKey, value: string) => (names ? `${names[key]} ${value}` : value);
  const greeting = greetingText(input, design, labels);
  if (greeting) out.push(greeting);
  const name = fullName(input);
  if (name) out.push(name);
  const role = [input.title, input.company].map((s) => s.trim()).filter(Boolean).join(', ');
  if (role) out.push(role);
  if (input.phone.trim()) out.push(label('phone', formatPhoneDisplay(input.phone)));
  if (input.mobile.trim()) out.push(label('mobile', formatPhoneDisplay(input.mobile)));
  if (input.email.trim()) out.push(label('email', input.email.trim()));
  const site = webUrl(input.website);
  if (site) out.push(label('website', displayUrl(site)));
  if (input.address.trim()) out.push(label('address', input.address.trim()));
  for (const key of SOCIAL_KEYS) {
    const href = webUrl(input[key]);
    if (href) out.push(`${labels.social[key]}: ${href}`);
  }
  return out.join('\n');
}

/** En hel HTML-fil med signaturen (til "Hent som .html-fil"). Stadig uden <style>, så den kan åbnes og kopieres. */
export function buildSignatureDocument(signatureHtml: string, title: string, lang: string): string {
  return `<!doctype html>\n<html lang="${escapeHtml(lang)}">\n<head>\n<meta charset="utf-8">\n<title>${escapeHtml(title)}</title>\n</head>\n<body>\n${signatureHtml}\n</body>\n</html>\n`;
}
