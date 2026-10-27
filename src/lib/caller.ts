// Opråberen i bankoplader og ord-bingo: rækkefølgen trækkes på forhånd (random.ts), "Træk næste" viser det næste uden
// gentagelser, og runden gemmes (bingo-store.ts), så en genindlæsning midt i spillet ikke mister de trukne.
// Mellemrum trækker, F åbner tavletilstand.
import { fmt } from '../i18n/format';
import { createBoardMode, isTyping } from './board-mode';
import { loadRound, saveRound, type Round } from './bingo-store';
import { playResult, unlockAudio } from './sound';

export interface CallerStrings {
  drawn: string;
  allDrawn: string;
  newRound: string;
  newRoundConfirm: string;
  fullscreen: string;
  exitFullscreen: string;
}

export interface CallerOptions<T> {
  root: HTMLElement;
  strings: CallerStrings;
  storageKey: string;
  /** Ny rækkefølge for en ny runde. */
  newOrder(): T[];
  /** Viser det seneste kald (eller null) og alle kaldte. */
  render(current: T | null, called: readonly T[], order: readonly T[]): void;
  /** Er en gemt runde stadig gyldig (fx samme spil)? */
  isValid?(round: Round<T>): boolean;
}

export interface Caller<T> {
  called(): readonly T[];
  /** Starter en ny runde med det samme (fx når spillet skiftes). */
  reset(): void;
}

export function initCaller<T>(o: CallerOptions<T>): Caller<T> {
  const $ = <E extends Element>(sel: string) => o.root.querySelector<E>(sel)!;
  const drawButton = $<HTMLButtonElement>('[data-draw]');
  const newButton = $<HTMLButtonElement>('[data-new-round]');
  const progress = $<HTMLElement>('[data-progress]');
  const boardButton = $<HTMLButtonElement>('[data-board]');

  const saved = loadRound<T>(o.storageKey);
  let round: Round<T> = saved && (o.isValid?.(saved) ?? true) ? saved : { order: o.newOrder(), called: 0 };

  function render() {
    const called = round.order.slice(0, round.called);
    o.render(called.at(-1) ?? null, called, round.order);
    const done = round.called >= round.order.length;
    drawButton.disabled = done;
    progress.textContent = done ? o.strings.allDrawn : fmt(o.strings.drawn, { n: round.called, total: round.order.length });
    o.root.dataset.called = String(round.called);
  }

  function draw() {
    if (round.called >= round.order.length) return;
    unlockAudio();
    round = { ...round, called: round.called + 1 };
    saveRound(o.storageKey, round);
    playResult();
    render();
  }

  function reset() {
    round = { order: o.newOrder(), called: 0 };
    saveRound(o.storageKey, round);
    render();
  }

  // "Ny runde" kræver to klik, så et spil ikke nulstilles ved et uheld.
  let armTimer = 0;
  newButton.addEventListener('click', () => {
    if (newButton.dataset.armed !== 'true') {
      newButton.dataset.armed = 'true';
      newButton.textContent = o.strings.newRoundConfirm;
      armTimer = window.setTimeout(() => {
        delete newButton.dataset.armed;
        newButton.textContent = o.strings.newRound;
      }, 6000);
      return;
    }
    clearTimeout(armTimer);
    delete newButton.dataset.armed;
    newButton.textContent = o.strings.newRound;
    reset();
    drawButton.focus();
  });
  drawButton.addEventListener('click', draw);

  const board = createBoardMode($<HTMLElement>('[data-stage]'), () => drawButton, (on) => (boardButton.textContent = on ? o.strings.exitFullscreen : o.strings.fullscreen));
  boardButton.addEventListener('click', () => board.toggle());
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
    if (e.key === 'f' || e.key === 'F') {
      e.preventDefault();
      board.toggle();
    } else if (e.key === ' ' && !(e.target instanceof HTMLButtonElement) && !(e.target instanceof HTMLInputElement)) {
      // Mellemrum trækker, uanset hvor fokus er (knapper og afkrydsningsfelter klarer det selv).
      e.preventDefault();
      draw();
    }
  });

  render();
  return { called: () => round.order.slice(0, round.called), reset };
}
