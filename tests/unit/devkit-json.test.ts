import { describe, expect, it } from 'vitest';
import {
  findJwtInTree,
  formatJson,
  looksLikeJwt,
  parseJsonTree,
  positionAt,
  repairJson,
  unwrapJsonString,
  validateJson,
} from '../../src/lib/devkit/json';

const err = (text: string) => validateJson(text);

describe('JSON: formatering', () => {
  it('formaterer med 2, 4 og tab og minificerer', () => {
    const src = '{"a":1,"b":[true,null,{"c":"x"}],"d":{},"e":[]}';
    const two = formatJson(src, { indent: 2 });
    expect(two.ok && two.output).toBe(JSON.stringify(JSON.parse(src), null, 2));
    const four = formatJson(src, { indent: 4 });
    expect(four.ok && four.output).toBe(JSON.stringify(JSON.parse(src), null, 4));
    const tab = formatJson(src, { indent: 'tab' });
    expect(tab.ok && tab.output).toBe(JSON.stringify(JSON.parse(src), null, '\t'));
    const min = formatJson(JSON.stringify(JSON.parse(src), null, 2), { indent: 'min' });
    expect(min.ok && min.output).toBe(src);
  });

  it('bevarer escapes og unicode uændret', () => {
    const src = '{"æøå":"\\u00e6\\n\\"🙂\\"","emoji":"🙂","sti":"a\\/b"}';
    const r = formatJson(src, { indent: 'min' });
    expect(r.ok && r.output).toBe(src);
    expect(JSON.parse((r as { output: string }).output)).toEqual(JSON.parse(src));
  });

  it('sorterer nøgler rekursivt (også inde i lister) uden at ændre værdier', () => {
    const src = '{"b":1,"a":{"z":[{"y":2,"x":1}],"c":3},"A":0}';
    const r = formatJson(src, { indent: 'min', sortKeys: true });
    expect(r.ok && r.output).toBe('{"A":0,"a":{"c":3,"z":[{"x":1,"y":2}]},"b":1}');
  });

  it('store tal: advarer og bevarer tallet tegn for tegn', () => {
    const src = '{"id":12345678901234567890,"ok":9007199254740991,"neg":-9007199254740993,"f":1.5e300}';
    const r = formatJson(src, { indent: 2 });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.output).toContain('12345678901234567890');
    expect(r.output).toContain('-9007199254740993');
    expect(r.stats.bigNumberCount).toBe(2);
    expect(r.stats.bigNumbers.map((b) => b.raw)).toEqual(['12345678901234567890', '-9007199254740993']);
    expect(r.stats.bigNumbers[0]).toMatchObject({ line: 1, column: 7 });
  });

  it('BOM i starten ignoreres; dybde og linjer tælles', () => {
    const r = formatJson('﻿[[[1]]]', { indent: 2 });
    expect(r.ok && r.stats.depth).toBe(3);
    expect(r.ok && r.stats.lines).toBe(7);
  });

  it('meget dyb indlejring giver ikke stack overflow', () => {
    const deep = '['.repeat(100_000) + ']'.repeat(100_000);
    expect(formatJson(deep, { indent: 'min' }).ok).toBe(true);
    expect(formatJson(deep, { indent: 'min', sortKeys: true }).ok).toBe(true);
  });
});

