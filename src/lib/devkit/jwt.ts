// JWT-dekoder (DevKit): find tokenet, dekod header og payload, tidsfelter, følsomme felter og lokal verifikation
// med WebCrypto. Intet sendes nogen steder; nøgler og tokens bliver i hukommelsen.
import { cleanBase64, decodeClean, encodeBytes, utf8OrNull } from './base64';
import { formatJson, type JsonError } from './json';

export type JwtSource = 'raw' | 'bearer' | 'json' | 'text';
export interface Extracted {
  token: string;
  source: JwtSource;
  /** Feltet i JSON, tokenet blev fundet i (fx "data.access_token"). */
  field?: string;
}

const PART = '[A-Za-z0-9_=-]*';
const TOKEN_RE = new RegExp(`eyJ${PART}\\.${PART}\\.${PART}(?:\\.${PART}\\.${PART})?`);
const WHOLE_RE = new RegExp(`^eyJ${PART}\\.${PART}\\.${PART}(?:\\.${PART}\\.${PART})?$`);

/** Finder tokenet i et rå token, en "Bearer …"-linje, et JSON-svar eller anden tekst. */
export function extractToken(input: string): Extracted | null {
  const t = input.trim();
  if (!t) return null;
  if (WHOLE_RE.test(t)) return { token: t, source: 'raw' };
  const bearer = /^(?:authorization\s*:\s*)?bearer\s+(\S+)$/i.exec(t);
  if (bearer) return { token: bearer[1]!, source: 'bearer' };
  if (t.startsWith('{') || t.startsWith('[')) {
    try {
      const found = findInJson(JSON.parse(t) as unknown);
      if (found) return { token: found.token, source: 'json', field: found.path };
    } catch {
      /* ikke JSON: søg i teksten */
    }
  }
  const m = TOKEN_RE.exec(t);
  if (m) return { token: m[0], source: 'text' };
  // Tre dele uden mellemrum, der ikke starter med eyJ: lad dekoderen forklare, hvad der er galt.
  if (/^[^\s.]+\.[^\s.]*\.[^\s.]*$/.test(t)) return { token: t, source: 'raw' };
  return null;
}

function findInJson(root: unknown): { token: string; path: string } | null {
  const todo: [unknown, string][] = [[root, '']];
  for (let q = 0; q < todo.length && q < 5000; q++) {
    const [v, path] = todo[q]!;
    if (typeof v === 'string') {
      const s = v.replace(/^bearer\s+/i, '').trim();
      if (WHOLE_RE.test(s)) return { token: s, path: path || '$' };
    } else if (Array.isArray(v)) v.forEach((x, i) => todo.push([x, `${path}[${i}]`]));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) todo.push([x, path ? `${path}.${k}` : k]);
  }
  return null;
}

export type PartName = 'header' | 'payload' | 'signature';

export type DecodeError =
  | { code: 'parts'; count: number }
  | { code: 'base64'; part: PartName }
  | { code: 'utf8'; part: PartName }
  | { code: 'json'; part: PartName; error: JsonError }
  | { code: 'notObject'; part: PartName };

export interface DecodedPart {
  value: Record<string, unknown>;
  /** Formateret med 2 mellemrum; store tal står, som de stod. */
  pretty: string;
}

export interface DecodedJwt {
  kind: 'jws' | 'jwe';
  header: DecodedPart;
  payload: DecodedPart | null;
  /** Signaturen som Base64URL (tom, hvis der ingen er). */
  signature: string;
  signingInput: string;
  alg: string | null;
}

function decodePart(raw: string, part: PartName): { ok: true; value: DecodedPart } | { ok: false; error: DecodeError } {
  const c = cleanBase64(raw);
  if (!c.ok) return { ok: false, error: { code: 'base64', part } };
  const text = utf8OrNull(decodeClean(c.value.data));
  if (text === null) return { ok: false, error: { code: 'utf8', part } };
  const f = formatJson(text, { indent: 2 });
  if (!f.ok) return { ok: false, error: { code: 'json', part, error: f.error } };
  const value = JSON.parse(text) as unknown;
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { ok: false, error: { code: 'notObject', part } };
  return { ok: true, value: { value: value as Record<string, unknown>, pretty: f.output } };
}

