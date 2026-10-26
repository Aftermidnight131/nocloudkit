// Samler hele projektets kode og dokumenter i én tekstfil, som kan uploades til Gemini.
// Kør fra projektmappen:  node scripts/gemini-pakke.mjs
// Resultat: gemini-pakke/nocloudkit-kode.txt
import { readdirSync, readFileSync, statSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join, relative, extname } from 'node:path';

const root = process.cwd();
const SKIP_DIRS = new Set(['node_modules', 'dist', 'dist-test', '.git', '.astro', 'test-results', 'playwright-report', 'gemini-pakke', '.claude']);
const SKIP_FILES = new Set(['package-lock.json']);
const TEXT_EXT = new Set(['.ts', '.mts', '.js', '.mjs', '.astro', '.json', '.css', '.md', '.svg', '.html', '.txt', '.webmanifest']);

const files = [];
function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) {
      if (!SKIP_DIRS.has(name)) walk(p);
    } else if (!SKIP_FILES.has(name) && TEXT_EXT.has(extname(name).toLowerCase()) && st.size < 200_000) {
      files.push(p);
    }
  }
}
walk(root);
files.sort();

const rel = (p) => relative(root, p).replace(/\\/g, '/');
let out = `NoCloudKit – samlet kode til gennemgang\nGenereret: ${new Date().toISOString()}\nAntal filer: ${files.length}\n\nFiler:\n`;
out += files.map((f) => `- ${rel(f)}`).join('\n') + '\n\n';
for (const f of files) {
  out += `\n===== FIL: ${rel(f)} =====\n`;
  out += readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
  out += '\n';
}

const outDir = join(root, 'gemini-pakke');
if (!existsSync(outDir)) mkdirSync(outDir);
const target = join(outDir, 'nocloudkit-kode.txt');
writeFileSync(target, out, 'utf8');
console.log(`Skrev ${files.length} filer (${Math.round(out.length / 1024)} KB) til ${rel(target)}`);