describe('JSON: fejl med linje, kolonne og forklaring', () => {
  it('efterstillet komma i objekt og liste peger på kommaet', () => {
    expect(err('{\n  "a": 1,\n}')).toMatchObject({ code: 'trailingComma', line: 2, column: 9 });
    expect(err('[1, 2, ]')).toMatchObject({ code: 'trailingComma', line: 1, column: 6 });
  });

  it('enkelt-anførselstegn, kommentarer og nøgler uden anførselstegn', () => {
    expect(err("{'a': 1}")).toMatchObject({ code: 'singleQuote', line: 1, column: 2 });
    expect(err('{"a": \'x\'}')).toMatchObject({ code: 'singleQuote', column: 7 });
    expect(err('{\n  // note\n  "a": 1\n}')).toMatchObject({ code: 'comment', line: 2, column: 3 });
    expect(err('{"a": 1 /* x */}')).toMatchObject({ code: 'comment', column: 9 });
    expect(err('{a: 1}')).toMatchObject({ code: 'unquotedKey', found: 'a' });
  });

  it('andre fejl', () => {
    expect(err('')).toMatchObject({ code: 'empty' });
    expect(err('{"a": 1')).toMatchObject({ code: 'unexpectedEnd' });
    expect(err('{"a" 1}')).toMatchObject({ code: 'expectedColon', column: 6 });
    expect(err('{"a": 1 "b": 2}')).toMatchObject({ code: 'expectedComma', column: 9 });
    expect(err('[01]')).toMatchObject({ code: 'badNumber' });
    expect(err('[1.]')).toMatchObject({ code: 'badNumber' });
    expect(err('["\\x"]')).toMatchObject({ code: 'badEscape', found: '\\x' });
    expect(err('["a\nb"]')).toMatchObject({ code: 'controlChar', found: '\\n' });
    expect(err('{} {}')).toMatchObject({ code: 'extraData', column: 4 });
    expect(err('[NaN]')).toMatchObject({ code: 'unexpectedChar', found: 'NaN' });
    expect(err('[undefined]')).toMatchObject({ code: 'unexpectedChar', found: 'undefined' });
    expect(err('[truex]')).toMatchObject({ code: 'unexpectedChar' });
    expect(err('{"a":}')).toMatchObject({ code: 'unexpectedChar', found: '}' });
  });

  it('kolonnen tæller emoji som ét tegn, og uddraget viser linjen med fejlpladsen', () => {
    const e = err('{"🙂": 1,}')!;
    expect(e).toMatchObject({ code: 'trailingComma', column: 8 });
    expect(e.snippet).toBe('{"🙂": 1,}');
    expect([...e.snippet][e.caret]).toBe(',');
    const long = `{"a": "${'x'.repeat(200)}" "b": 1}`;
    const e2 = err(long)!;
    expect(e2.snippet.length).toBeLessThan(90);
    expect([...e2.snippet][e2.caret]).toBe('"');
  });

  it('positionAt', () => {
    expect(positionAt('ab\ncd\nef', 7)).toEqual({ line: 3, column: 2 });
  });
});

describe('JSON: ret automatisk', () => {
  it('retter kommentarer, enkelt-anførselstegn og efterstillede kommaer og tæller dem', () => {
    const src = "{\n  // kommentar\n  'navn': 'O\\'Brien \"x\"', /* inline */\n  \"liste\": [1, 2,],\n}";
    const { text, changes } = repairJson(src);
    expect(changes).toEqual({ comments: 2, singleQuotes: 2, trailingCommas: 2 });
    expect(JSON.parse(text)).toEqual({ navn: 'O\'Brien "x"', liste: [1, 2] });
  });

  it('rører ikke strenge med // eller komma i', () => {
    const src = '{"url": "https://x.dk/a,]", "b": 1}';
    expect(repairJson(src)).toEqual({ text: src, changes: { comments: 0, singleQuotes: 0, trailingCommas: 0 } });
  });
});

describe('JSON: genkendelse', () => {
  it('JSON pakket ind i en streng', () => {
    expect(unwrapJsonString('"{\\"a\\":1}"')).toBe('{"a":1}');
    expect(unwrapJsonString('"hej"')).toBeNull();
    expect(unwrapJsonString('{"a":1}')).toBeNull();
  });

  it('JWT i et felt og som hele indtastningen', () => {
    const jwt = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.c2lnbmF0dXJl';
    const r = parseJsonTree(JSON.stringify({ data: { access_token: jwt } }));
    expect(r.ok && findJwtInTree(r.tree)).toEqual({ path: 'data.access_token' });
    expect(looksLikeJwt(` ${jwt}\n`)).toBe(true);
    expect(looksLikeJwt('{"a":1}')).toBe(false);
  });
});
