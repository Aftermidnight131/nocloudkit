// Klientlogik for terning og mønt. Resultatet trækkes FØR den korte rulleanimation (src/lib/dice.ts); animationen
// viser kun tilfældige mellemtal og springes over ved reduced motion.
import { fmt } from '../../i18n/format';
import { resetFields } from '../../lib/browser';
import { createBoardMode, isTyping } from '../../lib/board-mode';
import { flipCoin, rollDice, sum, type DieSides } from '../../lib/dice';
import { randomIntBetween } from '../../lib/random';

interface Strings {
  roll: string;
  flip: string;
  sum: string;
  die: string;
  heads: string;
  tails: string;
  historyDice: string;
  historyCoin: string;
  historySize: number;
  fullscreen: string;
  exitFullscreen: string;
}

const ROLL_MS = 600;

export function initDiceTool(root: HTMLElement): void {
  resetFields(root);
  const t = JSON.parse(root.dataset.strings ?? '{}') as Strings;
  const $ = <T extends Element>(sel: string) => root.querySelector<T>(sel)!;
  const form = $<HTMLFormElement>('[data-form]');
  const diceEl = $<HTMLUListElement>('[data-dice]');
  const coinEl = $<HTMLElement>('[data-coin]');
  const sumEl = $<HTMLElement>('[data-sum]');
  const rollButton = $<HTMLButtonElement>('[data-roll]');
  const historyEl = $<HTMLOListElement>('[data-history]');
  const boardButton = $<HTMLButtonElement>('[data-board]');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const history: string[] = [];
  let rolling = false;

  const mode = () => (form.querySelector<HTMLInputElement>('input[name="dice-mode"]:checked')?.value === 'coin' ? 'coin' : 'dice');
  const count = () => Number((form.elements.namedItem('count') as HTMLSelectElement).value);
  const sides = () => Number((form.elements.namedItem('sides') as HTMLSelectElement).value) as DieSides;

  function showDice(values: (number | string)[], interim = false) {
    diceEl.classList.toggle('rolling', interim);
    diceEl.replaceChildren(...values.map((v) => Object.assign(document.createElement('li'), { textContent: String(v) })));
  }

  function syncMode() {
    const coin = mode() === 'coin';
    $<HTMLElement>('[data-dice-settings]').hidden = coin;
    diceEl.hidden = coin;
    coinEl.hidden = !coin;
    rollButton.textContent = coin ? t.flip : t.roll;
    sumEl.textContent = '';
    if (!coin) showDice(Array(count()).fill('–'));
    else coinEl.textContent = '';
  }

  function addHistory(entry: string) {
    history.unshift(entry);
    history.length = Math.min(history.length, t.historySize);
    historyEl.replaceChildren(...history.map((h) => Object.assign(document.createElement('li'), { textContent: h })));
    $<HTMLElement>('[data-history-empty]').hidden = history.length > 0;
  }

  function roll() {
    if (rolling) return;
    const coin = mode() === 'coin';
    // Resultatet bestemmes her, før animationen.
    const values = coin ? [] : rollDice(count(), sides());
    const side = coin ? flipCoin() : null;
    const finish = () => {
      rolling = false;
      rollButton.disabled = false;
      if (side) {
        coinEl.classList.remove('rolling');
        coinEl.textContent = side === 'heads' ? t.heads : t.tails;
        sumEl.textContent = coinEl.textContent;
        addHistory(fmt(t.historyCoin, { side: coinEl.textContent }));
        root.dataset.result = side;
      } else {
        showDice(values);
        const total = sum(values);
        // Skærmlæsere får hver terning og summen; de synlige terninger er skjult for dem.
        sumEl.textContent = fmt(t.sum, { sum: total });
        sumEl.setAttribute('aria-label', `${values.map((v, i) => fmt(t.die, { i: i + 1, value: v })).join(', ')}. ${sumEl.textContent}`);
        addHistory(fmt(t.historyDice, { count: values.length, sides: sides(), values: values.join(' + '), sum: total }));
        root.dataset.result = values.join(',');
      }
      root.dataset.rolling = 'false';
    };
    if (reducedMotion.matches) return finish();
    rolling = true;
    rollButton.disabled = true;
    root.dataset.rolling = 'true';
    sumEl.textContent = '';
    if (side) {
      coinEl.classList.add('rolling');
      coinEl.textContent = '';
    }
    const start = performance.now();
    const step = () => {
      if (performance.now() - start >= ROLL_MS) return finish();
      if (!side) showDice(values.map(() => randomIntBetween(1, sides())), true);
      setTimeout(step, 70);
    };
    step();
  }

  rollButton.addEventListener('click', roll);
  form.addEventListener('change', syncMode);
  form.addEventListener('submit', (e) => e.preventDefault());

  const board = createBoardMode($<HTMLElement>('[data-stage]'), () => rollButton, (on) => (boardButton.textContent = on ? t.exitFullscreen : t.fullscreen));
  boardButton.addEventListener('click', () => board.toggle());
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
    if (e.key === 'f' || e.key === 'F') {
      e.preventDefault();
      board.toggle();
    } else if ((e.key === ' ' || e.key === 'Enter') && !(e.target instanceof HTMLButtonElement) && !(e.target instanceof HTMLInputElement)) {
      // Mellemrum/Enter slår, uanset hvor fokus er (knapper og radioknapper klarer det selv).
      e.preventDefault();
      roll();
    }
  });

  syncMode();
  root.dataset.ready = 'true';
}
