import { describe, expect, it } from 'vitest';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildCsp, inlineHashes, writeHeaders } from '../../scripts/csp.mjs';

const hash = (s: string) => `'sha256-${createHash('sha256').update(s, 'utf8').digest('base64')}'`;

describe('CSP-generator', () => {
  it('hasher inline-scripts og -styles, men ikke JSON-LD eller eksterne scripts', () => {
    const dist = mkdtempSync(join(tmpdir(), 'csp-'));
    mkdirSync(join(dist, 'da'));
    writeFileSync(
      join(dist, 'da', 'index.html'),
      '<style>a{}</style><script>go()</script><script type="module" src="/x.js"></script><script type="application/ld+json">{"a":1}</script>',
    );
    writeFileSync(join(dist, 'index.html'), '<script>go()</script>');
    expect(inlineHashes(dist)).toEqual({ scripts: [hash('go()')], styles: [hash('a{}')] });
  });

  it('politikken er streng: ingen unsafe-inline for scripts, ingen eval, ingen framing', () => {
    const csp = buildCsp({ scripts: ["'sha256-x'"], styles: ["'sha256-y'"] });
    expect(csp).toContain("script-src 'self' 'sha256-x' https://static.cloudflareinsights.com");
    expect(csp).toContain("style-src-elem 'self' 'sha256-y'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).not.toMatch(/script-src[^;]*unsafe/);
    expect(csp).not.toContain('unsafe-eval');
  });

  it('dist/_headers beholder noindex-reglerne og får /* med CSP og sikkerhedsheadere', () => {
    const dist = mkdtempSync(join(tmpdir(), 'csp-'));
    writeFileSync(join(dist, '_headers'), readFileSync('public/_headers', 'utf8'));
    writeFileSync(join(dist, 'index.html'), '<p>hej</p>');
    writeHeaders(dist);
    const out = readFileSync(join(dist, '_headers'), 'utf8');
    expect(out.startsWith(readFileSync('public/_headers', 'utf8').trimEnd())).toBe(true);
    expect(out).toMatch(/\n\/\*\n {2}Content-Security-Policy: default-src 'self';/);
    expect(out).toContain('  X-Content-Type-Options: nosniff');
    expect(() => writeHeaders(dist)).toThrow();
  });
});
