// Web Worker til QR-scan-tjekket: jsQR og stresstesten kører her, så siden ikke hakker, mens koden tjekkes.
import { capForInverted, decodeQr, scanCheck, type Pixels, type ScanLevel } from './verify';

export type ScanRequest =
  | { id: number; type: 'check'; image: Pixels; expected: string; modulePx: number; inverted: boolean }
  | { id: number; type: 'decode'; image: Pixels };

export type ScanResponse =
  | { id: number; type: 'checked'; level: ScanLevel }
  | { id: number; type: 'decoded'; text: string | null }
  | { id: number; type: 'error'; message: string };

const reply = (msg: ScanResponse) => (self as unknown as Worker).postMessage(msg);

self.onmessage = (e: MessageEvent<ScanRequest>) => {
  const m = e.data;
  try {
    if (m.type === 'check') {
      reply({ id: m.id, type: 'checked', level: capForInverted(scanCheck(m.image, m.expected, m.modulePx).level, m.inverted) });
    } else {
      reply({ id: m.id, type: 'decoded', text: decodeQr(m.image.data, m.image.width, m.image.height) });
    }
  } catch (err) {
    reply({ id: m.id, type: 'error', message: String(err) });
  }
};
