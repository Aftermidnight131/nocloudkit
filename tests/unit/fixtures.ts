// Testdata for alle 6 QR-typer med specialtegn, der plejer at gå galt (æøå, emoji, ; : , \ ").
import type { QrInput, QrType } from '../../src/lib/qr/payload';

export const QR_CASES: { [T in QrType]: { input: QrInput[T]; expected: string } } = {
  url: {
    input: { url: 'https://nocloudkit.example/da/?q=æøå&x=1' },
    expected: 'https://nocloudkit.example/da/?q=æøå&x=1',
  },
  text: {
    input: { text: 'Hej verden – æøå ÆØÅ 😀\nNy linje; komma, kolon:' },
    expected: 'Hej verden – æøå ÆØÅ 😀\nNy linje; komma, kolon:',
  },
  wifi: {
    input: { ssid: 'Kaffe;Bar:"Gæst"', password: 'p\\a,ss;w:rd', encryption: 'WPA', hidden: true },
    expected: 'WIFI:T:WPA;S:Kaffe\\;Bar\\:\\"Gæst\\";P:p\\\\a\\,ss\\;w\\:rd;H:true;;',
  },
  email: {
    input: { to: 'jakob@nocloudkit.example', subject: 'Tilbud på QR', body: 'Hej!\nVenlig hilsen Ø' },
    expected: 'mailto:jakob@nocloudkit.example?subject=Tilbud%20p%C3%A5%20QR&body=Hej!%0AVenlig%20hilsen%20%C3%98',
  },
  phone: {
    input: { phone: '+45 12 34 56 78' },
    expected: 'tel:+4512345678',
  },
  sms: {
    input: { phone: '+45 12-34-56-78', message: 'Bestil 2 × kaffe, tak' },
    expected: 'SMSTO:+4512345678:Bestil 2 × kaffe, tak',
  },
};
