// Tavletilstand (ClassKit): ét element fylder hele skærmen med stor tekst og høj kontrast; menu, tekster, FAQ og footer
// skjules og gøres inerte, så fokus bliver i tavlen. Bruger browserens fuld skærm, hvor den findes (ikke på iPhone);
// ellers dækker elementet vinduet. `Esc` forlader tilstanden (browseren gør det selv i fuld skærm).

export interface BoardMode {
  readonly active: boolean;
  toggle(): void;
  exit(): void;
}

/**
 * `stage`: elementet, der vises i tavletilstand. `focusTarget`: det, der får fokus (fx "Drej"-knappen).
 * `onChange` kaldes, når tilstanden skifter.
 */
export function createBoardMode(stage: HTMLElement, focusTarget: () => HTMLElement | null, onChange?: (active: boolean) => void): BoardMode {
  let active = false;
  /** Om browseren faktisk gik i fuld skærm for denne tavle (så forlader vi tavlen, når fuld skærm lukkes). */
  let inFullscreen = false;
  let inerted: HTMLElement[] = [];

  /** Alle søskende langs vejen fra `stage` op til <body> gøres inerte; kun tavlen kan nås. */
  function setInert(on: boolean) {
    if (!on) {
      for (const el of inerted) el.inert = false;
      inerted = [];
      return;
    }
    for (let node: HTMLElement | null = stage; node && node !== document.body; node = node.parentElement) {
      for (const sibling of node.parentElement?.children ?? []) {
        if (sibling !== node && sibling instanceof HTMLElement && !sibling.inert && sibling.tagName !== 'SCRIPT') {
          sibling.inert = true;
          inerted.push(sibling);
        }
      }
    }
  }

  function apply(on: boolean) {
    if (active === on) return;
    active = on;
    stage.classList.toggle('board-mode', on);
    document.documentElement.classList.toggle('board-open', on);
    setInert(on);
    onChange?.(on);
    if (on) focusTarget()?.focus();
  }

  function enter() {
    apply(true);
    // Fuld skærm skjuler også browserens egne bjælker. Afvises det (iPhone, indlejret visning), dækker tavlen vinduet.
    document.documentElement.requestFullscreen?.().catch(() => undefined);
  }

  function exit() {
    apply(false);
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
  }

  document.addEventListener('fullscreenchange', () => {
    if (document.fullscreenElement) inFullscreen = active;
    else if (inFullscreen) {
      inFullscreen = false;
      apply(false);
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && active) exit();
  });

  return {
    get active() {
      return active;
    },
    toggle: () => (active ? exit() : enter()),
    exit,
  };
}

/** Om en tast skal gå til et tekstfelt (så F og mellemrum ikke starter noget, mens man skriver). */
export function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  if (target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true;
  if (target instanceof HTMLInputElement) return !['checkbox', 'radio', 'button', 'submit', 'range', 'color'].includes(target.type);
  return false;
}