export function decodeJwt(token: string): { ok: true; jwt: DecodedJwt } | { ok: false; error: DecodeError } {
  const parts = token.split('.');
  if (parts.length !== 3 && parts.length !== 5) return { ok: false, error: { code: 'parts', count: parts.length } };
  const header = decodePart(parts[0]!, 'header');
  if (!header.ok) return header;
  const alg = typeof header.value.value.alg === 'string' ? header.value.value.alg : null;
  if (parts.length === 5) {
    // JWE: indholdet er krypteret; kun headeren kan læses.
    return { ok: true, jwt: { kind: 'jwe', header: header.value, payload: null, signature: '', signingInput: '', alg } };
  }
  const payload = decodePart(parts[1]!, 'payload');
  if (!payload.ok) return payload;
  if (parts[2] && !cleanBase64(parts[2]).ok) return { ok: false, error: { code: 'base64', part: 'signature' } };
  return {
    ok: true,
    jwt: { kind: 'jws', header: header.value, payload: payload.value, signature: parts[2]!, signingInput: `${parts[0]}.${parts[1]}`, alg },
  };
}

/** Usikre tokens: `alg: none` eller ingen signatur. De verificeres aldrig som gyldige. */
export function isUnsecured(jwt: DecodedJwt): boolean {
  return jwt.kind === 'jws' && (!jwt.alg || jwt.alg.toLowerCase() === 'none' || !jwt.signature);
}

// ——— Tid ———

export type TimeClaimName = 'exp' | 'nbf' | 'iat';
export interface TimeClaim {
  name: TimeClaimName;
  seconds: number;
  date: Date;
  /** Værdien ligner millisekunder (fejl i tokenet: JWT bruger sekunder). */
  looksLikeMs: boolean;
}

export function timeClaims(payload: Record<string, unknown>): TimeClaim[] {
  const out: TimeClaim[] = [];
  for (const name of ['exp', 'nbf', 'iat'] as const) {
    const v = payload[name];
    if (typeof v !== 'number' || !Number.isFinite(v)) continue;
    out.push({ name, seconds: v, date: new Date(v * 1000), looksLikeMs: v > 1e11 });
  }
  return out;
}

export type TokenStatus =
  | { state: 'valid'; ms: number }
  | { state: 'expired'; ms: number }
  | { state: 'notYet'; ms: number }
  | { state: 'noExp' };

/** Status ud fra exp og nbf. `ms` er tiden til (gyldig, endnu ikke gyldig) eller siden (udløbet). */
export function tokenStatus(payload: Record<string, unknown>, now: number): TokenStatus {
  const nbf = typeof payload.nbf === 'number' ? payload.nbf * 1000 : null;
  const exp = typeof payload.exp === 'number' ? payload.exp * 1000 : null;
  if (nbf !== null && now < nbf) return { state: 'notYet', ms: nbf - now };
  if (exp !== null && now >= exp) return { state: 'expired', ms: now - exp };
  if (exp !== null) return { state: 'valid', ms: exp - now };
  return { state: 'noExp' };
}

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['second', 1000],
  ['minute', 60_000],
  ['hour', 3_600_000],
  ['day', 86_400_000],
  ['month', 30 * 86_400_000],
  ['year', 365 * 86_400_000],
];

