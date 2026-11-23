// Timer og stopur (ClassKit): tiden beregnes altid ud fra tidsstempler, ikke ved at tælle intervaller, så den er
// præcis, også når fanen ligger i baggrunden, og browseren kun kører timere én gang i sekundet.

export const MAX_MS = 3 * 60 * 60 * 1000;

/** Et ur, der kan startes, sættes på pause og nulstilles. `elapsed` er den tid, der er gået. */
export interface Clock {
  /** Tid fra tidligere kørsler (før sidste pause). */
  before: number;
  /** Tidspunkt for sidste start, eller null når uret står stille. */
  startedAt: number | null;
}

export const STOPPED: Clock = { before: 0, startedAt: null };

export function elapsed(clock: Clock, now: number): number {
  return clock.before + (clock.startedAt === null ? 0 : Math.max(0, now - clock.startedAt));
}

export function start(clock: Clock, now: number): Clock {
  return clock.startedAt === null ? { ...clock, startedAt: now } : clock;
}

export function pause(clock: Clock, now: number): Clock {
  return clock.startedAt === null ? clock : { before: elapsed(clock, now), startedAt: null };
}

/** Resttid for en nedtælling på `duration` ms (aldrig under 0). */
export function remaining(duration: number, clock: Clock, now: number): number {
  return Math.max(0, duration - elapsed(clock, now));
}

/**
 * Læser en varighed: "5" (minutter), "4:30" (min:sek), "1:15:00" (t:min:sek) eller "90:00". Højst 3 timer.
 * Returnerer millisekunder eller null.
 */
export function parseDuration(text: string): number | null {
  const s = text.trim().replace(/[.,]/g, ':');
  if (!/^\d{1,3}(:\d{1,2}){0,2}$/.test(s)) return null;
  const parts = s.split(':').map(Number);
  let seconds: number;
  if (parts.length === 1) seconds = parts[0] * 60;
  else if (parts.length === 2) {
    if (parts[1] > 59) return null;
    seconds = parts[0] * 60 + parts[1];
  } else {
    if (parts[1] > 59 || parts[2] > 59) return null;
    seconds = parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  const ms = seconds * 1000;
  return ms > 0 && ms <= MAX_MS ? ms : null;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Nedtælling: hele sekunder rundet op (00:00 vises først, når tiden er gået). "mm:ss" eller "t:mm:ss". */
export function formatCountdown(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

/** Overtid efter nul: hele sekunder rundet ned, "+m:ss" (eller "+t:mm:ss"), fx "+0:23". */
export function formatOvertime(ms: number): string {
  const total = Math.floor(Math.max(0, ms) / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h ? `+${h}:${pad(m)}:${pad(s)}` : `+${m}:${pad(s)}`;
}

/** Stopur: tiendedele sekunder rundet ned, "mm:ss,t" (dansk) eller "mm:ss.t". Timer vises foran ved behov. */
export function formatStopwatch(ms: number, decimal = ','): string {
  const tenths = Math.floor(ms / 100);
  const total = Math.floor(tenths / 10);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${h ? `${h}:${pad(m)}` : pad(m)}:${pad(s)}${decimal}${tenths % 10}`;
}
