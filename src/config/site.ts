// Ét sted for brand-konfiguration. Jakob udfylder navn og domæne før fase 5.
const url = 'https://nocloudkit.example';

export const SITE = {
  name: 'NoCloudKit',
  url,
  /** Eksempel, der er udfyldt i værktøjerne ved første visning. Pladsholder-domænet er ikke et rigtigt link, så indtil domænet er sat bruges nocloudkit.dk. */
  exampleUrl: url.endsWith('.example') ? 'https://nocloudkit.dk' : url,
  email: 'kontakt@nocloudkit.example',
  // Cloudflare Web Analytics-token. Tom = intet analysescript på siden.
  analyticsToken: '',
  colors: {
    // Accent bruges til knapper og links; accentContrast er tekst oven på accent.
    light: { accent: '#0b6b4e', accentContrast: '#ffffff', themeColor: '#ffffff' },
    dark: { accent: '#5fd3a5', accentContrast: '#08261b', themeColor: '#111514' },
  },
} as const;

export type Site = typeof SITE;
