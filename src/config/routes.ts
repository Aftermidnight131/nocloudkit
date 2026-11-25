// Register over suiter, værktøjer og fælles sider. Nye suiter tilføjes her (og i sprogfilerne)
// uden at eksisterende URL'er ændres: værktøjer ligger altid direkte under sproget.

export const LANGS = ['da', 'en'] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = 'da';

export type Slugs = Record<Lang, string>;

export interface SuiteDef {
  id: string;
  slug: Slugs;
  /** Forsiden: primære suiter står øverst med alle værktøjer; sekundære under "Flere værktøjer" (besked 028). */
  tier: 'primary' | 'secondary';
}

export interface ToolDef {
  id: string;
  suite: string;
  slug: Slugs;
  /** Kun færdige værktøjer findes på sitet; resten vises ingen steder (besked 018). */
  ready: boolean;
  /** schema.org applicationCategory */
  category: 'UtilitiesApplication' | 'BusinessApplication' | 'DesignApplication' | 'DeveloperApplication' | 'EducationalApplication';
}

export interface StaticPageDef {
  id: 'privacy' | 'about';
  slug: Slugs;
}

// ClassKit er kun et visningsnavn (Apple har en udviklerramme med samme navn); URL'erne bruger generiske ord.
export const SUITES: SuiteDef[] = [
  { id: 'web-biz', slug: { da: 'web-biz', en: 'web-biz' }, tier: 'primary' },
  { id: 'classkit', slug: { da: 'undervisning', en: 'classroom-tools' }, tier: 'secondary' },
  // DevKit: udviklere søger på engelsk, så værktøjernes slugs er de engelske søgeord, også under /da/ (devkit-spec).
  { id: 'devkit', slug: { da: 'udviklervaerktoejer', en: 'developer-tools' }, tier: 'secondary' },
];

export const TOOLS: ToolDef[] = [
  { id: 'qr', suite: 'web-biz', slug: { da: 'qr-kode-generator', en: 'qr-code-generator' }, ready: true, category: 'UtilitiesApplication' },
  { id: 'vcard', suite: 'web-biz', slug: { da: 'vcard-visitkort', en: 'vcard-business-card' }, ready: true, category: 'BusinessApplication' },
  { id: 'barcode', suite: 'web-biz', slug: { da: 'stregkode-generator', en: 'barcode-generator' }, ready: true, category: 'BusinessApplication' },
  { id: 'favicon', suite: 'web-biz', slug: { da: 'favicon-generator', en: 'favicon-generator' }, ready: true, category: 'DesignApplication' },
  { id: 'csv', suite: 'web-biz', slug: { da: 'csv-renser', en: 'csv-cleaner' }, ready: true, category: 'BusinessApplication' },
  { id: 'signature', suite: 'web-biz', slug: { da: 'e-mailsignatur', en: 'email-signature-generator' }, ready: true, category: 'BusinessApplication' },
  { id: 'invoice', suite: 'web-biz', slug: { da: 'faktura-generator', en: 'invoice-generator' }, ready: true, category: 'BusinessApplication' },
  { id: 'wheel', suite: 'classkit', slug: { da: 'navnehjul', en: 'wheel-spinner' }, ready: true, category: 'EducationalApplication' },
  { id: 'teams', suite: 'classkit', slug: { da: 'holdinddeler', en: 'team-generator' }, ready: true, category: 'EducationalApplication' },
  { id: 'timer', suite: 'classkit', slug: { da: 'timer', en: 'classroom-timer' }, ready: true, category: 'EducationalApplication' },
  { id: 'dice', suite: 'classkit', slug: { da: 'kast-terning', en: 'dice-roller' }, ready: true, category: 'EducationalApplication' },
  { id: 'random-number', suite: 'classkit', slug: { da: 'tilfaeldigt-tal', en: 'random-number-generator' }, ready: true, category: 'EducationalApplication' },
  { id: 'bingo', suite: 'classkit', slug: { da: 'bankoplader', en: 'bingo-card-generator' }, ready: true, category: 'EducationalApplication' },
  { id: 'word-bingo', suite: 'classkit', slug: { da: 'ordbingo', en: 'word-bingo-generator' }, ready: true, category: 'EducationalApplication' },
  { id: 'json', suite: 'devkit', slug: { da: 'json-formatter', en: 'json-formatter' }, ready: true, category: 'DeveloperApplication' },
  { id: 'base64', suite: 'devkit', slug: { da: 'base64', en: 'base64-encode-decode' }, ready: true, category: 'DeveloperApplication' },
  { id: 'jwt', suite: 'devkit', slug: { da: 'jwt-decoder', en: 'jwt-decoder' }, ready: true, category: 'DeveloperApplication' },
  { id: 'hash', suite: 'devkit', slug: { da: 'hash-generator', en: 'hash-generator' }, ready: true, category: 'DeveloperApplication' },
  { id: 'uuid', suite: 'devkit', slug: { da: 'uuid-generator', en: 'uuid-generator' }, ready: true, category: 'DeveloperApplication' },
  { id: 'unix-time', suite: 'devkit', slug: { da: 'unix-timestamp', en: 'unix-timestamp-converter' }, ready: true, category: 'DeveloperApplication' },
];

