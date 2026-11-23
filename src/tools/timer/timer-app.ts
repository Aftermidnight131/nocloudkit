// Klientlogik for timer og stopur. Tiden beregnes af tidsstempler (src/lib/timer.ts) ved hver opdatering, så den er
// præcis, selv om browseren kun kører timere én gang i sekundet i en baggrundsfane.
import { fmt } from '../../i18n/format';
import { resetFields } from '../../lib/browser';
import { createBoardMode, isTyping } from '../../lib/board-mode';
import { playAlarm, setSoundEnabled, soundEnabled, unlockAudio } from '../../lib/sound';
import { STOPPED, elapsed, formatCountdown, formatOvertime, formatStopwatch, parseDuration, pause, remaining, start, type Clock } from '../../lib/timer';

interface Strings {
  start: string;
  pause: string;
  resume: string;
  lapRow: string;
  titleRunning: string;
  titleDone: string;
  timeLabel: string;
  stopwatchLabel: string;
  soundOn: string;
  soundOff: string;
  fullscreen: string;
  exitFullscreen: string;
}

type Mode = 'countdown' | 'stopwatch';

export function initTimerTool(root: HTMLElement): void {
  resetFields(root);
  const t = JSON.parse(root.dataset.strings ?? '{}') as Strings;
  const decimal = root.dataset.lang === 'da' ? ',' : '.';
  const $ = <T extends Element>(sel: string) => root.querySelector<T>(sel)!;
  const stage = $<HTMLElement>('[data-stage]');
  const timeEl = $<HTMLElement>('[data-time]');
  const progress = $<SVGCircleElement>('[data-progress]');
  const startButton = $<HTMLButtonElement>('[data-start]');
  const lapButton = $<HTMLButtonElement>('[data-lap]');
  const doneEl = $<HTMLElement>('[data-done]');
  const lapsEl = $<HTMLOListElement>('[data-laps]');
  const soundButton = $<HTMLButtonElement>('[data-sound]');
  const boardButton = $<HTMLButtonElement>('[data-board]');
  const customInput = $<HTMLInputElement>('#timer-custom');
  const durationError = $<HTMLElement>('[data-duration-error]');
  const pageTitle = document.title;

  let mode: Mode = 'countdown';
  let duration = 5 * 60_000;
  let countdown: Clock = STOPPED;
  let finished = false;
  /** Hvornår nedtællingen nåede nul (til overtiden, der tælles op i rødt, indtil der nulstilles). */
  let finishedAt = 0;
  let stopwatch: Clock = STOPPED;
  const laps: number[] = [];
  let timer = 0;

  const running = (c: Clock) => c.startedAt !== null;
  const current = () => (mode === 'countdown' ? countdown : stopwatch);

  // ---------- Skærmen holdes tændt (Wake Lock), mens et ur kører ----------
  let wakeLock: WakeLockSentinel | null = null;
  const canWake = 'wakeLock' in navigator;
  $<HTMLElement>('[data-wakelock-note]').hidden = !canWake;
  async function syncWakeLock() {
    const want = running(countdown) || running(stopwatch);
    if (want && !wakeLock && canWake && document.visibilityState === 'visible') {
      try {
        wakeLock = await navigator.wakeLock.request('screen');
        wakeLock.addEventListener('release', () => (wakeLock = null));
      } catch {
        // Afvist (fx strømsparetilstand): uret virker stadig.
      }
    } else if (!want && wakeLock) {
      void wakeLock.release();
      wakeLock = null;
    }
  }
  document.addEventListener('visibilitychange', () => void syncWakeLock());

  // ---------- Opdatering ----------
  function tick() {
    const now = Date.now();
    if (running(countdown) && remaining(duration, countdown, now) === 0) finish(now);
    render(now);
    const anyRunning = running(countdown) || running(stopwatch) || finished;
    if (anyRunning && !timer) timer = window.setInterval(tick, 200);
    if (!anyRunning && timer) {
      clearInterval(timer);
      timer = 0;
    }
  }

  function finish(now: number) {
    // Det præcise øjeblik, tiden gik (et interval kan komme lidt for sent).
    finishedAt = now - (elapsed(countdown, now) - duration);
    countdown = pause(countdown, now);
    finished = true;
    playAlarm();
    void syncWakeLock();
  }

  function render(now = Date.now()) {
    const clock = current();
    let fraction: number;
    if (mode === 'countdown') {
      const left = remaining(duration, countdown, now);
      timeEl.textContent = finished ? formatOvertime(now - finishedAt) : formatCountdown(left);
      fraction = duration ? left / duration : 0;
    } else {
      const ms = elapsed(stopwatch, now);
      timeEl.textContent = formatStopwatch(ms, decimal);
      fraction = 1 - (ms % 60_000) / 60_000;
    }
    // Cirklen tømmes, efterhånden som tiden går.
    progress.style.strokeDashoffset = String(1 - fraction);
    const showDone = mode === 'countdown' && finished;
    stage.classList.toggle('finished', showDone);
    doneEl.hidden = !showDone;
    startButton.textContent = running(clock) ? t.pause : elapsed(clock, now) > 0 && !showDone ? t.resume : t.start;
    startButton.disabled = showDone;
    lapButton.hidden = mode !== 'stopwatch';
    lapButton.disabled = !running(stopwatch);
    timeEl.setAttribute('aria-label', mode === 'countdown' ? t.timeLabel : t.stopwatchLabel);
    // Fanens titel viser resttiden, så den kan ses fra en anden fane.
    if (finished) document.title = t.titleDone;
    else if (running(countdown) || elapsed(countdown, now) > 0) document.title = fmt(t.titleRunning, { time: formatCountdown(remaining(duration, countdown, now)) });
    else document.title = pageTitle;
    root.dataset.state = showDone ? 'finished' : running(clock) ? 'running' : elapsed(clock, now) > 0 ? 'paused' : 'idle';
  }

  // ---------- Handlinger ----------
  function toggle() {
    const now = Date.now();
    unlockAudio();
    if (mode === 'countdown') {
      if (finished) return;
      countdown = running(countdown) ? pause(countdown, now) : start(countdown, now);
    } else {
      stopwatch = running(stopwatch) ? pause(stopwatch, now) : start(stopwatch, now);
    }
    void syncWakeLock();
    tick();
  }

  function reset() {
    if (mode === 'countdown') {
      countdown = STOPPED;
      finished = false;
    } else {
      stopwatch = STOPPED;
      laps.length = 0;
      lapsEl.replaceChildren();
      $<HTMLElement>('[data-laps-box]').hidden = true;
    }
    void syncWakeLock();
    tick();
  }

  function setDuration(ms: number) {
    duration = ms;
    countdown = STOPPED;
    finished = false;
    durationError.hidden = true;
    customInput.removeAttribute('aria-invalid');
    void syncWakeLock();
    tick();
  }

  function lap() {
    if (!running(stopwatch)) return;
    const total = elapsed(stopwatch, Date.now());
    const lapMs = total - (laps.at(-1) ?? 0);
    laps.push(total);
    const li = document.createElement('li');
    li.textContent = fmt(t.lapRow, { n: laps.length, lap: formatStopwatch(lapMs, decimal), total: formatStopwatch(total, decimal) });
    lapsEl.append(li);
    $<HTMLElement>('[data-laps-box]').hidden = false;
  }

  startButton.addEventListener('click', toggle);
  $<HTMLButtonElement>('[data-reset]').addEventListener('click', reset);
  lapButton.addEventListener('click', lap);
  for (const b of root.querySelectorAll<HTMLButtonElement>('[data-preset]')) {
    // Et forvalg starter uret med det samme (ét klik foran klassen); egen tid kræver Start (besked 020).
    b.addEventListener('click', () => {
      setDuration(Number(b.dataset.preset));
      customInput.value = formatCountdown(duration);
      toggle();
      startButton.focus();
    });
  }
  $<HTMLFormElement>('[data-custom]').addEventListener('submit', (e) => {
    e.preventDefault();
    const ms = parseDuration(customInput.value);
    if (ms === null) {
      durationError.hidden = false;
      customInput.setAttribute('aria-invalid', 'true');
      return;
    }
    setDuration(ms);
    startButton.focus();
  });
  for (const r of root.querySelectorAll<HTMLInputElement>('input[name="timer-mode"]')) {
    r.addEventListener('change', () => {
      mode = r.value as Mode;
      $<HTMLElement>('[data-countdown-settings]').hidden = mode !== 'countdown';
      tick();
    });
  }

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

  const board = createBoardMode(stage, () => startButton, (on) => (boardButton.textContent = on ? t.exitFullscreen : t.fullscreen));
  boardButton.addEventListener('click', () => board.toggle());
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
    const onButton = e.target instanceof HTMLButtonElement;
    if (e.key === 'f' || e.key === 'F') {
      e.preventDefault();
      board.toggle();
    } else if (e.key === 'r' || e.key === 'R') {
      e.preventDefault();
      reset();
    } else if (e.key === ' ' && !onButton) {
      // Mellemrum på en knap klikker knappen selv; ellers starter/pauser det uret.
      e.preventDefault();
      toggle();
    }
  });

  tick();
  root.dataset.ready = 'true';
}