/** "om 42 min." / "for 3 dage siden" (positiv `ms` = i fremtiden). */
export function relativeTime(ms: number, lang: string): string {
  const abs = Math.abs(ms);
  let unit: Intl.RelativeTimeFormatUnit = 'second';
  let size = 1000;
  if (abs >= 60_000) [unit, size] = UNITS[1]!;
  if (abs >= 3_600_000) [unit, size] = UNITS[2]!;
  if (abs >= 48 * 3_600_000) [unit, size] = UNITS[3]!;
  if (abs >= 60 * 86_400_000) [unit, size] = UNITS[4]!;
  if (abs >= 2 * 365 * 86_400_000) [unit, size] = UNITS[5]!;
  const value = Math.round(ms / size);
  return new Intl.RelativeTimeFormat(lang, { numeric: 'always', style: unit === 'minute' || unit === 'second' ? 'short' : 'long' }).format(
    value === 0 ? 0 : value,
    unit,
  );
}

/** Dato og klokkeslæt i dansk tid (CET/CEST) eller UTC, med tidszonens forkortelse. */
export function formatClaimDate(date: Date, lang: string, timeZone: 'Europe/Copenhagen' | 'UTC'): string {
  return new Intl.DateTimeFormat(lang === 'da' ? 'da-DK' : 'en-GB', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    timeZone,
    timeZoneName: 'short',
  }).format(date);
}

// ——— Følsomme felter ———

export type SensitiveKind = 'email' | 'cpr' | 'phone' | 'name' | 'address' | 'birthdate';
export interface SensitiveField {
  kind: SensitiveKind;
  path: string;
}

const KEY_RULES: [RegExp, SensitiveKind][] = [
  [/^(e-?mail|mail|email_address|upn|preferred_username)$/i, 'email'],
  [/(cpr|ssn|personnummer|national_?id)/i, 'cpr'],
  [/(phone|tlf|telefon|mobil)/i, 'phone'],
  [/^(name|given_name|family_name|full_name|middle_name|navn|fornavn|efternavn)$/i, 'name'],
  [/(address|adresse|street)/i, 'address'],
  [/(birth|fødsel|foedsel)/i, 'birthdate'],
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

/** CPR-lignende: 10 cifre (evt. med bindestreg), hvor de første seks er en gyldig dato (DDMMÅÅ). */
export function looksLikeCpr(value: string): boolean {
  const m = /^(\d{2})(\d{2})(\d{2})-?\d{4}$/.exec(value.trim());
  if (!m) return false;
  const d = Number(m[1]);
  const mo = Number(m[2]);
  return d >= 1 && d <= 31 && mo >= 1 && mo <= 12;
}

export function sensitiveFields(payload: Record<string, unknown>): SensitiveField[] {
  const out: SensitiveField[] = [];
  const seen = new Set<string>();
  const add = (kind: SensitiveKind, path: string) => {
    const id = `${kind}|${path}`;
    if (!seen.has(id)) {
      seen.add(id);
      out.push({ kind, path });
    }
  };
  const todo: [unknown, string, string][] = [[payload, '', '']];
  for (let q = 0; q < todo.length && q < 2000; q++) {
    const [v, path, key] = todo[q]!;
    if (key) for (const [re, kind] of KEY_RULES) if (re.test(key)) add(kind, path);
    if (typeof v === 'string') {
      if (EMAIL_RE.test(v.trim())) add('email', path);
      if (looksLikeCpr(v)) add('cpr', path);
    } else if (typeof v === 'number' && looksLikeCpr(String(v).padStart(10, '0')) && String(v).length >= 9) add('cpr', path);
    else if (Array.isArray(v)) v.forEach((x, i) => todo.push([x, `${path}[${i}]`, key]));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) todo.push([x, path ? `${path}.${k}` : k, k]);
  }
  return out;
}

// ——— Verifikation ———

export type VerifyErrorCode =
  | 'unsecured'
  | 'jwe'
  | 'unsupportedAlg'
  | 'keyMissing'
  | 'keyFormat'
  | 'privateKey'
  | 'keyType'
  | 'browserUnsupported';

export type VerifyResult =
  | { status: 'valid' | 'invalid'; notes: VerifyNote[] }
  | { status: 'error'; code: VerifyErrorCode; notes: VerifyNote[] };

