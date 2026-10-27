// Navnefeltet i ClassKit (navnehjul, holdinddeler): eksemplet ryddes ved første indtastning (som i vCard), og
// "Ryd navnene" tømmer feltet. Navnene læses med parseNames og højst `max`.
import { parseNames } from './classes';

export interface NamesField {
  /** De gældende navne (højst `max`). */
  names(): string[];
  /** Antal navne i feltet før loftet (til "for mange"-beskeden). */
  total(): number;
  /** Sætter navnene (fx fra en gemt klasse); eksemplet er dermed slut. */
  set(names: readonly string[]): void;
}

export function initNamesField(
  textarea: HTMLTextAreaElement,
  clearButton: HTMLButtonElement,
  exampleNote: HTMLElement,
  max: number,
  onChange: () => void,
): NamesField {
  const example = textarea.value;
  let exampleActive = true;
  clearButton.hidden = false;

  textarea.addEventListener('input', () => {
    if (exampleActive) {
      exampleActive = false;
      // Kun hvis eksemplet stadig står der uændret, og brugeren har skrevet videre efter det.
      if (textarea.value.startsWith(example) && textarea.value !== example) {
        textarea.value = textarea.value.slice(example.length).replace(/^\n/, '');
        exampleNote.hidden = false;
      }
    }
    onChange();
  });

  clearButton.addEventListener('click', () => {
    exampleActive = false;
    exampleNote.hidden = true;
    textarea.value = '';
    onChange();
    textarea.focus();
  });

  return {
    names: () => parseNames(textarea.value).slice(0, max),
    total: () => parseNames(textarea.value).length,
    set(list) {
      exampleActive = false;
      textarea.value = list.join('\n');
      onChange();
    },
  };
}
