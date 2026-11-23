// Base64 og Base64URL (DevKit): korrekt UTF-8, fejl med position, gæt af retning og filtype.

export interface EncodeOptions {
  /** Base64URL: - og _ i stedet for + og /, uden =. */
  url?: boolean;
  /** Linjeskift efter hvert 76. tegn (MIME). */
  wrap?: boolean;
}

export type Base64ErrorCode = 'char' | 'padding' | 'length' | 'empty';

export interface Base64Error {
  code: Base64ErrorCode;
  /** Position i den oprindelige tekst (0-baseret), linje og kolonne (1-baseret). */
  offset: number;
  line: number;
  column: number;
  found?: string;
}

export interface Base64Clean {
  /** Kun Base64-tegn (standardalfabet, med =). */
  data: string;
  variant: 'standard' | 'url';
  /** MIME-type fra et data:-præfiks, hvis der var et. */
  mime: string | null;
}

// Bidder af 3 byte → 4 tegn, så bidderne kan sættes sammen uden fyld i midten.
const CHUNK_BYTES = 3 * 8192;

export function encodeBytes(bytes: Uint8Array, opts: EncodeOptions = {}, onProgress?: (fraction: number) => void): string {
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += CHUNK_BYTES) {
    if (onProgress && (i / CHUNK_BYTES) % 64 === 0) onProgress(i / bytes.length);
    const sub = bytes.subarray(i, i + CHUNK_BYTES);
    let bin = '';
    for (let j = 0; j < sub.length; j += 4096) bin += String.fromCharCode.apply(null, sub.subarray(j, j + 4096) as unknown as number[]);
    parts.push(btoa(bin));
  }
  let out = parts.join('');
  if (opts.url) out = out.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  if (opts.wrap) out = wrapLines(out, 76);
  return out;
}

export function encodeText(text: string, opts: EncodeOptions = {}): string {
  return encodeBytes(new TextEncoder().encode(text), opts);
}

function wrapLines(s: string, width: number): string {
  const lines: string[] = [];
  for (let i = 0; i < s.length; i += width) lines.push(s.slice(i, i + width));
  return lines.join('\n');
}

const DATA_URI_RE = /^data:([\w.+-]+\/[\w.+-]+)?((?:;[\w-]+=[^;,]*)*)(;base64)?,/i;

/**
 * Renser og validerer Base64 (begge alfabeter, med eller uden fyld og linjeskift, evt. data:-URI).
 * Mellemrum og linjeskift ignoreres; alt andet uden for alfabetet giver en fejl med position.
 */
export function cleanBase64(text: string): { ok: true; value: Base64Clean } | { ok: false; error: Base64Error } {
  let start = 0;
  let mime: string | null = null;
  const lead = /^\s*/.exec(text)![0].length;
  const m = DATA_URI_RE.exec(text.slice(lead));
  if (m) {
    mime = m[1]?.toLowerCase() ?? 'text/plain';
    start = lead + m[0].length;
  }
  let data = '';
  let std = false;
  let url = false;
  let padStart = -1;
  let pads = 0;
  const parts: string[] = [];
  let runStart = start;
  const err = (offset: number, code: Base64ErrorCode, found?: string) => ({ ok: false as const, error: { code, offset, ...lineCol(text, offset), found } });
  for (let i = start; i < text.length; i++) {
    const c = text.charCodeAt(i);
    // A-Z a-z 0-9
    if ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57)) {
      if (padStart !== -1) return err(i, 'padding', text[i]);
      continue;
    }
    if (c === 43 || c === 47) {
      std = true;
      if (padStart !== -1) return err(i, 'padding', text[i]);
      continue;
    }
    if (c === 45 || c === 95) {
      url = true;
      if (padStart !== -1) return err(i, 'padding', text[i]);
      continue;
    }
    if (c === 61) {
      if (padStart === -1) padStart = i;
      pads++;
      if (pads > 2) return err(i, 'padding', '=');
      continue;
    }
    if (c === 32 || c === 10 || c === 13 || c === 9) {
      if (i > runStart) parts.push(text.slice(runStart, i));
      runStart = i + 1;
      continue;
    }
    return err(i, 'char', String.fromCodePoint(text.codePointAt(i)!));
  }
  if (runStart < text.length) parts.push(text.slice(runStart));
  data = parts.join('');
  if (!data.replace(/=+$/, '')) return err(start, 'empty');
  if (std && url) {
    // Blandede alfabeter er næsten altid en fejl; peg på det første tegn fra det "forkerte" alfabet.
    const idx = text.slice(start).search(/[-_]/);
    return err(start + idx, 'char', text[start + idx]);
  }
  const body = data.replace(/=+$/, '');
  if (body.length % 4 === 1) return err(text.length, 'length');
  if (pads && (body.length + pads) % 4 !== 0) return err(padStart, 'padding', '=');
  let normal = url ? body.replace(/-/g, '+').replace(/_/g, '/') : body;
  normal += '='.repeat((4 - (normal.length % 4)) % 4);
  return { ok: true, value: { data: normal, variant: url ? 'url' : 'standard', mime } };
}

