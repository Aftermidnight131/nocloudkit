import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

/** Regler i Cloudflares _headers-format: en URL-linje efterfulgt af indrykkede "Navn: værdi"-linjer. */
function parseHeaders(text: string): Map<string, string[]> {
  const rules = new Map<string, string[]>();
  let current: string[] | null = null;
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim() || line.trimStart().startsWith('#')) continue;
    if (/^\s/.test(line)) current?.push(line.trim());
    else rules.set(line.trim(), (current = []));
  }
  return rules;
}

describe('hosting (Cloudflare Pages)', () => {
  it('testadresserne på pages.dev får altid noindex – også forhåndsvisninger', () => {
    const rules = parseHeaders(readFileSync('public/_headers', 'utf8'));
    expect(rules.get('https://:project.pages.dev/*')).toEqual(['X-Robots-Tag: noindex']);
    expect(rules.get('https://:version.:project.pages.dev/*')).toEqual(['X-Robots-Tag: noindex']);
    // Ingen andre regler endnu: sikkerhedsheadere slås først til efter test og godkendelse (besked 014).
    expect([...rules.keys()]).toHaveLength(2);
  });

  it('Node-versionen til Cloudflare er den samme som i CI', () => {
    const nodeVersion = readFileSync('.node-version', 'utf8').trim();
    const workflow = readFileSync('.github/workflows/test.yml', 'utf8');
    expect(workflow).toContain(`node-version: ${nodeVersion}`);
  });
});
