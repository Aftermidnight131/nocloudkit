// Laver PNG-ikoner og favicon.ico ud fra public/icons/icon.svg med Playwrights Chromium.
// Kør: node scripts/make-icons.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const svg = readFileSync('public/icons/icon.svg', 'utf8');
const dataUrl = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;

const browser = await chromium.launch();
const page = await browser.newPage();

/** padding: andel af kanten, der holdes fri (til maskable-ikon), bg: baggrundsfarve. */
async function render(size, { padding = 0, bg = null, radius = true } = {}) {
  return page.evaluate(
    async ({ dataUrl, size, padding, bg, radius }) => {
      const img = new Image();
      img.src = dataUrl;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = c.height = size;
      const ctx = c.getContext('2d');
      if (bg) {
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, size, size);
      }
      const inset = Math.round(size * padding);
      if (!radius) {
        // Maskable: tegn uden afrundede hjørner ved at klippe den grønne baggrund ud fuldt.
        ctx.fillStyle = '#0b6b4e';
        ctx.fillRect(0, 0, size, size);
      }
      ctx.drawImage(img, inset, inset, size - 2 * inset, size - 2 * inset);
      return c.toDataURL('image/png').split(',')[1];
    },
    { dataUrl, size, padding, bg, radius },
  );
}

const out = (name, b64) => writeFileSync(`public/${name}`, Buffer.from(b64, 'base64'));

out('icons/icon-192.png', await render(192));
out('icons/icon-512.png', await render(512));
out('icons/icon-maskable-512.png', await render(512, { padding: 0.12, radius: false }));
out('icons/apple-touch-icon.png', await render(180, { bg: '#0b6b4e', radius: false }));

// favicon.ico med 16, 32 og 48 px som PNG-billeder.
const sizes = [16, 32, 48];
const pngs = [];
for (const s of sizes) pngs.push(Buffer.from(await render(s), 'base64'));
const header = Buffer.alloc(6 + 16 * sizes.length);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
sizes.forEach((s, i) => {
  const e = 6 + 16 * i;
  header.writeUInt8(s, e);
  header.writeUInt8(s, e + 1);
  header.writeUInt8(0, e + 2);
  header.writeUInt8(0, e + 3);
  header.writeUInt16LE(1, e + 4);
  header.writeUInt16LE(32, e + 6);
  header.writeUInt32LE(pngs[i].length, e + 8);
  header.writeUInt32LE(offset, e + 12);
  offset += pngs[i].length;
});
writeFileSync('public/favicon.ico', Buffer.concat([header, ...pngs]));

await browser.close();
console.log('Ikoner skrevet til public/');
