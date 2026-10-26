// Statisk server til e2e: serverer dist/ som Cloudflare Pages, inkl. headerne fra dist/_headers (CSP m.m.),
// så hele e2e-suiten kører med CSP håndhævet. `astro preview` sender ikke _headers.
// Brug: node e2e/serve.mjs <port> [mappe]   (standard: dist; dist-test er testbyggeriet med testkroge)
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';

const port = Number(process.argv[2] ?? 4324);
const DIST = resolve(process.cwd(), process.argv[3] ?? 'dist');
if (!existsSync(join(DIST, '_headers'))) {
  console.error(`${DIST} findes ikke eller er ikke bygget. Kør npm run build (dist) og npm run build:test (dist-test).`);
  process.exit(1);
}

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
};

/** Regler fra _headers med sti-mønstre (`/*`). Regler for bestemte værter (pages.dev) gælder ikke på localhost. */
function readRules() {
  const rules = [];
  let current = null;
  for (const line of readFileSync(join(DIST, '_headers'), 'utf8').split(/\r?\n/)) {
    if (!line.trim() || line.trimStart().startsWith('#')) continue;
    if (/^\s/.test(line)) {
      const i = line.indexOf(':');
      current?.headers.push([line.slice(0, i).trim(), line.slice(i + 1).trim()]);
    } else {
      current = { pattern: line.trim(), headers: [] };
      rules.push(current);
    }
  }
  return rules
    .filter((r) => r.pattern.startsWith('/'))
    .map((r) => ({ re: new RegExp(`^${r.pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`), headers: r.headers }));
}

const rules = readRules();

function send(res, status, file, path) {
  for (const rule of rules) if (rule.re.test(path)) for (const [k, v] of rule.headers) res.setHeader(k, v);
  res.writeHead(status, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' });
  res.end(readFileSync(file));
}

createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
  const target = normalize(join(DIST, path));
  if (target !== DIST && !target.startsWith(DIST + sep)) {
    res.writeHead(400).end();
    return;
  }
  if (existsSync(target) && statSync(target).isFile()) return send(res, 200, target, path);
  // Mapper serveres som /sti/index.html; uden afsluttende skråstreg omdirigeres som hos Cloudflare.
  if (existsSync(join(target, 'index.html'))) {
    if (!path.endsWith('/')) {
      res.writeHead(308, { Location: `${path}/` }).end();
      return;
    }
    return send(res, 200, join(target, 'index.html'), path);
  }
  send(res, 404, join(DIST, '404.html'), path);
}).listen(port, () => console.log(`e2e-server på http://localhost:${port}`));
