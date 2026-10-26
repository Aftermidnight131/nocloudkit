// Renser et uploadet SVG-logo, så det kan blive vektor i SVG-eksporten uden at bære scripts eller eksterne referencer med.
// Kræver en DOM (kører i browseren).
import DOMPurify from 'dompurify';

/** Tilladte referencer: interne (#id) og indlejrede rasterbilleder. Alt andet (javascript:, http:, filer) fjernes. */
function isSafeRef(value: string): boolean {
  const v = value.trim();
  return v.startsWith('#') || /^data:image\/(png|jpe?g|gif|webp);/i.test(v);
}

/** Returnerer renset SVG-markup (med xmlns), eller null hvis filen ikke er et SVG. */
export function sanitizeSvg(text: string): string | null {
  // Grov forrensning af on*-attributter, før en parser ser filen: Chromium tjekker et SVG-onload mod sidens CSP allerede
  // under DOMPurifys inerte parsing (det køres ikke, men logges som en overtrædelse). DOMPurify og løkken herunder er
  // stadig den egentlige rensning.
  text = text.replace(/[\s/]on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, ' ');
  const fragment = DOMPurify.sanitize(text, {
    USE_PROFILES: { svg: true, svgFilters: true },
    FORBID_TAGS: ['foreignObject', 'script'],
    RETURN_DOM_FRAGMENT: true,
  });
  const svg = fragment.querySelector('svg');
  if (!svg) return null;

  // Forsvar i dybden oven på DOMPurify: ingen script/foreignObject, ingen on*-attributter, ingen farlige eller eksterne href.
  for (const el of [svg, ...svg.querySelectorAll('*')]) {
    if (/^(script|foreignobject)$/i.test(el.localName)) {
      el.remove();
      continue;
    }
    for (const attr of [...el.attributes]) {
      const name = attr.name.toLowerCase();
      if (name.startsWith('on')) el.removeAttributeNode(attr);
      else if ((name === 'href' || name.endsWith(':href')) && !isSafeRef(attr.value)) el.removeAttributeNode(attr);
    }
  }
  // XMLSerializer skriver xmlns for SVG-elementer, så resultatet kan vises som image/svg+xml.
  return new XMLSerializer().serializeToString(svg);
}
