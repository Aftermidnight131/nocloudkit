// Klientlogik for bankoplader: pladerne laves med src/lib/bingo.ts og hentes som tekst-PDF; det seneste sæt gemmes til
// pladetjek. Opråberen er fælles med ord-bingo (src/lib/caller.ts).
import { creditText, initCredit } from '../../lib/pdf-credit';
import { fmt } from '../../i18n/format';
import { download, resetFields } from '../../lib/browser';
import { MAX_NUMBER, bingoLetter, callOrder, checkCard, findCard, makeCards, newSeries, type BingoKind, type Card } from '../../lib/bingo';
import { buildBingoPdf } from '../../lib/bingo-pdf';
import { loadBatches, loadRound, saveBatch } from '../../lib/bingo-store';
import { initCaller, type CallerStrings } from '../../lib/caller';

interface Strings extends CallerStrings {
  credit: string;
  maxCards: number;
  title: string;
  fileBase: string;
  made: string;
  badCount: string;
  checkUnknown: string;
  checkMissing: string;
  pdfLabels: { card: string; free: string; callerList: string };
  result: { lines: string; full: string; none: string };
}

interface Batch {
  series: string;
  kind: BingoKind;
  cards: Card[];
}

const BATCHES_KEY = 'nocloudkit:bingo-batches';
const ROUND_KEY = 'nocloudkit:bingo-round';

export function initBingoTool(root: HTMLElement): void {
  resetFields(root);
  const t = JSON.parse(root.dataset.strings ?? '{}') as Strings;
  const creditBox = root.querySelector<HTMLInputElement>('[data-credit]')!;
  initCredit(creditBox);
  const $ = <T extends Element>(sel: string) => root.querySelector<T>(sel)!;
  const form = $<HTMLFormElement>('[data-form]');
  const errorEl = $<HTMLElement>('[data-error]');
  const madeEl = $<HTMLElement>('[data-made]');
  const preview = $<HTMLElement>('[data-card-preview]');
  const currentEl = $<HTMLElement>('[data-current]');
  const boardEl = $<HTMLOListElement>('[data-called-board]');
  const checkInput = $<HTMLInputElement>('#bingo-check');
  const checkResult = $<HTMLElement>('[data-check-result]');
  const input = (name: string) => form.elements.namedItem(name) as HTMLInputElement;
  const kind = (): BingoKind => (form.querySelector<HTMLInputElement>('input[name="kind"]:checked')?.value === 'bingo75' ? 'bingo75' : 'banko');

  // ---------- Forhåndsvisning af en plade ----------
  function renderPreview() {
    const [card] = makeCards(kind(), 1, 'X');
    const table = document.createElement('table');
    if (card.kind === 'bingo75') {
      const head = table.createTHead().insertRow();
      for (const letter of ['B', 'I', 'N', 'G', 'O']) head.append(Object.assign(document.createElement('th'), { textContent: letter }));
    }
    const body = table.createTBody();
    for (const row of card.rows) {
      const tr = body.insertRow();
      for (const n of row) {
        const td = tr.insertCell();
        td.textContent = n === null ? (card.kind === 'bingo75' ? t.pdfLabels.free : '') : String(n);
        if (n === null) td.className = 'empty';
      }
    }
    preview.replaceChildren(table);
    $<HTMLElement>('[data-per-page-field]').hidden = card.kind === 'banko';
    $<HTMLElement>('[data-banko-hint]').hidden = card.kind !== 'banko';
  }

  // ---------- PDF ----------
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorEl.hidden = true;
    const count = Number(input('count').value);
    if (!Number.isInteger(count) || count < 1 || count > t.maxCards) {
      errorEl.textContent = fmt(t.badCount, { max: t.maxCards });
      errorEl.hidden = false;
      input('count').setAttribute('aria-invalid', 'true');
      return;
    }
    input('count').removeAttribute('aria-invalid');
    const series = newSeries();
    const cards = makeCards(kind(), count, series);
    const perPage = Number((form.elements.namedItem('perPage') as HTMLSelectElement).value) === 2 ? 2 : 4;
    const pdf = await buildBingoPdf(cards, { heading: input('heading').value.trim(), perPage, title: t.title, labels: t.pdfLabels, footer: creditBox.checked ? creditText(t.credit, creditBox) : undefined });
    saveBatch<Batch>(BATCHES_KEY, { series, kind: kind(), cards });
    download(new Blob([pdf as BlobPart], { type: 'application/pdf' }), `${t.fileBase}-${series}.pdf`);
    madeEl.textContent = fmt(t.made, { n: count, first: cards[0].id, last: cards.at(-1)!.id });
    madeEl.hidden = false;
    root.dataset.series = series;
  });

  // ---------- Opråber ----------
  // En gemt runde med 75 tal hører til bingo; vælg det spil, før opråberen starter.
  if (loadRound<number>(ROUND_KEY)?.order.length === 75) form.querySelector<HTMLInputElement>('input[name="kind"][value="bingo75"]')!.checked = true;
  const format = (n: number) => (kind() === 'bingo75' ? `${bingoLetter(n)} ${n}` : String(n));
  const caller = initCaller<number>({
    root,
    strings: t,
    storageKey: ROUND_KEY,
    newOrder: () => callOrder(kind()),
    isValid: (round) => round.order.length === MAX_NUMBER[kind()],
    render(current, called) {
      currentEl.textContent = current === null ? '–' : format(current);
      const hit = new Set(called);
      boardEl.replaceChildren(
        ...Array.from({ length: MAX_NUMBER[kind()] }, (_, i) => {
          const li = document.createElement('li');
          li.textContent = String(i + 1);
          if (hit.has(i + 1)) li.className = i + 1 === current ? 'hit last' : 'hit';
          return li;
        }),
      );
    },
  });

  // Skiftes spillet, starter opråberen forfra med det nye antal tal.
  for (const r of form.querySelectorAll<HTMLInputElement>('input[name="kind"]')) {
    r.addEventListener('change', () => {
      renderPreview();
      caller.reset();
    });
  }

  // ---------- Pladetjek ----------
  $<HTMLFormElement>('[data-check]').addEventListener('submit', (e) => {
    e.preventDefault();
    const query = checkInput.value.trim();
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
    const r = checkCard(card, new Set(caller.called()));
    const head = r.full ? fmt(t.result.full, { id: card.id }) : r.lines ? fmt(t.result.lines, { id: card.id, n: r.lines }) : fmt(t.result.none, { id: card.id });
    checkResult.textContent = r.full ? head : `${head} ${fmt(t.checkMissing, { list: r.missing.join(', ') })}`;
    root.dataset.check = r.full ? 'full' : String(r.lines);
  });

  renderPreview();
  root.dataset.ready = 'true';
}
