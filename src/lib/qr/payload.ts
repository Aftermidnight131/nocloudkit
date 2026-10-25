// Bygger den tekst, der lægges i QR-koden, for hver type. Ren logik uden DOM.

export const QR_TYPES = ['url', 'text', 'wifi', 'email', 'phone', 'sms'] as const;
export type QrType = (typeof QR_TYPES)[number];

export type WifiEncryption = 'WPA' | 'WEP' | 'nopass';

export interface QrInput {
  url: { url: string };
  text: { text: string };
  wifi: { ssid: string; password: string; encryption: WifiEncryption; hidden: boolean };
  email: { to: string; subject: string; body: string };
  phone: { phone: string };
  sms: { phone: string; message: string };
}

/** Escaping efter Wi-Fi-QR-formatet (ZXing): \ ; , : og " får en backslash foran. */
export function escapeWifi(value: string): string {
  return value.replace(/([\\;,:"])/g, '\\$1');
}

/** Beholder et indledende + og cifre; fjerner mellemrum, bindestreger, punktummer og parenteser. */
export function cleanPhone(value: string): string {
  const trimmed = value.trim();
  const plus = trimmed.startsWith('+') ? '+' : '';
  return plus + trimmed.replace(/[^\d]/g, '');
}

export function buildUrl({ url }: QrInput['url']): string | null {
  const v = url.trim();
  if (!v) return null;
  // Uden skema åbner mange kamera-apps ikke koden som link.
  if (!/^[a-z][a-z\d+.-]*:/i.test(v)) return `https://${v}`;
  return v;
}

export function buildText({ text }: QrInput['text']): string | null {
  return text.length ? text : null;
}

export function buildWifi({ ssid, password, encryption, hidden }: QrInput['wifi']): string | null {
  if (!ssid) return null;
  let out = `WIFI:T:${encryption};S:${escapeWifi(ssid)};`;
  if (encryption !== 'nopass') out += `P:${escapeWifi(password)};`;
  if (hidden) out += 'H:true;';
  return `${out};`;
}

export function buildEmail({ to, subject, body }: QrInput['email']): string | null {
  const addr = to.trim();
  if (!addr) return null;
  const params: string[] = [];
  if (subject) params.push(`subject=${encodeURIComponent(subject)}`);
  if (body) params.push(`body=${encodeURIComponent(body)}`);
  return `mailto:${encodeURI(addr)}${params.length ? `?${params.join('&')}` : ''}`;
}

export function buildPhone({ phone }: QrInput['phone']): string | null {
  const n = cleanPhone(phone);
  return n.replace('+', '') ? `tel:${n}` : null;
}

export function buildSms({ phone, message }: QrInput['sms']): string | null {
  const n = cleanPhone(phone);
  if (!n.replace('+', '')) return null;
  return `SMSTO:${n}:${message}`;
}

export function buildPayload<T extends QrType>(type: T, input: QrInput[T]): string | null {
  switch (type) {
    case 'url':
      return buildUrl(input as QrInput['url']);
    case 'text':
      return buildText(input as QrInput['text']);
    case 'wifi':
      return buildWifi(input as QrInput['wifi']);
    case 'email':
      return buildEmail(input as QrInput['email']);
    case 'phone':
      return buildPhone(input as QrInput['phone']);
    case 'sms':
      return buildSms(input as QrInput['sms']);
  }
}

/**
 * qr-code-styling (qrcode-generator) lægger kun den laveste byte af hvert tegn i koden.
 * Ved at omsætte teksten til UTF-8-bytes først, ét tegn pr. byte, bliver æ, ø, å og emoji kodet korrekt.
 */
export function toUtf8ByteString(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let out = '';
  for (const b of bytes) out += String.fromCharCode(b);
  return out;
}
