import { describe, expect, it } from 'vitest';
import { cleanBase64, dataUri, decodeClean, encodeBytes, encodeText, guessDirection, sniffType, utf8OrNull } from '../../src/lib/devkit/base64';

const decodeText = (b64: string) => {
  const c = cleanBase64(b64);
  if (!c.ok) throw new Error(c.error.code);
  return utf8OrNull(decodeClean(c.value.data));
};

describe('Base64', () => {
  it('UTF-8 rundtur med æøå og emoji', () => {
    for (const s of ['', 'a', 'ab', 'abc', 'Hej æøå ÆØÅ', '🙂👍🏽 – “citat”', '\u0000ÿ'.repeat(3)]) {
      const b = encodeText(s);
      expect(b).toBe(Buffer.from(s, 'utf8').toString('base64'));
      if (s) expect(decodeText(b)).toBe(s);
    }
  });

  it('Base64URL uden fyld, og begge alfabeter afkodes', () => {
    const bytes = new Uint8Array([0xfb, 0xff, 0xbf, 0xfe]);
    expect(encodeBytes(bytes)).toBe('+/+//g==');
    expect(encodeBytes(bytes, { url: true })).toBe('-_-__g');
    const c = cleanBase64('-_-__g');
    expect(c.ok && c.value.variant).toBe('url');
    expect(c.ok && [...decodeClean(c.value.data)]).toEqual([...bytes]);
  });

  it('linjeskift ved 76 tegn og afkodning med linjeskift og mellemrum omkring', () => {
    const s = 'x'.repeat(200);
    const wrapped = encodeText(s, { wrap: true });
    expect(wrapped.split('\n').every((l) => l.length <= 76)).toBe(true);
    expect(wrapped.split('\n')[0]).toHaveLength(76);
    expect(decodeText(`  ${wrapped.replace(/\n/g, '\r\n')}\n`)).toBe(s);
  });

  it('store data i bidder giver samme resultat som Buffer', () => {
    const bytes = new Uint8Array(1_000_003).map((_, i) => (i * 7919) % 256);
    const b = encodeBytes(bytes);
    expect(b).toBe(Buffer.from(bytes).toString('base64'));
    const c = cleanBase64(b);
    expect(c.ok && decodeClean(c.value.data).length).toBe(bytes.length);
    expect(c.ok && Buffer.from(decodeClean(c.value.data)).equals(Buffer.from(bytes))).toBe(true);
  });

  it('ugyldige tegn, fyld og længde giver fejl med position', () => {
    expect(cleanBase64('SGVq\nbWVk*ZGln')).toMatchObject({ ok: false, error: { code: 'char', line: 2, column: 5, found: '*' } });
    expect(cleanBase64('SGVqæ')).toMatchObject({ ok: false, error: { code: 'char', column: 5, found: 'æ' } });
    expect(cleanBase64('SGU=SGU=')).toMatchObject({ ok: false, error: { code: 'padding', column: 5 } });
    expect(cleanBase64('SGVsb')).toMatchObject({ ok: false, error: { code: 'length' } });
    expect(cleanBase64('SGV===')).toMatchObject({ ok: false, error: { code: 'padding' } });
    expect(cleanBase64('ab+c-d')).toMatchObject({ ok: false, error: { code: 'char', found: '-' } });
    expect(cleanBase64('   ')).toMatchObject({ ok: false, error: { code: 'empty' } });
  });

  it('data:-URI: præfikset fjernes og MIME-typen huskes', () => {
    const c = cleanBase64('data:image/png;base64,iVBORw0KGgo=');
    expect(c.ok && c.value.mime).toBe('image/png');
    expect(dataUri('text/plain', 'SGVq\nZGln')).toBe('data:text/plain;base64,SGVqZGln');
  });

  it('gætter retningen', () => {
    expect(guessDirection('Hej med dig')).toBe('encode');
    expect(guessDirection('test')).toBe('encode');
    expect(guessDirection('Hello')).toBe('encode');
    expect(guessDirection(encodeText('Hej med dig – æøå'))).toBe('decode');
    expect(guessDirection(encodeText('{"a":1}', { url: true }))).toBe('decode');
    expect(guessDirection('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==')).toBe('decode');
    expect(guessDirection('data:text/plain;base64,SGVq')).toBe('decode');
    expect(guessDirection(encodeText('a'.repeat(5000) + 'ø'))).toBe('decode');
  });

  it('gætter filtypen', () => {
    const png = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB', 'base64'));
    expect(sniffType(png)).toMatchObject({ mime: 'image/png', ext: 'png', image: true });
    expect(sniffType(new TextEncoder().encode('%PDF-1.7'))).toMatchObject({ ext: 'pdf' });
    expect(sniffType(new TextEncoder().encode('<?xml version="1.0"?>\n<svg xmlns="x">'))).toMatchObject({ ext: 'svg', image: true });
    expect(sniffType(new TextEncoder().encode('{"a": 1}'))).toMatchObject({ ext: 'json' });
    expect(sniffType(new TextEncoder().encode('hej'))).toMatchObject({ ext: 'txt' });
    expect(sniffType(new Uint8Array([0xde, 0xad, 0xbe, 0xef, 0xff]))).toMatchObject({ ext: 'bin' });
    expect(sniffType(new Uint8Array([0xde, 0xad]), 'image/webp')).toMatchObject({ ext: 'webp', image: true });
  });
});
