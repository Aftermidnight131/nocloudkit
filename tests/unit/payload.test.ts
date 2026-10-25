import { describe, expect, it } from 'vitest';
import {
  QR_TYPES,
  buildPayload,
  buildEmail,
  buildPhone,
  buildSms,
  buildUrl,
  buildWifi,
  cleanPhone,
  escapeWifi,
  toUtf8ByteString,
} from '../../src/lib/qr/payload';
import { QR_CASES } from './fixtures';

describe('payload', () => {
  it.each(QR_TYPES)('bygger %s korrekt', (type) => {
    const c = QR_CASES[type];
    expect(buildPayload(type, c.input as never)).toBe(c.expected);
  });

  it('escaper Wi-Fi-specialtegn', () => {
    expect(escapeWifi('a\\b;c,d:e"f')).toBe('a\\\\b\\;c\\,d\\:e\\"f');
  });

  it('udelader adgangskode på åbent Wi-Fi', () => {
    expect(buildWifi({ ssid: 'Gæster', password: 'ignoreres', encryption: 'nopass', hidden: false })).toBe(
      'WIFI:T:nopass;S:Gæster;;',
    );
  });

  it('kræver SSID', () => {
    expect(buildWifi({ ssid: '', password: 'x', encryption: 'WPA', hidden: false })).toBeNull();
  });

  it('tilføjer https:// til adresser uden skema', () => {
    expect(buildUrl({ url: '  nocloudkit.example/da/ ' })).toBe('https://nocloudkit.example/da/');
    expect(buildUrl({ url: 'http://x.dk' })).toBe('http://x.dk');
    expect(buildUrl({ url: '   ' })).toBeNull();
  });

  it('bygger e-mail uden emne og tekst', () => {
    expect(buildEmail({ to: 'a@b.dk', subject: '', body: '' })).toBe('mailto:a@b.dk');
    expect(buildEmail({ to: ' ', subject: 'x', body: '' })).toBeNull();
  });

  it('renser telefonnumre', () => {
    expect(cleanPhone(' +45 (12) 34-56.78 ')).toBe('+4512345678');
    expect(buildPhone({ phone: '+' })).toBeNull();
    expect(buildSms({ phone: '', message: 'hej' })).toBeNull();
  });

  it('omsætter æøå og emoji til UTF-8-bytes', () => {
    const s = toUtf8ByteString('æ😀');
    expect([...s].map((c) => c.charCodeAt(0))).toEqual([0xc3, 0xa6, 0xf0, 0x9f, 0x98, 0x80]);
    expect(toUtf8ByteString('ABC')).toBe('ABC');
  });
});
