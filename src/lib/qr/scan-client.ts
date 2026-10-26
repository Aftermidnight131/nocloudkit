// Siden-delen af scan-tjekket: sender billedet til scan-worker.ts og venter på svaret.
// Kan workeren ikke startes eller dør den (fx en browser uden modul-workers), køres tjekket i hovedtråden som før.
import type { Pixels, ScanLevel } from './verify';
import type { ScanRequest, ScanResponse } from './scan-worker';

type Request = ScanRequest extends infer R ? (R extends ScanRequest ? Omit<R, 'id'> : never) : never;

let worker: Worker | null | undefined;
let nextId = 1;
const pending = new Map<number, { resolve: (r: ScanResponse) => void; reject: (e: Error) => void }>();

/** Slår workeren fra resten af besøget; ventende tjek afvises og køres i hovedtråden i stedet. */
function disableWorker(reason: string) {
  worker?.terminate();
  worker = null;
  for (const p of pending.values()) p.reject(new Error(reason));
  pending.clear();
}

function getWorker(): Worker | null {
  if (worker !== undefined) return worker;
  try {
    worker = new Worker(new URL('./scan-worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<ScanResponse>) => {
      const p = pending.get(e.data.id);
      pending.delete(e.data.id);
      if (e.data.type === 'error') p?.reject(new Error(e.data.message));
      else p?.resolve(e.data);
    };
    worker.onerror = (e) => {
      // Fejlen er håndteret (tjekket kører i hovedtråden i stedet) og skal ikke vises som en fejl på siden.
      e.preventDefault();
      disableWorker('Workeren fejlede');
    };
  } catch {
    worker = null;
  }
  return worker;
}

function ask(w: Worker, req: Request): Promise<ScanResponse> {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    w.postMessage({ ...req, id });
  });
}

/**
 * To-trins scan-tjek (inkl. loftet for inverterede koder). Bruger workeren, hvis den kan startes. postMessage kopierer
 * pixels, så hovedtråden stadig har billedet og kan tjekke selv, hvis workeren fejler undervejs.
 */
export async function scanCheckAsync(image: Pixels, expected: string, modulePx: number, inverted: boolean): Promise<ScanLevel> {
  const w = getWorker();
  if (w) {
    try {
      const r = await ask(w, { type: 'check', image, expected, modulePx, inverted });
      if (r.type === 'checked') return r.level;
    } catch {
      // Falder igennem til hovedtråden.
    }
  }
  const { scanCheck, capForInverted } = await import('./verify');
  return capForInverted(scanCheck(image, expected, modulePx).level, inverted);
}

/** Afkoder et billede (fx den færdige fil ved eksport). Billedet kan bruges videre bagefter. */
export async function decodeQrAsync(image: Pixels): Promise<string | null> {
  const w = getWorker();
  if (w) {
    try {
      const r = await ask(w, { type: 'decode', image });
      if (r.type === 'decoded') return r.text;
    } catch {
      // Falder igennem til hovedtråden.
    }
  }
  const { decodeQr } = await import('./verify');
  return decodeQr(image.data, image.width, image.height);
}

