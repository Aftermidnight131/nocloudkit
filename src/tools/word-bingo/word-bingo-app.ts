// Klientlogik for ord-bingo: plader med src/lib/word-bingo.ts, tekst-PDF med opråberliste og fælles opråber.
import { creditText, initCredit } from '../../lib/pdf-credit';
import { fmt } from '../../i18n/format';
import { download, resetFields } from '../../lib/browser';
import { buildWordBingoPdf } from '../../lib/bingo-pdf';
import { findCard, newSeries } from '../../lib/bingo';
import { loadBatches, saveBatch } from '../../lib/bingo-store';
import { initCaller, type CallerStrings } from '../../lib/caller';
import { initClassPicker } from '../../lib/class-picker';
import { initNamesField } from '../../lib/names-field';
import { FREE, checkWords, makeWordCards, wordCallOrder, type GridSize, type WordCard } from '../../lib/word-bingo';

interface Strings extends CallerStrings {
  credit: string;
  maxWords: number;
  maxCards: number;
  maxLength: number;
  title: string;
  fileBase: string;
  wordsCount: string;
  tooFew: string;
  tooMany: string;
  tooLong: string;
  sameWords: string;
  sharedSets: string;
  made: string;
  badCount: string;
  checkUnknown: string;
  checkMissing: string;
  pdfLabels: { card: string; free: string; callerList: string };
  result: { lines: string; full: string; none: string };
}

interface Batch {
  series: string;
  size: GridSize;
  cards: WordCard[];
}

const BATCHES_KEY = 'nocloudkit:word-bingo-batches';
const ROUND_KEY = 'nocloudkit:word-bingo-round';

/** Antal hele rækker, kolonner og diagonaler med de opråbte ord (den fri midte tæller med). */
function lines(card: WordCard, called: ReadonlySet<string>): number {
  const hit = (w: string) => w === FREE || called.has(w);
  const n = card.cells.length;
  const rows = card.cells.filter((r) => r.every(hit)).length;
  const cols = Array.from({ length: n }, (_, c) => card.cells.every((r) => hit(r[c]))).filter(Boolean).length;
  const d1 = card.cells.every((r, i) => hit(r[i])) ? 1 : 0;
  const d2 = card.cells.every((r, i) => hit(r[n - 1 - i])) ? 1 : 0;
  return rows + cols + d1 + d2;
}

