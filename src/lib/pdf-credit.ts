// Kildelinjen på printbare plader: "Lavet gratis på NoCloudKit – ingen konto, intet upload · <adresse>". Valget (til/fra)
// deles af bankoplader og ord-bingo og huskes i localStorage. Adressen skrives ind i siden ved byggeriet (data-site-host
// fra SITE.url i PdfCredit.astro), så domænet ikke ligger i JavaScript-koden.

const KEY = 'nocloudkit:pdf-credit';

export function creditText(credit: string, box: HTMLInputElement): string {
  return box.dataset.siteHost ? `${credit} · ${box.dataset.siteHost}` : credit;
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
