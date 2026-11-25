import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { SITE } from '../../src/config/site';

/** Alle filer under `dir` (rekursivt). */
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? files(p) : [p];
  });
}

describe('domænet står kun ét sted', () => {
  it('ingen kildefil ud over src/config/site.ts nævner domænet (hverken pladsholder, .dk eller .com)', () => {
    const host = new URL(SITE.url).hostname.replace(/\./g, '\\.');
    // Testdata i e2e/ og tests/ må gerne bruge pladsholderen som indhold i en QR-kode.
    const pattern = new RegExp(`${host}|offsky\\.(dk|app|com)`, 'i');
    const sources = [...files('src'), ...files('public'), ...files('scripts'), 'astro.config.ts'].filter(
      (f) => !/\.(png|ico|jpg)$/.test(f) && f.replace(/\\/g, '/') !== 'src/config/site.ts',
    );
    const hits = sources.filter((f) => pattern.test(readFileSync(f, 'utf8')));
    expect(hits).toEqual([]);
  });

  it('e-mailadressen hører til samme domæne som SITE.url', () => {
    expect(SITE.email.split('@')[1]).toBe(new URL(SITE.url).hostname);
  });
});