export function initWordBingoTool(root: HTMLElement): void {
  resetFields(root);
  const t = JSON.parse(root.dataset.strings ?? '{}') as Strings;
  const creditBox = root.querySelector<HTMLInputElement>('[data-credit]')!;
  initCredit(creditBox);
  const $ = <T extends Element>(sel: string) => root.querySelector<T>(sel)!;
  const form = $<HTMLFormElement>('[data-form]');
  const warningEl = $<HTMLElement>('[data-warning]');
  const errorEl = $<HTMLElement>('[data-error]');
  const madeEl = $<HTMLElement>('[data-made]');
  const currentEl = $<HTMLElement>('[data-current]');
  const listEl = $<HTMLOListElement>('[data-called-board]');
  const checkResult = $<HTMLElement>('[data-check-result]');
  const freeInput = form.elements.namedItem('free') as HTMLInputElement;
  const input = (name: string) => form.elements.namedItem(name) as HTMLInputElement;
  const size = () => Number(form.querySelector<HTMLInputElement>('input[name="size"]:checked')?.value ?? 5) as GridSize;
  const free = () => size() === 5 && freeInput.checked;

  /** Ordene, forkortet til højst maxLength tegn. */
  function words(): string[] {
    return field.names().map((w) => [...w].slice(0, t.maxLength).join(''));
  }

  // ---------- Ord og advarsler ----------
  const field = initNamesField($('[data-names]'), $('[data-clear-all]'), $('[data-example-note]'), t.maxWords, update);

  function update() {
    const list = words();
    $<HTMLElement>('[data-words-count]').textContent = fmt(t.wordsCount, { n: list.length });
    freeInput.disabled = size() !== 5;
    const count = Number(input('count').value) || 1;
    const notes: string[] = [];
    if (field.total() > t.maxWords) notes.push(fmt(t.tooMany, { max: t.maxWords }));
    const long = field.names().filter((w) => [...w].length > t.maxLength);
    if (long.length) notes.push(fmt(t.tooLong, { len: t.maxLength, words: long.join(', ') }));
    const issue = checkWords(list, size(), free(), count);
    errorEl.hidden = issue?.kind !== 'tooFew';
    if (issue?.kind === 'tooFew') errorEl.textContent = fmt(t.tooFew, { need: issue.need });
    if (issue?.kind === 'sameWords') notes.push(t.sameWords);
    if (issue?.kind === 'sharedSets') notes.push(fmt(t.sharedSets, { possible: issue.possible }));
    warningEl.textContent = notes.join(' ');
    warningEl.hidden = notes.length === 0;
    $<HTMLButtonElement>('[data-pdf]').disabled = issue?.kind === 'tooFew';
  }

  form.addEventListener('change', (e) => {
    if ((e.target as Element).matches('input[name="size"], input[name="free"], #wb-count')) update();
  });
  input('count').addEventListener('input', update);

  // ---------- PDF ----------
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const count = Number(input('count').value);
    if (!Number.isInteger(count) || count < 1 || count > t.maxCards) {
      errorEl.textContent = fmt(t.badCount, { max: t.maxCards });
      errorEl.hidden = false;
      return;
    }
    const list = words();
    if (checkWords(list, size(), free(), count)?.kind === 'tooFew') return update();
    const series = newSeries();
    const cards = makeWordCards(list, size(), free(), count, series);
    const perPage = Number((form.elements.namedItem('perPage') as HTMLSelectElement).value) === 4 ? 4 : 2;
    const pdf = await buildWordBingoPdf(cards, list, { heading: input('heading').value.trim(), perPage, title: t.title, labels: t.pdfLabels, footer: creditBox.checked ? creditText(t.credit, creditBox) : undefined });
    saveBatch<Batch>(BATCHES_KEY, { series, size: size(), cards });
    // Nye ord: opråberen starter forfra med dem.
    caller.reset();
    download(new Blob([pdf as BlobPart], { type: 'application/pdf' }), `${t.fileBase}-${series}.pdf`);
    madeEl.textContent = fmt(t.made, { n: count, first: cards[0].id, last: cards.at(-1)!.id });
    madeEl.hidden = false;
    root.dataset.series = series;
  });

  // ---------- Opråber (de ord, der står i feltet) ----------
  const caller = initCaller<string>({
    root,
    strings: t,
    storageKey: ROUND_KEY,
    newOrder: () => wordCallOrder(words()),
    render(current, called) {
      currentEl.textContent = current ?? '–';
      listEl.replaceChildren(
        ...called.map((w) => {
          const li = document.createElement('li');
          li.textContent = w;
          if (w === current) li.className = 'last';
          return li;
        }),
      );
    },
  });

  // ---------- Pladetjek ----------
  $<HTMLFormElement>('[data-check]').addEventListener('submit', (e) => {
    e.preventDefault();
    const query = $<HTMLInputElement>('#wb-check').value.trim();
    if (!query) return;
    const card = findCard(
      loadBatches<Batch>(BATCHES_KEY).flatMap((b) => b.cards),
      query,
    );
    checkResult.hidden = false;
    if (!card) {
      checkResult.textContent = fmt(t.checkUnknown, { id: query.toUpperCase() });
      root.dataset.check = 'unknown';
      return;
    }
    const called = new Set(caller.called());
    const n = lines(card, called);
    const missing = card.cells.flat().filter((w) => w !== FREE && !called.has(w));
    const full = missing.length === 0;
    const head = full ? fmt(t.result.full, { id: card.id }) : n ? fmt(t.result.lines, { id: card.id, n }) : fmt(t.result.none, { id: card.id });
    checkResult.textContent = full ? head : `${head} ${fmt(t.checkMissing, { list: missing.join(', ') })}`;
    root.dataset.check = full ? 'full' : String(n);
  });

  initClassPicker($<HTMLElement>('[data-class-picker]'), { getNames: () => field.names(), setNames: field.set });
  update();
  root.dataset.ready = 'true';
}
