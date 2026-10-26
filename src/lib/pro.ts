// Ét fælles tjek for Pro i alle suiter. Licensen kobles på, når salget åbner – kun her skal det ændres.
// Grænserne håndhæves lokalt i browseren og kan omgås; det er accepteret (besked 016). Ingen kopibeskyttelse.

/**
 * Er Pro til salg? Så længe det er false (besked 017), håndhæves ingen grænser, og Pro-funktioner vises ikke –
 * ingen bruger må møde en lås, der ikke kan låses op. Når det slås til, slettes eller låses intet, der allerede er gemt.
 */
export const PRO_SALE_ACTIVE = false;

/** Gratis-grænser (faktura og tilbud; Mine klasser i ClassKit). Gælder kun, når salget er aktivt. */
export const FREE_LIMITS = { customers: 3, products: 5, classes: 3 } as const;

export interface ProState {
  /** Salget er aktivt: grænser håndhæves, og Pro-funktioner vises (låst uden Pro). */
  saleActive: boolean;
  /** Brugeren har Pro. Kun meningsfuldt, når salget er aktivt. */
  pro: boolean;
}

let override: ProState | null = null;

/**
 * Testkrog: e2e kan sætte `window.__nocloudkitPro = { saleActive, pro }` før siden indlæses. Krogen findes kun i
 * dev- og testbyggerier (`NOCLOUDKIT_TEST_HOOKS=1`, se astro.config.ts); i produktion fjernes koden helt (dist-test).
 */
function testHook(): ProState | null {
  if (!(import.meta.env.DEV || __NOCLOUDKIT_TEST_HOOKS__)) return null;
  if (typeof window === 'undefined') return null;
  const hook = (window as unknown as { __nocloudkitPro?: Partial<ProState> }).__nocloudkitPro;
  return hook ? { saleActive: !!hook.saleActive, pro: !!hook.pro } : null;
}

function state(): ProState {
  return override ?? testHook() ?? { saleActive: PRO_SALE_ACTIVE, pro: false };
}

export function isSaleActive(): boolean {
  return state().saleActive;
}

export function isPro(): boolean {
  const s = state();
  return s.saleActive && s.pro;
}

/** Kun til unit-tests. */
export function setProForTests(value: ProState | null): void {
  override = value;
}

/** Om der må gemmes én til, når der allerede er `count` gemt. Uden aktivt salg er der ingen grænse. */
export function canSaveMore(kind: keyof typeof FREE_LIMITS, count: number): boolean {
  return !isSaleActive() || isPro() || count < FREE_LIMITS[kind];
}

/** Viser elementer med `data-pro-only` (bygget med `hidden`), når salget er aktivt. Uden salg forbliver de skjulte. */
export function revealProOnly(root: ParentNode = document): void {
  if (!isSaleActive()) return;
  for (const el of root.querySelectorAll<HTMLElement>('[data-pro-only]')) el.hidden = false;
}