function lineCol(text: string, offset: number) {
  let line = 1;
  let lineStart = 0;
  for (let i = text.indexOf('\n'); i !== -1 && i < offset; i = text.indexOf('\n', i + 1)) {
    line++;
    lineStart = i + 1;
  }
  let column = 1;
  for (let i = lineStart; i < offset; i++) {
    const c = text.charCodeAt(i);
    if (c < 0xdc00 || c > 0xdfff) column++;
  }
  return { line, column };
}

/** Afkoder renset Base64 (fra `cleanBase64`) til bytes, i bidder. */
export function decodeClean(data: string, onProgress?: (fraction: number) => void): Uint8Array {
  const chunk = 4 * 8192;
  const total = (data.length / 4) * 3 - (data.endsWith('==') ? 2 : data.endsWith('=') ? 1 : 0);
  const out = new Uint8Array(total);
  let pos = 0;
  for (let i = 0; i < data.length; i += chunk) {
    if (onProgress && (i / chunk) % 64 === 0) onProgress(i / data.length);
    const bin = atob(data.slice(i, i + chunk));
    for (let j = 0; j < bin.length; j++) out[pos++] = bin.charCodeAt(j);
  }
  return out;
}

/** UTF-8-tekst, hvis alle bytes er gyldig UTF-8; ellers null. */
export function utf8OrNull(bytes: Uint8Array): string | null {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

/** Andel af tegn, der er almindelig tekst (bogstaver, tal, tegnsætning, mellemrum, linjeskift). */
function printableRatio(s: string): number {
  if (!s) return 0;
  const sample = s.slice(0, 4096);
  let ok = 0;
  let n = 0;
  for (const ch of sample) {
    n++;
    const c = ch.codePointAt(0)!;
    if (c === 9 || c === 10 || c === 13 || (c >= 32 && c !== 127 && !(c >= 0x80 && c < 0xa0))) ok++;
  }
  return ok / n;
}

export interface Sniffed {
  mime: string;
  ext: string;
  image: boolean;
}

const MAGIC: [number[], Sniffed][] = [
  [[0x89, 0x50, 0x4e, 0x47], { mime: 'image/png', ext: 'png', image: true }],
  [[0xff, 0xd8, 0xff], { mime: 'image/jpeg', ext: 'jpg', image: true }],
  [[0x47, 0x49, 0x46, 0x38], { mime: 'image/gif', ext: 'gif', image: true }],
  [[0x25, 0x50, 0x44, 0x46], { mime: 'application/pdf', ext: 'pdf', image: false }],
  [[0x50, 0x4b, 0x03, 0x04], { mime: 'application/zip', ext: 'zip', image: false }],
  [[0x1f, 0x8b], { mime: 'application/gzip', ext: 'gz', image: false }],
  [[0x00, 0x00, 0x01, 0x00], { mime: 'image/x-icon', ext: 'ico', image: true }],
  [[0x42, 0x4d], { mime: 'image/bmp', ext: 'bmp', image: true }],
  [[0x49, 0x44, 0x33], { mime: 'audio/mpeg', ext: 'mp3', image: false }],
  [[0x00, 0x61, 0x73, 0x6d], { mime: 'application/wasm', ext: 'wasm', image: false }],
];

const MIME_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/svg+xml': 'svg',
  'image/x-icon': 'ico',
  'image/vnd.microsoft.icon': 'ico',
  'image/bmp': 'bmp',
  'image/avif': 'avif',
  'application/pdf': 'pdf',
  'application/json': 'json',
  'application/zip': 'zip',
  'application/gzip': 'gz',
  'text/plain': 'txt',
  'text/html': 'html',
  'text/css': 'css',
  'text/csv': 'csv',
  'audio/mpeg': 'mp3',
  'font/woff2': 'woff2',
};

