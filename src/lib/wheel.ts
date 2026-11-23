// Geometri for navnehjulet. Vinderen trækkes FØR animationen (random.ts); her beregnes den slutvinkel, hjulet skal
// lande på, så viseren præcist peger på vinderens felt. Viseren står øverst; hjulet drejer med uret.
//
// Felt i dækker vinklerne [i·s, (i+1)·s) målt med uret fra viseren, når hjulet står i 0 (s = 2π/n).
// Ved rotationen θ står hjulets vinkel (−θ mod 2π) under viseren.

const TAU = Math.PI * 2;

const mod = (a: number, m: number) => ((a % m) + m) % m;

export function segmentAngle(n: number): number {
  return TAU / n;
}

/** Feltet under viseren ved rotationen `rotation` (radianer). */
export function indexAtRotation(rotation: number, n: number): number {
  return Math.min(n - 1, Math.floor(mod(-rotation, TAU) / segmentAngle(n)));
}

/**
 * Slutvinklen for et spin: mindst `turns` hele omgange fra `current`, så viseren lander i felt `winner`.
 * `offset` (0–1) er stedet i feltet; holdes væk fra kanterne, så ingen er i tvivl om, hvem der vandt.
 */
export function targetRotation(current: number, winner: number, n: number, turns: number, offset = 0.5): number {
  const s = segmentAngle(n);
  const safe = 0.15 + 0.7 * Math.min(1, Math.max(0, offset));
  const landing = mod(-(winner + safe) * s, TAU);
  return current + turns * TAU + mod(landing - current, TAU);
}

/** Aftagende fart (cubic ease-out). */
export function easeOut(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return 1 - (1 - x) ** 3;
}

/** Hvor mange feltkanter der er passeret ved rotationen (bruges til tik-lyden). */
export function boundariesPassed(rotation: number, n: number): number {
  return Math.floor(rotation / segmentAngle(n));
}

/** Forkorter et navn med "…", så det passer i `maxWidth` pixels (målt med `measure`). */
export function fitText(text: string, maxWidth: number, measure: (s: string) => number): string {
  if (measure(text) <= maxWidth) return text;
  const chars = [...text];
  let lo = 0;
  let hi = chars.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (measure(chars.slice(0, mid).join('') + '…') <= maxWidth) lo = mid;
    else hi = mid - 1;
  }
  return lo === 0 ? '' : chars.slice(0, lo).join('').trimEnd() + '…';
}

/**
 * Står felt i's navn på venstre halvdel af hjulet (set på skærmen)? Så skal teksten vendes en halv omgang, ellers står
 * den på hovedet. Felt 0 starter ved viseren øverst; hjulet er drejet `rotation` med uret.
 */
export function labelFlipped(rotation: number, i: number, n: number): boolean {
  return Math.cos(rotation - Math.PI / 2 + (i + 0.5) * segmentAngle(n)) < -1e-9;
}
