// Klientlogik for navnehjulet. Vinderen trækkes med random.ts, FØR hjulet drejer; animationen lander præcist på den
// (src/lib/wheel.ts). Med "Fjern vinderen" tages hver vinder af hjulet, så ingen kommer igen før "Nulstil".
import { fmt } from '../../i18n/format';
import { resetFields } from '../../lib/browser';
import { createBoardMode, isTyping } from '../../lib/board-mode';
import { initClassPicker } from '../../lib/class-picker';
import { MAX_NAMES, duplicateNames, parseNames } from '../../lib/classes';
import { randomInt, randomIntBetween } from '../../lib/random';
import { playResult, playTick, setSoundEnabled, soundEnabled, unlockAudio } from '../../lib/sound';
import { boundariesPassed, easeOut, fitText, indexAtRotation, segmentAngle, targetRotation } from '../../lib/wheel';

interface Strings {
  namesCount: string;
  duplicates: string;
  empty: string;
  spin: string;
  spinning: string;
  winner: string;
  remaining: string;
  allDrawn: string;
  wheelLabel: string;
  maxNames: number;
  historySize: number;
  soundOn: string;
  soundOff: string;
  fullscreen: string;
  exitFullscreen: string;
}

/** Feltfarver med tekstfarve; alle par har kontrast over 4,5:1. */
const PALETTE: [string, string][] = [
  ['#0b6b4e', '#ffffff'],
  ['#f4c542', '#17201d'],
  ['#1a56db', '#ffffff'],
  ['#f28c38', '#17201d'],
  ['#6d28d9', '#ffffff'],
  ['#7dd3c0', '#17201d'],
  ['#b42318', '#ffffff'],
  ['#e5e7eb', '#17201d'],
];

interface Entry {
  name: string;
  /** Plads i navnelisten; bruges, når vindere fjernes (dubletter tælles hver for sig). */
  index: number;
}

