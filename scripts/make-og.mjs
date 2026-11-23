// Laver Open Graph-billeder (1200 × 630) til delinger på sociale medier med Playwrights Chromium.
// Ét til sitet og ét pr. værktøj, på dansk og engelsk: public/og/<id>-<sprog>.png. Teksterne kommer fra sprogfilerne.
// Kør: node scripts/make-og.mjs (efter ændringer i navne eller korte beskrivelser).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const LANGS = ['da', 'en'];
const DEVKIT = ['json', 'base64', 'jwt', 'hash', 'uuid', 'unix-time'];
const TOOL_IDS = ['qr', 'vcard', 'barcode', 'favicon', 'csv', 'signature', 'invoice', 'wheel', 'random-number', 'teams', 'timer', 'dice', 'bingo', 'word-bingo', 'json', 'base64', 'jwt', 'hash', 'uuid', 'unix-time'];
const icon = readFileSync('public/icons/icon.svg', 'utf8');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function card({ title, subtitle, badge, site }) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    * { box-sizing: border-box; margin: 0; }
    body { width: 1200px; height: 630px; font-family: 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      background: #f3f7f5; color: #10221b; display: flex; }
    .bar { width: 28px; background: #0b6b4e; }
    .main { flex: 1; padding: 72px 88px; display: flex; flex-direction: column; }
    .brand { display: flex; align-items: center; gap: 22px; font-size: 40px; font-weight: 700; }
    .brand svg { width: 76px; height: 76px; }
    h1 { margin-top: auto; padding-top: 40px; font-size: 76px; line-height: 1.08; letter-spacing: -1px; max-width: 980px; }
    p { margin-top: 24px; font-size: 36px; line-height: 1.3; color: #3b4f47; max-width: 960px; }
    .badge { margin-top: 44px; align-self: flex-start; font-size: 28px; font-weight: 600; color: #0b6b4e;
      background: #dcefe6; border-radius: 999px; padding: 12px 28px; }
  </style></head><body><div class="bar"></div><div class="main">
    <div class="brand">${icon}<span>${esc(site)}</span></div>
    <h1>${esc(title)}</h1>
    <p>${esc(subtitle)}</p>
    <div class="badge">${esc(badge)}</div>
  </div></body></html>`;
}

mkdirSync('public/og', { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const lang of LANGS) {
  const dict = JSON.parse(readFileSync(`src/i18n/${lang}.json`, 'utf8'));
  const site = 'NoCloudKit';
  const badge = dict.common.localBadge;
  const cards = [
    { id: 'site', title: dict.home.h1, subtitle: dict.home.lead },
    // DevKit lover mere end "intet uploades": det indsatte forlader ikke browseren.
    ...TOOL_IDS.map((id) => ({ id, title: dict.tools[id].name, subtitle: dict.tools[id].short, ...(DEVKIT.includes(id) ? { subtitle: dict.suites.devkit.h1, badge: dict.devkit.badge } : {}) })),
  ];
  for (const c of cards) {
    await page.setContent(card({ badge, ...c, site }));
    writeFileSync(`public/og/${c.id}-${lang}.png`, await page.screenshot({ type: 'png' }));
    console.log(`public/og/${c.id}-${lang}.png`);
  }
}
await browser.close();