export const STATIC_PAGES: StaticPageDef[] = [
  { id: 'privacy', slug: { da: 'privatliv', en: 'privacy' } },
  { id: 'about', slug: { da: 'om', en: 'about' } },
];

export type PageRef =
  | { kind: 'home' }
  | { kind: 'suite'; id: string }
  | { kind: 'tool'; id: string }
  | { kind: 'page'; id: StaticPageDef['id'] };

export function isLang(value: string | undefined): value is Lang {
  return (LANGS as readonly string[]).includes(value ?? '');
}

export function getTool(id: string): ToolDef {
  const tool = TOOLS.find((t) => t.id === id);
  if (!tool) throw new Error(`Ukendt værktøj: ${id}`);
  return tool;
}

export function getSuite(id: string): SuiteDef {
  const suite = SUITES.find((s) => s.id === id);
  if (!suite) throw new Error(`Ukendt suite: ${id}`);
  return suite;
}

/** De færdige værktøjer i en suite. Ikke-byggede værktøjer vises ingen steder på sitet (besked 018). */
export function toolsInSuite(suiteId: string): ToolDef[] {
  return TOOLS.filter((t) => t.suite === suiteId && t.ready);
}

/** Suiter med mindst ét færdigt værktøj. Kun de får en side og står i menu, forside, footer og sitemap. */
export function visibleSuites(): SuiteDef[] {
  return SUITES.filter((s) => toolsInSuite(s.id).length > 0);
}

function slugOf(ref: PageRef, lang: Lang): string | null {
  switch (ref.kind) {
    case 'home':
      return null;
    case 'suite':
      return getSuite(ref.id).slug[lang];
    case 'tool':
      return getTool(ref.id).slug[lang];
    case 'page':
      return STATIC_PAGES.find((p) => p.id === ref.id)!.slug[lang];
  }
}

/** Relativ sti med afsluttende skråstreg, fx `/da/qr-kode-generator/`. */
export function pathFor(ref: PageRef, lang: Lang): string {
  const slug = slugOf(ref, lang);
  return slug ? `/${lang}/${slug}/` : `/${lang}/`;
}

export function alternatesFor(ref: PageRef): Record<Lang, string> {
  return Object.fromEntries(LANGS.map((l) => [l, pathFor(ref, l)])) as Record<Lang, string>;
}

/** Alle sider under `/[lang]/[slug]/`, brugt af getStaticPaths. */
export function slugRoutes(): { lang: Lang; slug: string; ref: PageRef }[] {
  return LANGS.flatMap((lang) => [
    ...visibleSuites().map((s) => ({ lang, slug: s.slug[lang], ref: { kind: 'suite', id: s.id } as PageRef })),
    ...TOOLS.filter((t) => t.ready).map((t) => ({ lang, slug: t.slug[lang], ref: { kind: 'tool', id: t.id } as PageRef })),
    ...STATIC_PAGES.map((p) => ({ lang, slug: p.slug[lang], ref: { kind: 'page', id: p.id } as PageRef })),
  ]);
}