export function initWheelTool(root: HTMLElement): void {
  resetFields(root);
  const t = JSON.parse(root.dataset.strings ?? '{}') as Strings;
  const $ = <T extends Element>(sel: string) => root.querySelector<T>(sel)!;
  const textarea = $<HTMLTextAreaElement>('[data-names]');
  const canvas = $<HTMLCanvasElement>('[data-wheel-canvas]');
  const spinButton = $<HTMLButtonElement>('[data-spin]');
  const winnerEl = $<HTMLElement>('[data-winner]');
  const remainingEl = $<HTMLElement>('[data-remaining]');
  const resetButton = $<HTMLButtonElement>('[data-reset]');
  const removeWinner = $<HTMLInputElement>('[data-remove-winner]');
  const historyEl = $<HTMLOListElement>('[data-history]');
  const soundButton = $<HTMLButtonElement>('[data-sound]');
  const boardButton = $<HTMLButtonElement>('[data-board]');
  const clearButton = $<HTMLButtonElement>('[data-clear-all]');
  const exampleNote = $<HTMLElement>('[data-example-note]');
  const ctx = canvas.getContext('2d')!;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  let names: string[] = [];
  /** Pladser i navnelisten, der er trukket og fjernet. */
  const removed = new Set<number>();
  /** Navnene på hjulet lige nu (opdateres, når et spin starter, så en fjernet vinder bliver stående til næste spin). */
  let drawn: Entry[] = [];
  let rotation = 0;
  let spinning = false;
  const history: string[] = [];

  // ---------- Navne ----------
  const example = textarea.value;
  let exampleActive = true;
  clearButton.hidden = false;

  function readNames() {
    const all = parseNames(textarea.value);
    $<HTMLElement>('[data-too-many]').hidden = all.length <= t.maxNames;
    names = all.slice(0, t.maxNames);
    $<HTMLElement>('[data-names-count]').textContent = fmt(t.namesCount, { n: names.length });
    const dupes = duplicateNames(names);
    const dupesEl = $<HTMLElement>('[data-duplicates]');
    dupesEl.hidden = dupes.length === 0;
    dupesEl.textContent = fmt(t.duplicates, { names: dupes.join(', ') });
    removed.clear();
    drawn = active();
    draw();
    updateState();
  }

  function active(): Entry[] {
    return names.map((name, index) => ({ name, index })).filter((e) => !removed.has(e.index));
  }

  function setNames(list: string[]) {
    exampleActive = false;
    textarea.value = list.join('\n');
    readNames();
  }

  textarea.addEventListener('input', () => {
    if (exampleActive) {
      exampleActive = false;
      // Kun hvis eksemplet stadig står der uændret; ellers har brugeren selv skrevet videre i det.
      if (textarea.value.startsWith(example) && textarea.value !== example) {
        textarea.value = textarea.value.slice(example.length).replace(/^\n/, '');
        exampleNote.hidden = false;
      }
    }
    readNames();
  });

  clearButton.addEventListener('click', () => {
    exampleActive = false;
    exampleNote.hidden = true;
    textarea.value = '';
    readNames();
    textarea.focus();
  });

  // ---------- Tegning ----------
  function resize() {
    const size = Math.round(canvas.clientWidth * (window.devicePixelRatio || 1));
    if (size > 0 && canvas.width !== size) {
      canvas.width = size;
      canvas.height = size;
      draw();
    }
  }

  function draw() {
    const size = canvas.width;
    const r = size / 2 - 4;
    const n = drawn.length;
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.translate(size / 2, size / 2);
    if (n === 0) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = '#e5e7eb';
      ctx.fill();
      ctx.restore();
      return;
    }
    const s = segmentAngle(n);
    // Felt i starter ved viseren (øverst) og går med uret; hjulet er drejet `rotation` med uret.
    ctx.rotate(rotation - Math.PI / 2);
    const fontSize = Math.max(10, Math.min(size * 0.05, r * s * 0.55));
    ctx.font = `600 ${fontSize}px system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'right';
    const showText = r * s >= 9;
    for (let i = 0; i < n; i++) {
      let color = i % PALETTE.length;
      // Første og sidste felt må ikke have samme farve.
      if (i === n - 1 && n > 1 && color === 0) color = 2;
      const [bg, fg] = PALETTE[color];
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r, i * s, (i + 1) * s);
      ctx.closePath();
      ctx.fillStyle = bg;
      ctx.fill();
      if (n <= 120) {
        ctx.strokeStyle = 'rgb(255 255 255 / 0.7)';
        ctx.lineWidth = Math.max(1, size / 400);
        ctx.stroke();
      }
      if (showText) {
        ctx.save();
        ctx.rotate((i + 0.5) * s);
        ctx.fillStyle = fg;
        ctx.fillText(fitText(drawn[i].name, r * 0.8, (x) => ctx.measureText(x).width), r * 0.94, 0);
        ctx.restore();
      }
    }
    ctx.restore();
    // Navet i midten.
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, Math.max(8, size * 0.04), 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.lineWidth = Math.max(2, size / 200);
    ctx.strokeStyle = '#17201d';
    ctx.stroke();
    canvas.dataset.rotation = String(rotation);
    canvas.dataset.segments = String(n);
  }

  // ---------- Spin ----------
  function updateState() {
    const left = active().length;
    spinButton.disabled = spinning || left === 0;
    spinButton.textContent = spinning ? t.spinning : t.spin;
    resetButton.hidden = removed.size === 0;
    remainingEl.hidden = removed.size === 0 && names.length > 0;
    if (names.length === 0) remainingEl.textContent = t.empty;
    else if (left === 0) remainingEl.textContent = t.allDrawn;
    else remainingEl.textContent = fmt(t.remaining, { n: left, total: names.length });
    canvas.setAttribute('aria-label', fmt(t.wheelLabel, { n: drawn.length }));
    root.dataset.spinning = String(spinning);
  }

  function spin() {
    if (spinning) return;
    const entries = active();
    if (!entries.length) return;
    unlockAudio();
    drawn = entries;
    // Vinderen bestemmes her, før animationen.
    const winner = randomInt(entries.length);
    const final = targetRotation(rotation, winner, entries.length, randomIntBetween(4, 7), randomInt(1000) / 1000);
    spinning = true;
    winnerEl.textContent = '';
    updateState();

    const finish = () => {
      rotation = final;
      draw();
      spinning = false;
      // Hjulet står nu på vinderen; den samme beregning, som tegningen bruger, bekræfter det.
      const landed = drawn[indexAtRotation(rotation, drawn.length)];
      root.dataset.winnerIndex = String(winner);
      winnerEl.textContent = fmt(t.winner, { name: landed.name });
      history.unshift(landed.name);
      history.length = Math.min(history.length, t.historySize);
      historyEl.replaceChildren(...history.map((h) => Object.assign(document.createElement('li'), { textContent: h })));
      $<HTMLElement>('[data-history-empty]').hidden = history.length > 0;
      if (removeWinner.checked) removed.add(landed.index);
      playResult();
      updateState();
      spinButton.focus();
    };

    if (reducedMotion.matches) {
      finish();
      return;
    }
    const start = rotation;
    const duration = randomIntBetween(3000, 6000);
    const t0 = performance.now();
    let lastTick = boundariesPassed(start, entries.length);
    const frame = (now: number) => {
      const p = Math.min(1, (now - t0) / duration);
      rotation = start + (final - start) * easeOut(p);
      draw();
      const ticks = boundariesPassed(rotation, entries.length);
      if (ticks !== lastTick) {
        lastTick = ticks;
        playTick();
      }
      if (p < 1) requestAnimationFrame(frame);
      else finish();
    };
    requestAnimationFrame(frame);
  }

  spinButton.addEventListener('click', spin);
  resetButton.addEventListener('click', () => {
    removed.clear();
    drawn = active();
    draw();
    updateState();
    spinButton.focus();
  });
  removeWinner.addEventListener('change', updateState);

  // ---------- Lyd og tavletilstand ----------
  function renderSound() {
    const on = soundEnabled();
    soundButton.setAttribute('aria-pressed', String(on));
    soundButton.textContent = on ? t.soundOn : t.soundOff;
  }
  soundButton.addEventListener('click', () => {
    setSoundEnabled(!soundEnabled());
    renderSound();
  });
  renderSound();

  const board = createBoardMode(
    $<HTMLElement>('[data-stage]'),
    () => spinButton,
    (on) => {
      boardButton.textContent = on ? t.exitFullscreen : t.fullscreen;
      requestAnimationFrame(resize);
    },
  );
  boardButton.addEventListener('click', () => board.toggle());
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
    if (e.key === 'f' || e.key === 'F') {
      e.preventDefault();
      board.toggle();
    } else if (board.active && (e.key === ' ' || e.key === 'Enter') && !(e.target instanceof HTMLButtonElement)) {
      // I tavletilstand starter mellemrum/Enter hjulet, uanset hvor fokus er (knapper klarer det selv).
      e.preventDefault();
      spin();
    }
  });

  // ---------- Start ----------
  initClassPicker($<HTMLElement>('[data-class-picker]'), { getNames: () => names, setNames });
  readNames();
  new ResizeObserver(resize).observe(canvas);
  resize();
  root.dataset.ready = 'true';
}
