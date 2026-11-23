import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { LANGS, STATIC_PAGES, SUITES, TOOLS, alternatesFor, pathFor, slugRoutes, toolsInSuite, visibleSuites } from '../../src/config/routes';
import { SITE } from '../../src/config/site';
import { contrastRatio } from '../../src/lib/qr/contrast';
import da from '../../src/i18n/da.json';
import en from '../../src/i18n/en.json';
import { fmt } from '../../src/i18n';

function shape(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(shape);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, shape(v)]));
  }
  return typeof value;
}

describe('ruter', () => {
  it('har unikke slugs pr. sprog', () => {
    for (const lang of LANGS) {
      const slugs = [...SUITES, ...TOOLS, ...STATIC_PAGES].map((x) => x.slug[lang]);
      expect(new Set(slugs).size).toBe(slugs.length);
    }
  });

  it('lægger værktøjer direkte under sproget', () => {
    expect(pathFor({ kind: 'tool', id: 'qr' }, 'da')).toBe('/da/qr-kode-generator/');
    expect(pathFor({ kind: 'tool', id: 'qr' }, 'en')).toBe('/en/qr-code-generator/');
    expect(pathFor({ kind: 'suite', id: 'web-biz' }, 'da')).toBe('/da/web-biz/');
    expect(pathFor({ kind: 'home' }, 'en')).toBe('/en/');
    expect(alternatesFor({ kind: 'page', id: 'privacy' })).toEqual({ da: '/da/privatliv/', en: '/en/privacy/' });
  });

  it('genererer kun sider for færdige værktøjer', () => {
    const toolSlugs = slugRoutes().filter((r) => r.ref.kind === 'tool').map((r) => r.slug);
    const expected = TOOLS.filter((t) => t.ready).flatMap((t) => LANGS.map((l) => t.slug[l]));
    expect(toolSlugs.sort()).toEqual(expected.sort());
    // Web & Biz og ClassKit er færdige; i DevKit kommer hash, UUID og Unix-tid i fase D2.
    expect(TOOLS.filter((t) => !t.ready).map((t) => t.id)).toEqual(['hash', 'uuid', 'unix-time']);
    expect(TOOLS.filter((t) => t.suite !== 'devkit' && !t.ready)).toEqual([]);
    for (const t of TOOLS.filter((x) => !x.ready)) expect(toolSlugs).not.toContain(t.slug.da);
    // Ikke-byggede værktøjer står ikke i suitens liste, og en suite uden færdige værktøjer har ingen side (besked 018).
    for (const s of SUITES) expect(toolsInSuite(s.id).every((t) => t.ready)).toBe(true);
    expect(visibleSuites().every((s) => toolsInSuite(s.id).length > 0)).toBe(true);
  });
});

describe('sprogfiler', () => {
  it('har samme struktur på dansk og engelsk', () => {
    expect(shape(en)).toEqual(shape(da));
  });

  it('har tekster til alle suiter og værktøjer', () => {
    for (const s of SUITES) expect(da.suites).toHaveProperty(s.id);
    // Værktøjer, der ikke er færdige, vises ingen steder og får først tekster, når de bygges.
    for (const t of TOOLS.filter((x) => x.ready)) expect(da.tools).toHaveProperty(t.id);
  });

  it('har 3–4 trin og 4–6 FAQ-spørgsmål på færdige værktøjer', () => {
    for (const dict of [da, en]) {
      for (const id of ['qr', 'vcard', 'barcode', 'favicon', 'csv'] as const) {
        const t = dict.tools[id];
        expect(t.howTo.length, id).toBeGreaterThanOrEqual(3);
        expect(t.howTo.length, id).toBeLessThanOrEqual(4);
        expect(t.faq.length, id).toBeGreaterThanOrEqual(4);
        expect(t.faq.length, id).toBeLessThanOrEqual(6);
      }
    }
    // Alle færdige værktøjer har fulde tekster.
    for (const t of TOOLS.filter((x) => x.ready)) expect(da.tools[t.id as keyof typeof da.tools]).toHaveProperty('h1');
  });

  it('udfylder pladsholdere', () => {
    expect(fmt('Flere i {suite}', { suite: 'Web & Biz' })).toBe('Flere i Web & Biz');
    expect(fmt('{ukendt}', {})).toBe('{ukendt}');
  });
});

describe('farver (WCAG AA)', () => {
  const css = readFileSync('src/styles/tokens.css', 'utf8');
  const [lightCss, darkCss] = css.split('@media (prefers-color-scheme: dark)');
  const token = (block: string, name: string) => new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, 'i').exec(block)![1];

  it.each([
    ['lys', lightCss, SITE.colors.light],
    ['mørk', darkCss, SITE.colors.dark],
  ] as const)('%s tema har mindst 4,5:1 på tekst', (_, block, brand) => {
    const bg = token(block, 'bg');
    const surface = token(block, 'surface');
    const pairs: [string, string][] = [
      [token(block, 'text'), bg],
      [token(block, 'muted'), bg],
      [token(block, 'muted'), surface],
      [brand.accent, bg],
      [brand.accent, surface],
      [brand.accentContrast, brand.accent],
      [token(block, 'ok-text'), token(block, 'ok-bg')],
      [token(block, 'warn-text'), token(block, 'warn-bg')],
      [token(block, 'danger-text'), token(block, 'danger-bg')],
    ];
    for (const [fg, back] of pairs) expect(contrastRatio(fg, back), `${fg} på ${back}`).toBeGreaterThanOrEqual(4.5);
  });
});
