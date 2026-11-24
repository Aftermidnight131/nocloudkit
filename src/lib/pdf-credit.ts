// Kildelinjen på printbare plader: "Lavet gratis på NoCloudKit – ingen konto, intet upload · <adresse>". Valget (til/fra)
// deles af bankoplader og ord-bingo og huskes i localStorage.
import { SITE } from '../config/site';

const KEY = 'nocloudkit:pdf-credit';

/** Sitets adresse uden https:// (fra SITE.url, så den skifter med domænet). */
export function siteHost(): string {
  return new URL(SITE.url).host;
}

export function creditText(credit: string): string {
  return `${credit} · ${siteHost()}`;
}

/** Sætter afkrydsningen ud fra det gemte valg og gemmer ændringer. */
export function initCredit(box: HTMLInputElement) {
  try {
    if (localStorage.getItem(KEY) === 'off') box.checked = false;
  } catch {
    /* standard: til */
  }
  box.addEventListener('change', () => {
    try {
      localStorage.setItem(KEY, box.checked ? 'on' : 'off');
    } catch {
      /* ignoreres */
    }
  });
}