/** Oplysninger om, hvordan nøglen blev brugt. */
export type VerifyNote = 'privateStripped' | 'fromCertificate' | 'fromJwks' | 'secretBase64';

interface AlgSpec {
  kind: 'hmac' | 'rsa' | 'pss' | 'ec' | 'ed';
  hash?: 'SHA-256' | 'SHA-384' | 'SHA-512';
  curve?: 'P-256' | 'P-384' | 'P-521';
  kty: 'oct' | 'RSA' | 'EC' | 'OKP';
}

export const ALGS: Record<string, AlgSpec> = {
  HS256: { kind: 'hmac', hash: 'SHA-256', kty: 'oct' },
  HS384: { kind: 'hmac', hash: 'SHA-384', kty: 'oct' },
  HS512: { kind: 'hmac', hash: 'SHA-512', kty: 'oct' },
  RS256: { kind: 'rsa', hash: 'SHA-256', kty: 'RSA' },
  RS384: { kind: 'rsa', hash: 'SHA-384', kty: 'RSA' },
  RS512: { kind: 'rsa', hash: 'SHA-512', kty: 'RSA' },
  PS256: { kind: 'pss', hash: 'SHA-256', kty: 'RSA' },
  PS384: { kind: 'pss', hash: 'SHA-384', kty: 'RSA' },
  PS512: { kind: 'pss', hash: 'SHA-512', kty: 'RSA' },
  ES256: { kind: 'ec', hash: 'SHA-256', curve: 'P-256', kty: 'EC' },
  ES384: { kind: 'ec', hash: 'SHA-384', curve: 'P-384', kty: 'EC' },
  ES512: { kind: 'ec', hash: 'SHA-512', curve: 'P-521', kty: 'EC' },
  EdDSA: { kind: 'ed', kty: 'OKP' },
  Ed25519: { kind: 'ed', kty: 'OKP' },
};

/** HMAC-algoritmerne bruger en hemmelighed; resten en offentlig nøgle. */
export function usesSecret(alg: string | null): boolean {
  return !!alg && ALGS[alg]?.kind === 'hmac';
}

function importParams(spec: AlgSpec): AlgorithmIdentifier | RsaHashedImportParams | EcKeyImportParams | HmacImportParams {
  switch (spec.kind) {
    case 'hmac':
      return { name: 'HMAC', hash: spec.hash! };
    case 'rsa':
      return { name: 'RSASSA-PKCS1-v1_5', hash: spec.hash! };
    case 'pss':
      return { name: 'RSA-PSS', hash: spec.hash! };
    case 'ec':
      return { name: 'ECDSA', namedCurve: spec.curve! };
    case 'ed':
      return { name: 'Ed25519' };
  }
}

function verifyParams(spec: AlgSpec): AlgorithmIdentifier | RsaPssParams | EcdsaParams {
  switch (spec.kind) {
    case 'pss':
      return { name: 'RSA-PSS', saltLength: spec.hash === 'SHA-256' ? 32 : spec.hash === 'SHA-384' ? 48 : 64 };
    case 'ec':
      return { name: 'ECDSA', hash: spec.hash! };
    case 'hmac':
      return { name: 'HMAC' };
    case 'rsa':
      return { name: 'RSASSA-PKCS1-v1_5' };
    case 'ed':
      return { name: 'Ed25519' };
  }
}

const PRIVATE_JWK = ['d', 'p', 'q', 'dp', 'dq', 'qi', 'oth'];

type KeyInput = { format: 'jwk'; key: JsonWebKey } | { format: 'spki' | 'raw'; key: Uint8Array<ArrayBuffer> };

