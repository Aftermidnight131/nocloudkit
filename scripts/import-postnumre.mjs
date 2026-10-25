// Laver src/data/postnumre.ts ud fra Klimadatastyrelsens officielle postnummerdata (DAGI, CC BY 4.0).
// Kør: node scripts/import-postnumre.mjs <fil> "<kilde og dato>"
// <fil> kan være GeoJSON (feature-egenskaben "postnummer" eller "nr") eller CSV med en kolonne, der hedder "postnummer" eller "nr".
import { readFileSync, writeFileSync } from 'node:fs';

const [file, source] = process.argv.slice(2);
if (!file || !source) {
  console.error('Brug: node scripts/import-postnumre.mjs <fil> "<kilde og dato>"');
  process.exit(1);
}

const text = readFileSync(file, 'utf8').replace(/^﻿/, '');
const codes = new Set();

if (text.trimStart().startsWith('{')) {
  const geo = JSON.parse(text);
  for (const f of geo.features ?? []) {
    const p = f.properties ?? {};
    const v = String(p.postnummer ?? p.nr ?? p.postnr ?? '').trim();
    if (/^\d{4}$/.test(v)) codes.add(v);
  }
} else {
  const lines = text.split(/\r?\n/).filter(Boolean);
  const sep = (lines[0].match(/;/g) ?? []).length >= (lines[0].match(/,/g) ?? []).length ? ';' : ',';
  const head = lines[0].split(sep).map((h) => h.replace(/"/g, '').trim().toLowerCase());
  const col = head.findIndex((h) => h === 'postnummer' || h === 'nr' || h === 'postnr');
  if (col < 0) throw new Error(`Fandt ingen kolonne "postnummer" eller "nr" i ${head.join(', ')}`);
  for (const line of lines.slice(1)) {
    const v = (line.split(sep)[col] ?? '').replace(/"/g, '').trim();
    if (/^\d{4}$/.test(v)) codes.add(v);
  }
}

if (codes.size < 500) throw new Error(`Kun ${codes.size} postnumre fundet – er det den rigtige fil?`);
const sorted = [...codes].sort();
const out = `// Danske postnumre fra Klimadatastyrelsen (DAGI, CC BY 4.0). Filen genereres af scripts/import-postnumre.mjs.
// Tom liste = postnummertjekket i CSV-renseren er skjult.
export const POSTNUMRE_SOURCE = ${JSON.stringify(source)};
export const POSTNUMRE: readonly string[] = ${JSON.stringify(sorted)};
`;
writeFileSync('src/data/postnumre.ts', out);
console.log(`Skrev ${sorted.length} postnumre til src/data/postnumre.ts`);
