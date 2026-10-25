// Gennemgår alle installerede pakker og lister dem, hvis license-felt ikke er MIT, Apache-2.0, BSD eller ISC.
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const ALLOWED = /^(MIT|Apache-2\.0|ISC|BSD-[23]-Clause|0BSD|BSD)$/;
const root = join(process.cwd(), 'node_modules');
const seen = new Map();

function licenseOf(pkg) {
  const l = pkg.license ?? pkg.licenses;
  if (!l) return null;
  if (typeof l === 'string') return l;
  if (Array.isArray(l)) return l.map((x) => x.type ?? x).join(' OR ');
  return l.type ?? JSON.stringify(l);
}

function isAllowed(expr) {
  if (!expr) return false;
  const clean = expr.replace(/[()]/g, '').trim();
  if (clean.includes(' OR ')) return clean.split(' OR ').some((p) => ALLOWED.test(p.trim()));
  if (clean.includes(' AND ')) return clean.split(' AND ').every((p) => ALLOWED.test(p.trim()));
  return ALLOWED.test(clean);
}

function walk(dir) {
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir)) {
    if (name.startsWith('.')) continue;
    const p = join(dir, name);
    if (name.startsWith('@')) { walk(p); continue; }
    const pj = join(p, 'package.json');
    if (existsSync(pj)) {
      try {
        const pkg = JSON.parse(readFileSync(pj, 'utf8'));
        if (pkg.name) seen.set(`${pkg.name}@${pkg.version}`, licenseOf(pkg));
      } catch {}
    }
    walk(join(p, 'node_modules'));
  }
}

walk(root);
const bad = [...seen].filter(([, l]) => !isAllowed(l)).sort();
console.log(`${seen.size} pakker gennemgået.`);
for (const [id, l] of bad) console.log(`  ${id}: license = ${JSON.stringify(l)}`);
process.exitCode = bad.length ? 1 : 0;
