// Klientlogik for holdinddeleren. Selve fordelingen og reglerne ligger i src/lib/teams.ts.
import { fmt } from '../../i18n/format';
import { resetFields } from '../../lib/browser';
import { createBoardMode, isTyping } from '../../lib/board-mode';
import { initClassPicker } from '../../lib/class-picker';
import { initNamesField } from '../../lib/names-field';
import { makeTeams, teamNames, type Rule, type TeamMode } from '../../lib/teams';

interface Strings {
  namesCount: string;
  team: string;
  colors: string[];
  together: string;
  apart: string;
  removeRule: string;
  ruleSame: string;
  ruleExists: string;
  ruleRemovedNames: string;
  members: string;
  maxNames: number;
  fullscreen: string;
  exitFullscreen: string;
  err: { tooFewPeople: string; tooManyTeams: string; badNumber: string; unknownName: string; duplicateNames: string; conflict: string };
}

/** Holdfarver i samme rækkefølge som farvenavnene i sprogfilerne. */
const COLOR_VALUES = ['#d92d20', '#1a56db', '#16a34a', '#eab308', '#f97316', '#7c3aed', '#ec4899', '#92400e', '#6b7280', '#111827', '#e5e7eb', '#14b8a6'];

export function initTeamsTool(root: HTMLElement): void {
  resetFields(root);
  const t = JSON.parse(root.dataset.strings ?? '{}') as Strings;
  const $ = <T extends Element>(sel: string) => root.querySelector<T>(sel)!;
  const form = $<HTMLFormElement>('[data-form]');
  const ruleA = $<HTMLSelectElement>('[data-rule-a]');
  const ruleB = $<HTMLSelectElement>('[data-rule-b]');
  const ruleKind = $<HTMLSelectElement>('[data-rule-kind]');
  const ruleNote = $<HTMLElement>('[data-rule-note]');
  const rulesEl = $<HTMLUListElement>('[data-rules]');
  const errorEl = $<HTMLElement>('[data-error]');
  const teamsEl = $<HTMLOListElement>('[data-teams]');
  const actions = $<HTMLElement>('[data-actions]');
  const copied = $<HTMLElement>('[data-copied]');
  const copyFailed = $<HTMLElement>('[data-copy-failed]');
  const boardButton = $<HTMLButtonElement>('[data-board]');
  const input = (name: string) => form.elements.namedItem(name) as HTMLInputElement;
  const radio = (name: string) => (form.querySelector<HTMLInputElement>(`input[name="${name}"]:checked`)?.value ?? '');

  let rules: Rule[] = [];
  let result: { name: string; members: string[]; color: string | null }[] = [];

  const ruleText = (r: Rule) => `${r.a} ${r.kind === 'together' ? t.together : t.apart} ${r.b}`;

  // ---------- Navne og regler ----------
  const field = initNamesField($('[data-names]'), $('[data-clear-all]'), $('[data-example-note]'), t.maxNames, onNames);

  function onNames() {
    const names = field.names();
    $<HTMLElement>('[data-names-count]').textContent = fmt(t.namesCount, { n: names.length });
    // Regler med navne, der ikke længere står på listen, fjernes (og det siges).
    const known = new Set(names.map((n) => n.toLocaleLowerCase()));
    const gone = rules.filter((r) => !known.has(r.a.toLocaleLowerCase()) || !known.has(r.b.toLocaleLowerCase()));
    if (gone.length) {
      rules = rules.filter((r) => !gone.includes(r));
      ruleNote.textContent = fmt(t.ruleRemovedNames, { rules: gone.map(ruleText).join('; ') });
      $<HTMLDetailsElement>('[data-rules-box]').open = true;
      ruleNote.hidden = false;
      renderRules();
    }
    const unique = [...new Map(names.map((n) => [n.toLocaleLowerCase(), n])).values()].sort((a, b) => a.localeCompare(b, root.dataset.lang));
    for (const select of [ruleA, ruleB]) {
      const value = select.value;
      select.replaceChildren(...unique.map((n) => new Option(n, n)));
      if (unique.includes(value)) select.value = value;
    }
    if (ruleB.options.length > 1 && ruleB.value === ruleA.value) ruleB.selectedIndex = ruleA.selectedIndex === 0 ? 1 : 0;
  }

  function renderRules() {
    rulesEl.replaceChildren(
      ...rules.map((r) => {
        const li = document.createElement('li');
        const span = document.createElement('span');
        span.textContent = ruleText(r);
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.className = 'link-button';
        remove.textContent = '✕';
        remove.setAttribute('aria-label', fmt(t.removeRule, { rule: ruleText(r) }));
        remove.addEventListener('click', () => {
          rules = rules.filter((x) => x !== r);
          renderRules();
          ruleA.focus();
        });
        li.append(span, remove);
        return li;
      }),
    );
    $<HTMLElement>('[data-rules-empty]').hidden = rules.length > 0;
    $<HTMLElement>('[data-rules-summary]').textContent = rules.length ? ` · ${rules.length}` : '';
  }

  $<HTMLButtonElement>('[data-rule-add]').addEventListener('click', () => {
    const rule: Rule = { kind: ruleKind.value as Rule['kind'], a: ruleA.value, b: ruleB.value };
    ruleNote.hidden = false;
    if (!rule.a || rule.a === rule.b) {
      ruleNote.textContent = t.ruleSame;
      return;
    }
    const same = (r: Rule) => (r.a === rule.a && r.b === rule.b) || (r.a === rule.b && r.b === rule.a);
    if (rules.some((r) => same(r) && r.kind === rule.kind)) {
      ruleNote.textContent = t.ruleExists;
      return;
    }
    // En ny regel om samme par erstatter den modsatte.
    rules = [...rules.filter((r) => !same(r)), rule];
    ruleNote.hidden = true;
    renderRules();
  });

  // ---------- Fordeling ----------
  function mode(): TeamMode | null {
    const kind = radio('mode') === 'size' ? 'size' : 'teams';
    const el = input(kind === 'size' ? 'size' : 'count');
    const value = Number(el.value);
    if (!Number.isInteger(value) || value < 1 || value > 100) {
      showError(fmt(t.err.badNumber, { max: 100 }), el);
      return null;
    }
    return kind === 'size' ? { kind, size: value } : { kind, count: value };
  }

  function showError(text: string, target: HTMLElement | null = null) {
    errorEl.textContent = text;
    errorEl.hidden = false;
    target?.setAttribute('aria-invalid', 'true');
  }

  function distribute() {
    errorEl.hidden = true;
    for (const el of form.querySelectorAll('[aria-invalid]')) el.removeAttribute('aria-invalid');
    const m = mode();
    if (!m) return;
    const r = makeTeams(field.names(), m, rules);
    if (!r.ok) {
      const n = m.kind === 'teams' ? m.count : Math.max(1, Math.floor(field.names().length / m.size));
      const messages: Record<typeof r.reason, string> = {
        tooFewPeople: t.err.tooFewPeople,
        tooManyTeams: t.err.tooManyTeams,
        unknownName: fmt(t.err.unknownName, { rules: r.rules.map(ruleText).join('; ') }),
        duplicateNames: fmt(t.err.duplicateNames, { names: (r.names ?? []).join(', ') }),
        conflict: fmt(t.err.conflict, { n, rules: r.rules.map(ruleText).join('; ') }),
      };
      showError(messages[r.reason]);
      root.dataset.result = 'error';
      return;
    }
    const colors = radio('naming') === 'colors';
    const labels = teamNames(r.teams.length, colors ? 'colors' : 'numbers', { team: t.team, colors: t.colors });
    const useColors = colors && r.teams.length <= COLOR_VALUES.length;
    result = r.teams.map((members, i) => ({ name: labels[i], members, color: useColors ? COLOR_VALUES[i] : null }));
    render();
    root.dataset.result = 'ok';
  }

  function render() {
    teamsEl.replaceChildren(
      ...result.map((team) => {
        const li = document.createElement('li');
        if (team.color) li.style.setProperty('--team-color', team.color);
        const h = document.createElement('h3');
        h.textContent = team.name;
        const size = document.createElement('p');
        size.className = 'team-size';
        size.textContent = fmt(t.members, { n: team.members.length });
        const ul = document.createElement('ul');
        ul.append(...team.members.map((m) => Object.assign(document.createElement('li'), { textContent: m })));
        li.append(h, size, ul);
        return li;
      }),
    );
    $<HTMLElement>('[data-placeholder]').hidden = result.length > 0;
    actions.hidden = result.length === 0;
    copied.hidden = true;
    copyFailed.hidden = true;
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    distribute();
  });
  $<HTMLButtonElement>('[data-again]').addEventListener('click', distribute);
  // Vælges et felt, vælges også dets fordelingsmåde.
  input('count').addEventListener('focus', () => (form.querySelector<HTMLInputElement>('input[name="mode"][value="teams"]')!.checked = true));
  input('size').addEventListener('focus', () => (form.querySelector<HTMLInputElement>('input[name="mode"][value="size"]')!.checked = true));

  $<HTMLButtonElement>('[data-copy]').addEventListener('click', async () => {
    const text = result.map((team) => `${team.name}: ${team.members.join(', ')}`).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      copied.hidden = false;
      copyFailed.hidden = true;
    } catch {
      copied.hidden = true;
      copyFailed.hidden = false;
    }
  });
  $<HTMLButtonElement>('[data-print]').addEventListener('click', () => window.print());

  // ---------- Tavletilstand ----------
  const board = createBoardMode(
    $<HTMLElement>('[data-stage]'),
    () => $<HTMLButtonElement>('[data-again]'),
    (on) => (boardButton.textContent = on ? t.exitFullscreen : t.fullscreen),
  );
  boardButton.addEventListener('click', () => board.toggle());
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
    if (e.key === 'f' || e.key === 'F') {
      e.preventDefault();
      board.toggle();
    }
  });

  initClassPicker($<HTMLElement>('[data-class-picker]'), { getNames: () => field.names(), setNames: field.set });
  onNames();
  renderRules();
  root.dataset.ready = 'true';
}