/** Gætter filtypen ud fra de første bytes (og en evt. MIME-type fra data:-URI'en). */
export function sniffType(bytes: Uint8Array, declared: string | null = null): Sniffed {
  for (const [sig, type] of MAGIC) if (sig.every((b, i) => bytes[i] === b)) return type;
  if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && String.fromCharCode(...bytes.subarray(8, 12)) === 'WEBP')
    return { mime: 'image/webp', ext: 'webp', image: true };
  if (String.fromCharCode(...bytes.subarray(4, 12)) === 'ftypavif') return { mime: 'image/avif', ext: 'avif', image: true };
  if (String.fromCharCode(...bytes.subarray(0, 4)) === 'wOF2') return { mime: 'font/woff2', ext: 'woff2', image: false };
  const head = utf8OrNull(bytes.subarray(0, Math.min(bytes.length, 512)).slice()) ?? '';
  if (/^\s*(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*<svg[\s>]/i.test(head)) return { mime: 'image/svg+xml', ext: 'svg', image: true };
  if (declared && MIME_EXT[declared]) return { mime: declared, ext: MIME_EXT[declared], image: declared.startsWith('image/') };
  const text = utf8OrNull(bytes);
  if (text !== null) {
    const t = text.trimStart();
    if ((t.startsWith('{') || t.startsWith('[')) && isJson(t)) return { mime: 'application/json', ext: 'json', image: false };
    if (/^<!doctype html|^<html[\s>]/i.test(t)) return { mime: 'text/html', ext: 'html', image: false };
    return { mime: 'text/plain', ext: 'txt', image: false };
  }
  return { mime: declared ?? 'application/octet-stream', ext: declared ? (MIME_EXT[declared] ?? 'bin') : 'bin', image: false };
}

function isJson(t: string) {
  try {
    JSON.parse(t);
    return true;
  } catch {
    return false;
  }
}

export type Direction = 'encode' | 'decode';

/**
 * Gætter retningen: ligner indtastningen gyldig Base64 (ingen mellemrum inde i linjerne, gyldige tegn, og
 * resultatet er læsbar tekst eller en kendt filtype), afkodes den; ellers kodes den.
 */
export function guessDirection(text: string): Direction {
  const t = text.trim();
  if (t.length < 4) return 'encode';
  if (DATA_URI_RE.test(t)) return 'decode';
  // Mellemrum eller tabulatorer inde i en linje: almindelig tekst.
  if (/[ \t]/.test(t.replace(/[ \t]+$/gm, '').replace(/^[ \t]+/gm, ''))) return 'encode';
  const c = cleanBase64(t);
  if (!c.ok) return 'encode';
  const bytes = decodeClean(c.value.data.slice(0, 4 * 1024));
  const sniff = sniffType(bytes);
  if (sniff.mime !== 'text/plain' && sniff.mime !== 'application/octet-stream') return 'decode';
  const s = utf8OrNull(bytes.length > 3000 ? trimUtf8(bytes) : bytes);
  return s !== null && printableRatio(s) > 0.95 ? 'decode' : 'encode';
}

/** Skærer et udsnit ned, så et afbrudt flerbyte-tegn i slutningen ikke gør hele udsnittet ugyldigt. */
function trimUtf8(bytes: Uint8Array): Uint8Array {
  let end = bytes.length;
  for (let k = 0; k < 4 && end > 0; k++) {
    const b = bytes[end - 1]!;
    if (b < 0x80) break;
    end--;
    if (b >= 0xc0) break;
  }
  return bytes.subarray(0, end);
}

export function dataUri(mime: string, base64: string): string {
  return `data:${mime};base64,${base64.replace(/\s+/g, '')}`;
}
