// Klientlogik for Tilfældigt tal. Tjek og trækning ligger i src/lib/random-number.ts.
import { fmt } from '../../i18n/format';
import { resetFields } from '../../lib/browser';
import { createBoardMode, isTyping } from '../../lib/board-mode';
import { drawNumbers, parseInteger, validate, type DrawError } from '../../lib/random-number';

interface Strings {
  from: string;
  to: string;
  count: string;
  next: string;
  draw: string;
  position: string;
  fullscreen: string;
  exitFullscreen: string;
  err: { notInteger: string; range: string; order: string; count: string; tooFewUnique: string };
}

export function initRandomNumberTool(root: HTMLElement): void {
  resetFields(root);
  const t = JSON.parse(root.dataset.strings ?? '{}') as Strings;
  const lang = root.dataset.lang ?? 'da';
  const $ = <T extends Element>(sel: string) => root.querySelector<T>(sel)!;
  const form = $<HTMLFormElement>('[data-form]');
  const errorEl = $<HTMLElement>('[data-error]');
  const big = $<HTMLElement>('[data-big]');
  const position = $<HTMLElement>('[data-position]');
  const nextButton = $<HTMLButtonElement>('[data-next]');
  const list = $<HTMLOListElement>('[data-numbers]');
  const copyRow = $<HTMLElement>('[data-copy-row]');
  const copied = $<HTMLElement>('[data-copied]');
  const copyFailed = $<HTMLElement>('[data-copy-failed]');
  const boardButton = $<HTMLButtonElement>('[data-board]');
  const field = (name: string) => form.elements.namedItem(name) as HTMLInputElement;
  const format = (n: number) => n.toLocaleString(lang === 'da' ? 'da-DK' : 'en-GB');

  let results: number[] = [];
  let shown = 0;

  function message(error: DrawError, values: { from: number; to: number; count: number }): string {
    switch (error.kind) {
      case 'notInteger':
        return fmt(t.err.notInteger, { field: t[error.field] });
      case 'tooFewUnique':
        return fmt(t.err.tooFewUnique, { size: format(error.size), from: format(values.from), to: format(values.to), count: format(values.count) });
      default:
        return t.err[error.kind];
    }
  }

  function showError(text: string, input: HTMLInputElement | null) {
    errorEl.textContent = text;
    errorEl.hidden = false;
    for (const name of ['from', 'to', 'count']) field(name).setAttribute('aria-invalid', String(field(name) === input));
    input?.setAttribute('aria-describedby', 'rn-error');
  }

  function clearError() {
    errorEl.hidden = true;
    for (const name of ['from', 'to', 'count']) {
      field(name).setAttribute('aria-invalid', 'false');
      field(name).removeAttribute('aria-describedby');
    }
  }

  function renderCurrent() {
    big.textContent = results.length ? format(results[shown]) : '–';
    position.hidden = results.length < 2;
    position.textContent = fmt(t.position, { i: shown + 1, n: results.length });
    nextButton.hidden = !board.active;
    nextButton.textContent = results.length > 1 && shown < results.length - 1 ? t.next : t.draw;
  }

  function draw() {
    clearError();
    const parsed: Record<'from' | 'to' | 'count', number | null> = {
      from: parseInteger(field('from').value, lang),
      to: parseInteger(field('to').value, lang),
      count: parseInteger(field('count').value, lang),
    };
    for (const name of ['from', 'to', 'count'] as const) {
      if (parsed[name] === null) return showError(message({ kind: 'notInteger', field: name }, { from: 0, to: 0, count: 0 }), field(name));
    }
    const input = { from: parsed.from!, to: parsed.to!, count: parsed.count!, unique: field('unique').checked, sort: field('sort').checked };
    const error = validate(input);
    if (error) {
      const target = error.kind === 'order' || error.kind === 'range' ? field('to') : field('count');
      return showError(message(error, input), target);
    }
    results = drawNumbers(input);
    shown = 0;
    list.replaceChildren(...results.map((n) => Object.assign(document.createElement('li'), { textContent: format(n) })));
    list.hidden = results.length < 2;
    copyRow.hidden = false;
    copied.hidden = true;
    copyFailed.hidden = true;
    $<HTMLElement>('[data-placeholder]').hidden = true;
    root.dataset.results = results.join(',');
    renderCurrent();
  }

  /** Næste tal i tavletilstand; efter det sidste trækkes et nyt sæt. */
  function next() {
    if (results.length && shown < results.length - 1) {
      shown++;
      renderCurrent();
    } else draw();
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    draw();
  });
  nextButton.addEventListener('click', next);

  $<HTMLButtonElement>('[data-copy]').addEventListener('click', async () => {
    // Uden tusindtalsadskillere, så tallene kan sættes ind i et regneark.
    const textToCopy = results.join(', ');
    try {
      await navigator.clipboard.writeText(textToCopy);
      copied.hidden = false;
      copyFailed.hidden = true;
    } catch {
      copied.hidden = true;
      copyFailed.hidden = false;
    }
  });

  const board = createBoardMode(
    $<HTMLElement>('[data-stage]'),
    () => nextButton,
    (on) => {
      boardButton.textContent = on ? t.exitFullscreen : t.fullscreen;
      renderCurrent();
    },
  );
  boardButton.addEventListener('click', () => board.toggle());
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
    if (e.key === 'f' || e.key === 'F') {
      e.preventDefault();
      board.toggle();
    } else if (board.active && (e.key === ' ' || e.key === 'Enter') && !(e.target instanceof HTMLButtonElement)) {
      e.preventDefault();
      next();
    }
  });

  renderCurrent();
  root.dataset.ready = 'true';
}