/** Læser nøglen: JWK, JWKS, PEM (offentlig nøgle, RSA PUBLIC KEY eller certifikat) eller hemmelighed. */
export function readKey(
  input: string,
  spec: AlgSpec,
  header: Record<string, unknown>,
  secretBase64: boolean,
): { ok: true; value: KeyInput; notes: VerifyNote[] } | { ok: false; code: VerifyErrorCode } {
  const notes: VerifyNote[] = [];
  const t = input.trim();
  if (!t) return { ok: false, code: 'keyMissing' };
  if (t.startsWith('{')) {
    let jwk: Record<string, unknown>;
    try {
      jwk = JSON.parse(t) as Record<string, unknown>;
    } catch {
      return { ok: false, code: 'keyFormat' };
    }
    if (Array.isArray(jwk.keys)) {
      const keys = jwk.keys as Record<string, unknown>[];
      const pick = keys.find((k) => header.kid !== undefined && k.kid === header.kid) ?? keys.find((k) => k.kty === spec.kty);
      if (!pick) return { ok: false, code: 'keyType' };
      jwk = pick;
      notes.push('fromJwks');
    }
    if (jwk.kty !== spec.kty) return { ok: false, code: 'keyType' };
    const clean: Record<string, unknown> = { ...jwk };
    if (spec.kind !== 'hmac' && PRIVATE_JWK.some((k) => k in clean)) {
      for (const k of PRIVATE_JWK) delete clean[k];
      notes.push('privateStripped');
    }
    // Felter, der kan få importen til at fejle uden grund (fx key_ops uden "verify").
    for (const k of ['key_ops', 'use', 'alg', 'ext']) delete clean[k];
    return { ok: true, value: { format: 'jwk', key: clean as JsonWebKey }, notes };
  }
  if (spec.kind === 'hmac') {
    if (secretBase64) {
      const c = cleanBase64(t);
      if (!c.ok) return { ok: false, code: 'keyFormat' };
      notes.push('secretBase64');
      return { ok: true, value: { format: 'raw', key: decodeClean(c.value.data) as Uint8Array<ArrayBuffer> }, notes };
    }
    return { ok: true, value: { format: 'raw', key: new TextEncoder().encode(input) as Uint8Array<ArrayBuffer> }, notes };
  }
  const pem = /-----BEGIN ([A-Z0-9 ]+)-----([\s\S]*?)-----END \1-----/.exec(t);
  const label = pem ? pem[1]! : 'PUBLIC KEY';
  if (/PRIVATE KEY/.test(label)) return { ok: false, code: 'privateKey' };
  const c = cleanBase64(pem ? pem[2]! : t);
  if (!c.ok) return { ok: false, code: 'keyFormat' };
  let der = decodeClean(c.value.data);
  if (label === 'RSA PUBLIC KEY') der = pkcs1ToSpki(der);
  else if (label === 'CERTIFICATE') {
    const spki = spkiFromCertificate(der);
    if (!spki) return { ok: false, code: 'keyFormat' };
    der = spki;
    notes.push('fromCertificate');
  } else if (label !== 'PUBLIC KEY') return { ok: false, code: 'keyFormat' };
  return { ok: true, value: { format: 'spki', key: der as Uint8Array<ArrayBuffer> }, notes };
}

