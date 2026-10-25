// Fælles QR-beregninger uden DOM: tilstand, modulantal og stillezone.
import qrcode from 'qrcode-generator';

export type QrMode = 'Numeric' | 'Alphanumeric' | 'Byte';
export type EcLevel = 'L' | 'M' | 'Q' | 'H';

/** Samme valg af tilstand som qr-code-styling, så vores beregninger matcher det tegnede billede. */
export function detectMode(data: string): QrMode {
  if (/^[0-9]*$/.test(data)) return 'Numeric';
  if (/^[0-9A-Z $%*+\-./:]*$/.test(data)) return 'Alphanumeric';
  return 'Byte';
}

export class QrTooLongError extends Error {
  constructor() {
    super('code length overflow');
  }
}

/** Laver QR-matricen for en byte-streng (se toUtf8ByteString). Kaster QrTooLongError ved for meget indhold. */
export function makeQr(byteString: string, ec: EcLevel) {
  const qr = qrcode(0, ec);
  qr.addData(byteString, detectMode(byteString));
  try {
    qr.make();
  } catch (err) {
    if (String(err).includes('overflow')) throw new QrTooLongError();
    throw err;
  }
  return qr;
}

/**
 * Anbefalet mindste trykstørrelse i mm (kvadrat) til scanning på ca. 20–30 cm: 0,4 mm pr. modul inkl. 4 modulers stillezone på hver side.
 */
export function minPrintSizeMm(moduleCount: number): number {
  return Math.ceil((moduleCount + 8) * 0.4);
}

/** Margen i px, så stillezonen bliver mindst 4 moduler bred ved den givne billedstørrelse. */
export function quietZonePx(size: number, moduleCount: number): number {
  return Math.ceil((4 * size) / (moduleCount + 8));
}
