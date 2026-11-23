// "Ryd alt" og tømning, når siden forlades (devkit-spec): felter og resultater tømmes, og hvis brugeren har
// kopieret noget herfra, tømmes udklipsholderen også (kræver et klik – browsere tillader ikke at gøre det
// automatisk, når fanen lukkes). Felterne tømmes ved `pagehide`, så en side fra tilbage-cachen er tom.

export interface SessionStrings {
  cleared: string;
  clearedClipboard: string;
}

export class DevSession {
  private copied = false;

  constructor(
    private readonly root: HTMLElement,
    private readonly clear: () => void,
    private readonly strings: SessionStrings,
  ) {
    const button = root.querySelector<HTMLButtonElement>('[data-clear-all]');
    const status = root.querySelector<HTMLElement>('[data-clear-status]');
    button?.addEventListener('click', async () => {
      this.clear();
      let clipboard = false;
      if (this.copied && navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText('');
          clipboard = true;
          this.copied = false;
        } catch {
          /* udklipsholderen kunne ikke tømmes; felterne er tømt */
        }
      }
      if (status) status.textContent = clipboard ? this.strings.clearedClipboard : this.strings.cleared;
    });
    addEventListener('pagehide', () => this.clear());
    addEventListener('pageshow', (e) => {
      if (e.persisted) this.clear();
    });
  }

  /** Noget er kopieret herfra. */
  markCopied() {
    this.copied = true;
    const status = this.root.querySelector<HTMLElement>('[data-clear-status]');
    if (status) status.textContent = '';
  }
}
