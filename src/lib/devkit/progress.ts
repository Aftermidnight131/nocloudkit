// Viser fremskridt for Worker-opgaver, der tager mere end ca. 1 s, med fase, procent, tid og en "Annullér"-knap,
// der stopper Workeren (besked 025).
import { fmt } from '../../i18n/format';
import type { ProgressPhase } from './devkit-worker';
import type { DevWorker } from './worker-client';

/** Så længe skal en opgave køre, før fremskridtet vises (kortere opgaver blinker ikke). Tests kan sætte data-delay. */
const SHOW_AFTER = 1000;

export function attachProgress(root: HTMLElement, worker: DevWorker, onCancel: () => void) {
  const box = root.querySelector<HTMLElement>('[data-progress]')!;
  const bar = box.querySelector<HTMLProgressElement>('[data-progress-bar]')!;
  const text = box.querySelector<HTMLElement>('[data-progress-text]')!;
  const cancelled = root.querySelector<HTMLElement>('[data-cancelled]')!;
  const s = JSON.parse(box.dataset.strings ?? '{}') as Record<string, string> & { phases: Record<ProgressPhase, string> };
  let started = 0;
  let showTimer = 0;
  let tick = 0;
  let phase: ProgressPhase | null = null;
  let fraction = 0;

  const render = () => {
    const secs = Math.round((performance.now() - started) / 1000);
    const pct = Math.round(fraction * 100);
    // "Sorterer" og "Skriver" har ingen pålidelig procent; vis dem som igangværende.
    if (phase === 'sort' || phase === 'read') bar.removeAttribute('value');
    else bar.value = pct;
    const label = phase ? s.phases[phase] : s.phases.parse;
    text.textContent = fmt(s.status, { phase: label, pct: phase === 'sort' || phase === 'read' ? '' : `${pct} % · `, secs }) + (phase === 'sort' ? ` ${s.sortHint}` : '');
  };

  worker.onBusy = (busy) => {
    clearTimeout(showTimer);
    clearInterval(tick);
    if (busy) {
      started = performance.now();
      phase = null;
      fraction = 0;
      cancelled.hidden = true;
      showTimer = window.setTimeout(() => {
        box.hidden = false;
        render();
        tick = window.setInterval(render, 500);
      }, Number(box.dataset.delay ?? SHOW_AFTER));
    } else box.hidden = true;
  };
  worker.onProgress = (p, f) => {
    phase = p;
    fraction = f;
    if (!box.hidden) render();
  };
  box.querySelector('[data-cancel]')!.addEventListener('click', () => {
    worker.reset();
    cancelled.hidden = false;
    onCancel();
  });
}
