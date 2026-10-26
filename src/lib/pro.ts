// Ét fælles tjek for Pro. Licensen kobles på i V2 fase 4 – kun her skal det ændres.
// Grænserne håndhæves lokalt i browseren og kan omgås; det er accepteret (besked 016). Ingen kopibeskyttelse.

/** Gratis-grænser i faktura og tilbud. */
export const FREE_LIMITS = { customers: 3, products: 5 } as const;

let override: boolean | null = null;

export function isPro(): boolean {
  if (override !== null) return override;
  // Testkrog: e2e kan sætte window.__nocloudkitPro før siden indlæses. Har ingen effekt for licensen i fase 4.
  if (typeof window !== 'undefined' && (window as unknown as { __nocloudkitPro?: boolean }).__nocloudkitPro === true) return true;
  return false;
}

/** Kun til unit-tests. */
export function setProForTests(value: boolean | null): void {
  override = value;
}

/** Om der må gemmes én til, når der allerede er `count` gemt. */
export function canSaveMore(kind: keyof typeof FREE_LIMITS, count: number): boolean {
  return isPro() || count < FREE_LIMITS[kind];
}
