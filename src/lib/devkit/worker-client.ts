// Klient til DevKit-Workeren. Den nyeste opgave vinder: kommer en ny, mens en gammel kører, stoppes Workeren og
// startes forfra, så en stor fil ikke blokerer den næste indtastning.
import type { ProgressPhase, WorkerProgress, WorkerRequest, WorkerResponse } from './devkit-worker';

type DistributiveOmit<T, K extends keyof never> = T extends unknown ? Omit<T, K> : never;
export type Request = DistributiveOmit<WorkerRequest, 'id'>;

export class Superseded extends Error {
  constructor() {
    super('superseded');
  }
}

export class DevWorker {
  private worker: Worker | null = null;
  private nextId = 1;
  private pending: { id: number; resolve: (r: WorkerResponse) => void; reject: (e: Error) => void } | null = null;
  /** Kaldes, når en opgave starter og slutter (til "Arbejder …"). */
  onBusy?: (busy: boolean) => void;
  /** Fremskridt fra Workeren (fase og andel 0–1). */
  onProgress?: (phase: ProgressPhase, fraction: number) => void;

  private start(): Worker {
    const w = new Worker(new URL('./devkit-worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (e: MessageEvent<WorkerResponse | WorkerProgress>) => {
      const p = this.pending;
      if (!p || e.data.id !== p.id) return;
      if (e.data.type === 'progress') {
        this.onProgress?.(e.data.phase, e.data.fraction);
        return;
      }
      this.pending = null;
      this.onBusy?.(false);
      if (e.data.type === 'error') p.reject(new Error(e.data.message));
      else p.resolve(e.data);
    };
    w.onerror = (e) => {
      const p = this.pending;
      this.pending = null;
      this.onBusy?.(false);
      p?.reject(new Error(e.message || 'worker'));
    };
    return w;
  }

  run<T extends WorkerResponse['type']>(req: Request, transfer: Transferable[] = []): Promise<Extract<WorkerResponse, { type: T }>> {
    if (this.pending) {
      // En ældre opgave kører stadig: stop den.
      this.pending.reject(new Superseded());
      this.pending = null;
      this.worker?.terminate();
      this.worker = null;
    }
    this.worker ??= this.start();
    const id = this.nextId++;
    this.onBusy?.(true);
    return new Promise((resolve, reject) => {
      this.pending = { id, resolve: resolve as (r: WorkerResponse) => void, reject };
      this.worker!.postMessage({ ...req, id }, transfer);
    });
  }

  /** Stopper Workeren og glemmer alt, den havde (bruges af "Ryd alt"). */
  reset() {
    this.pending?.reject(new Superseded());
    this.pending = null;
    this.worker?.terminate();
    this.worker = null;
    this.onBusy?.(false);
  }
}
