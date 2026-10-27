// Lyd i ClassKit, lavet med Web Audio (ingen lydfiler, ingen tredjepart). Lyden er slået til som standard, men
// AudioContext oprettes først ved lærerens klik (browsere kræver det). Valget huskes i localStorage.

export const SOUND_KEY = 'nocloudkit:sound';

export function soundEnabled(): boolean {
  try {
    return localStorage.getItem(SOUND_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function setSoundEnabled(on: boolean): void {
  try {
    if (on) localStorage.removeItem(SOUND_KEY);
    else localStorage.setItem(SOUND_KEY, 'off');
  } catch {
    // Blokeret lager: valget gælder kun denne visning.
  }
}

let ctx: AudioContext | null = null;

/** Kaldes fra et klik, så lyden må spille. Returnerer null, hvis Web Audio ikke findes. */
export function unlockAudio(): AudioContext | null {
  if (typeof AudioContext === 'undefined') return null;
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(freq: number, start: number, duration: number, volume: number, type: OscillatorType = 'sine') {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

/** Kort tik (hjulet passerer et felt). */
export function playTick(): void {
  if (!ctx || !soundEnabled()) return;
  tone(1800, ctx.currentTime, 0.03, 0.15, 'square');
}

/** Kort signal ved resultat: to stigende toner. */
export function playResult(): void {
  if (!ctx || !soundEnabled()) return;
  const t = ctx.currentTime;
  tone(660, t, 0.18, 0.25);
  tone(990, t + 0.15, 0.3, 0.25);
}

/** Alarm, når timeren rammer nul: tre korte bip, gentaget to gange. */
export function playAlarm(): void {
  if (!ctx || !soundEnabled()) return;
  const t = ctx.currentTime;
  for (let round = 0; round < 2; round++) for (let i = 0; i < 3; i++) tone(880, t + round * 1.2 + i * 0.25, 0.18, 0.3, 'square');
}