export async function verifyJwt(
  jwt: DecodedJwt,
  keyText: string,
  opts: { secretBase64?: boolean } = {},
  subtle: SubtleCrypto = globalThis.crypto.subtle,
): Promise<VerifyResult> {
  if (jwt.kind === 'jwe') return { status: 'error', code: 'jwe', notes: [] };
  if (isUnsecured(jwt)) return { status: 'error', code: 'unsecured', notes: [] };
  const spec = ALGS[jwt.alg!];
  if (!spec) return { status: 'error', code: 'unsupportedAlg', notes: [] };
  const k = readKey(keyText, spec, jwt.header.value, !!opts.secretBase64);
  if (!k.ok) return { status: 'error', code: k.code, notes: [] };
  let key: CryptoKey;
  try {
    key =
      k.value.format === 'jwk'
        ? await subtle.importKey('jwk', k.value.key, importParams(spec), false, ['verify'])
        : await subtle.importKey(k.value.format, k.value.key, importParams(spec), false, ['verify']);
  } catch (e) {
    const name = (e as Error).name;
    if (spec.kind === 'ed' && name === 'NotSupportedError') return { status: 'error', code: 'browserUnsupported', notes: k.notes };
    if (spec.kind === 'hmac' && k.value.format === 'raw' && k.value.key.length === 0) return { status: 'error', code: 'keyMissing', notes: k.notes };
    return { status: 'error', code: k.value.format === 'jwk' ? 'keyFormat' : 'keyType', notes: k.notes };
  }
  const c = cleanBase64(jwt.signature);
  if (!c.ok) return { status: 'invalid', notes: k.notes };
  const sig = decodeClean(c.value.data) as Uint8Array<ArrayBuffer>;
  try {
    const ok = await subtle.verify(verifyParams(spec), key, sig, new TextEncoder().encode(jwt.signingInput));
    return { status: ok ? 'valid' : 'invalid', notes: k.notes };
  } catch {
    return { status: 'invalid', notes: k.notes };
  }
}

// ——— DER (kun det nødvendige: pakke en PKCS#1-nøgle ind og finde nøglen i et certifikat) ———

function derLength(len: number): number[] {
  if (len < 0x80) return [len];
  const bytes: number[] = [];
  for (let l = len; l > 0; l >>= 8) bytes.unshift(l & 0xff);
  return [0x80 | bytes.length, ...bytes];
}

function der(tag: number, content: Uint8Array | number[]): Uint8Array {
  const c = content instanceof Uint8Array ? [...content] : content;
  return new Uint8Array([tag, ...derLength(c.length), ...c]);
}

/** RSA PUBLIC KEY (PKCS#1) → SubjectPublicKeyInfo. */
export function pkcs1ToSpki(pkcs1: Uint8Array): Uint8Array {
  const algId = der(0x30, [0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01, 0x05, 0x00]);
  const bitString = der(0x03, [0x00, ...pkcs1]);
  return der(0x30, [...algId, ...bitString]);
}

interface Tlv {
  tag: number;
  start: number;
  contentStart: number;
  end: number;
}

function readTlv(bytes: Uint8Array, pos: number): Tlv | null {
  if (pos + 2 > bytes.length) return null;
  const tag = bytes[pos]!;
  let len = bytes[pos + 1]!;
  let p = pos + 2;
  if (len & 0x80) {
    const n = len & 0x7f;
    if (n < 1 || n > 4) return null;
    len = 0;
    for (let k = 0; k < n; k++) len = (len << 8) | bytes[p++]!;
  }
  if (p + len > bytes.length) return null;
  return { tag, start: pos, contentStart: p, end: p + len };
}

/** Finder SubjectPublicKeyInfo i et X.509-certifikat (DER). */
export function spkiFromCertificate(cert: Uint8Array): Uint8Array | null {
  const outer = readTlv(cert, 0);
  if (!outer || outer.tag !== 0x30) return null;
  const tbs = readTlv(cert, outer.contentStart);
  if (!tbs || tbs.tag !== 0x30) return null;
  let p = tbs.contentStart;
  const fields: Tlv[] = [];
  while (p < tbs.end && fields.length < 8) {
    const f = readTlv(cert, p);
    if (!f) return null;
    fields.push(f);
    p = f.end;
  }
  // [0] version (valgfri), serienummer, signaturalgoritme, udsteder, gyldighed, emne, nøgle.
  const offset = fields[0]?.tag === 0xa0 ? 1 : 0;
  const spki = fields[offset + 5];
  if (!spki || spki.tag !== 0x30) return null;
  return cert.slice(spki.start, spki.end);
}

/** Base64URL af bytes (bruges i tests og til at vise signaturen). */
export function base64url(bytes: Uint8Array): string {
  return encodeBytes(bytes, { url: true });
}
