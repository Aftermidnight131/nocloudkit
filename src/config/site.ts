// Ét sted for brand-konfiguration: navn, domæne og kontaktadresse. Domænet står kun her (se tests/unit/domain.test.ts).
const url = 'https://offsky.app';

export const SITE = {
  name: 'Offsky',
  url,
  /** Eksempel, der er udfyldt i værktøjerne ved første visning. Pladsholder-domænet er ikke et rigtigt link, så indtil domænet er sat bruges offsky.dk. */
  exampleUrl: url.endsWith('.example') ? 'https://offsky.dk' : url,
  email: 'kontakt@offsky.app',
  // Cloudflare Web Analytics-token. Tom = intet analysescript på siden.
  analyticsToken: '',
  colors: {
    // Accent bruges til knapper og links; accentContrast er tekst oven på accent.
    light: { accent: '#0b6b4e', accentContrast: '#ffffff', themeColor: '#ffffff' },
    dark: { accent: '#5fd3a5', accentContrast: '#08261b', themeColor: '#111514' },
  },
} as const;

export type Site = typeof SITE;
