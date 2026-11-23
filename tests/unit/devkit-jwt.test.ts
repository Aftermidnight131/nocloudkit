import { createPublicKey, X509Certificate } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { encodeBytes, encodeText } from '../../src/lib/devkit/base64';
import {
  decodeJwt,
  extractToken,
  formatClaimDate,
  isUnsecured,
  looksLikeCpr,
  relativeTime,
  sensitiveFields,
  spkiFromCertificate,
  timeClaims,
  tokenStatus,
  verifyJwt,
} from '../../src/lib/devkit/jwt';

const subtle = globalThis.crypto.subtle;

/** Selvsigneret testcertifikat (P-256, kun den offentlige del; nøglen er slettet). */
const TEST_CERT = `-----BEGIN CERTIFICATE-----
MIIBiDCCAS+gAwIBAgIUWkNdqNPMGT+H5s9xUHwNXT/+Ck8wCgYIKoZIzj0EAwIw
GjEYMBYGA1UEAwwPTm9DbG91ZEtpdCB0ZXN0MB4XDTI2MTEyMzE2NDExOFoXDTM2
MTEyMDE2NDExOFowGjEYMBYGA1UEAwwPTm9DbG91ZEtpdCB0ZXN0MFkwEwYHKoZI
zj0CAQYIKoZIzj0DAQcDQgAE66Sam57ewBbjmEuSYObm8V3t17JOpEmPoGdYsRmr
lwqwbkQFACMdhGnS+VYAKPTg3/db4oBd7OKp1qcGLj1jgKNTMFEwHQYDVR0OBBYE
FD3RwCN9g8RVAPAxdt9yJf8xD9tKMB8GA1UdIwQYMBaAFD3RwCN9g8RVAPAxdt9y
Jf8xD9tKMA8GA1UdEwEB/wQFMAMBAf8wCgYIKoZIzj0EAwIDRwAwRAIgHqofP2uf
5d6td2SEUsU5NMk3CYRTAI7oE7h59POJXRECIC+J0U1Kr2qiy7h3LO9Ojlh7hme0
RlepcBmDBlBxTtdx
-----END CERTIFICATE-----`;
const b64u = (s: string) => encodeText(s, { url: true });
const pem = (label: string, der: ArrayBuffer | Uint8Array) =>
  `-----BEGIN ${label}-----\n${encodeBytes(new Uint8Array(der), { wrap: true }).replace(/(.{64})/g, '$1\n')}\n-----END ${label}-----\n`;

async function sign(alg: string, payload: object, key: CryptoKey, params: AlgorithmIdentifier | RsaPssParams | EcdsaParams) {
  const input = `${b64u(JSON.stringify({ alg, typ: 'JWT' }))}.${b64u(JSON.stringify(payload))}`;
  const sig = await subtle.sign(params, key, new TextEncoder().encode(input));
  return `${input}.${encodeBytes(new Uint8Array(sig), { url: true })}`;
}

const decode = (token: string) => {
  const r = decodeJwt(token);
  if (!r.ok) throw new Error(JSON.stringify(r.error));
  return r.jwt;
};

describe('JWT: find og dekod', () => {
  const token = `${b64u('{"alg":"HS256","typ":"JWT"}')}.${b64u('{"sub":"123","navn":"Ærø Øst","id":12345678901234567890}')}.c2ln`;

  it('finder tokenet i rå form, Bearer-linje, JSON-svar og tekst', () => {
    expect(extractToken(`  ${token}\n`)).toEqual({ token, source: 'raw' });
    expect(extractToken(`Authorization: Bearer ${token}`)).toEqual({ token, source: 'bearer' });
    expect(extractToken(JSON.stringify({ data: { access_token: token, x: 1 } }))).toEqual({ token, source: 'json', field: 'data.access_token' });
    expect(extractToken(`curl -H "Authorization: Bearer ${token}" https://x`)).toEqual({ token, source: 'text' });
    expect(extractToken('hej med dig')).toBeNull();
  });

  it('dekoder header og payload med UTF-8 og bevarer store tal i den formaterede visning', () => {
    const jwt = decode(token);
    expect(jwt.header.value).toEqual({ alg: 'HS256', typ: 'JWT' });
    expect(jwt.payload!.value.navn).toBe('Ærø Øst');
    expect(jwt.payload!.pretty).toContain('12345678901234567890');
    expect(jwt.alg).toBe('HS256');
  });

  it('forklarer ugyldige tokens', () => {
    expect(decodeJwt('a.b')).toEqual({ ok: false, error: { code: 'parts', count: 2 } });
    expect(decodeJwt(`${b64u('{"alg":"HS256"')}.e30.`)).toMatchObject({ ok: false, error: { code: 'json', part: 'header' } });
    expect(decodeJwt(`e30.${b64u('[1]')}.`)).toMatchObject({ ok: false, error: { code: 'notObject', part: 'payload' } });
    expect(decodeJwt('e30.e*0.')).toMatchObject({ ok: false, error: { code: 'base64', part: 'payload' } });
    expect(decodeJwt(`e30.${encodeBytes(new Uint8Array([0xff, 0xfe]), { url: true })}.`)).toMatchObject({ ok: false, error: { code: 'utf8' } });
  });

  it('JWE: kun headeren kan læses', () => {
    const jwe = decode(`${b64u('{"alg":"RSA-OAEP","enc":"A256GCM"}')}.a.b.c.d`);
    expect(jwe.kind).toBe('jwe');
    expect(jwe.payload).toBeNull();
  });
});

describe('JWT: tid', () => {
  const now = Date.UTC(2026, 10, 23, 12, 0, 0);
  const s = now / 1000;
  it('status: gyldig, udløbet, endnu ikke gyldig, ingen exp', () => {
    expect(tokenStatus({ exp: s + 42 * 60 }, now)).toEqual({ state: 'valid', ms: 42 * 60_000 });
    expect(tokenStatus({ exp: s - 3 * 86400 }, now)).toEqual({ state: 'expired', ms: 3 * 86_400_000 });
    expect(tokenStatus({ exp: s + 3600, nbf: s + 60 }, now)).toEqual({ state: 'notYet', ms: 60_000 });
    expect(tokenStatus({ sub: 'x' }, now)).toEqual({ state: 'noExp' });
    expect(tokenStatus({ exp: s }, now).state).toBe('expired');
  });

  it('relativ tid og dato i dansk tid (sommer- og vintertid) og UTC', () => {
    expect(relativeTime(42 * 60_000, 'da')).toBe('om 42 min.');
    expect(relativeTime(-3 * 86_400_000, 'da')).toBe('for 3 dage siden');
    expect(relativeTime(-3 * 86_400_000, 'en')).toBe('3 days ago');
    expect(relativeTime(5 * 3_600_000, 'da')).toBe('om 5 timer');
    expect(formatClaimDate(new Date(Date.UTC(2026, 6, 1, 12)), 'da', 'Europe/Copenhagen')).toBe('01.07.2026, 14.00.00 CEST');
    expect(formatClaimDate(new Date(Date.UTC(2026, 0, 1, 12)), 'da', 'Europe/Copenhagen')).toBe('01.01.2026, 13.00.00 CET');
    expect(formatClaimDate(new Date(Date.UTC(2026, 0, 1, 12)), 'en', 'UTC')).toBe('01/01/2026, 12:00:00 UTC');
  });

  it('tidsfelter og millisekund-fejl', () => {
    const claims = timeClaims({ exp: 1_900_000_000, iat: 1_800_000_000_000, nbf: 'x' });
    expect(claims.map((c) => [c.name, c.looksLikeMs])).toEqual([
      ['exp', false],
      ['iat', true],
    ]);
  });
});

describe('JWT: følsomme felter', () => {
  it('e-mail, CPR-lignende tal, telefon og navn', () => {
    const found = sensitiveFields({ email: 'a@b.dk', user: { cpr: '010190-1234', contact: 'x@y.com' }, given_name: 'Ib', phone_number: '+4512345678', sub: '123' });
    expect(found).toEqual(
      expect.arrayContaining([
        { kind: 'email', path: 'email' },
        { kind: 'cpr', path: 'user.cpr' },
        { kind: 'email', path: 'user.contact' },
        { kind: 'name', path: 'given_name' },
        { kind: 'phone', path: 'phone_number' },
      ]),
    );
    expect(found.some((f) => f.path === 'sub')).toBe(false);
    expect(looksLikeCpr('3112991234')).toBe(true);
    expect(looksLikeCpr('9999991234')).toBe(false);
  });
});

describe('JWT: verifikation med WebCrypto', () => {
  const payload = { sub: '123', exp: 2_000_000_000 };
  const tamper = (t: string) => {
    const [h, , s] = t.split('.');
    return `${h}.${b64u(JSON.stringify({ sub: '124', exp: 2_000_000_000 }))}.${s}`;
  };

  it('HS256/384/512 med tekst og Base64-hemmelighed', async () => {
    for (const [alg, hash] of [
      ['HS256', 'SHA-256'],
      ['HS384', 'SHA-384'],
      ['HS512', 'SHA-512'],
    ] as const) {
      const secret = 'hemmelig-æøå-nøgle';
      const key = await subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash }, false, ['sign']);
      const token = await sign(alg, payload, key, { name: 'HMAC' });
      expect((await verifyJwt(decode(token), secret)).status).toBe('valid');
      expect((await verifyJwt(decode(token), 'forkert')).status).toBe('invalid');
      expect((await verifyJwt(decode(tamper(token)), secret)).status).toBe('invalid');
      const b64 = encodeText(secret);
      expect((await verifyJwt(decode(token), b64, { secretBase64: true })).status).toBe('valid');
    }
  });

  it('RS256, PS256 og PS512 med PEM, RSA PUBLIC KEY og JWK; en privat JWK bruges kun som offentlig', async () => {
    for (const [alg, params, sp] of [
      ['RS256', { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, { name: 'RSASSA-PKCS1-v1_5' }],
      ['PS256', { name: 'RSA-PSS', hash: 'SHA-256' }, { name: 'RSA-PSS', saltLength: 32 }],
      ['PS512', { name: 'RSA-PSS', hash: 'SHA-512' }, { name: 'RSA-PSS', saltLength: 64 }],
    ] as const) {
      const pair = (await subtle.generateKey({ ...params, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) }, true, ['sign', 'verify'])) as CryptoKeyPair;
      const token = await sign(alg, payload, pair.privateKey, sp);
      const spki = pem('PUBLIC KEY', await subtle.exportKey('spki', pair.publicKey));
      expect((await verifyJwt(decode(token), spki)).status).toBe('valid');
      expect((await verifyJwt(decode(tamper(token)), spki)).status).toBe('invalid');
      const pkcs1 = createPublicKey(spki).export({ type: 'pkcs1', format: 'pem' }) as string;
      expect((await verifyJwt(decode(token), pkcs1)).status).toBe('valid');
      const jwk = await subtle.exportKey('jwk', pair.publicKey);
      expect((await verifyJwt(decode(token), JSON.stringify({ keys: [{ ...jwk, kid: 'a' }] }))).status).toBe('valid');
      const priv = await subtle.exportKey('jwk', pair.privateKey);
      const r = await verifyJwt(decode(token), JSON.stringify(priv));
      expect(r).toMatchObject({ status: 'valid', notes: ['privateStripped'] });
      expect((await verifyJwt(decode(token), pem('PRIVATE KEY', await subtle.exportKey('pkcs8', pair.privateKey))))).toMatchObject({ status: 'error', code: 'privateKey' });
    }
  });

  it('ES256/384/512 og Ed25519', async () => {
    for (const [alg, curve, hash] of [
      ['ES256', 'P-256', 'SHA-256'],
      ['ES384', 'P-384', 'SHA-384'],
      ['ES512', 'P-521', 'SHA-512'],
    ] as const) {
      const pair = (await subtle.generateKey({ name: 'ECDSA', namedCurve: curve }, true, ['sign', 'verify'])) as CryptoKeyPair;
      const token = await sign(alg, payload, pair.privateKey, { name: 'ECDSA', hash });
      const spki = pem('PUBLIC KEY', await subtle.exportKey('spki', pair.publicKey));
      expect((await verifyJwt(decode(token), spki)).status).toBe('valid');
      expect((await verifyJwt(decode(tamper(token)), spki)).status).toBe('invalid');
    }
    const ed = (await subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify'])) as CryptoKeyPair;
    const token = await sign('EdDSA', payload, ed.privateKey, { name: 'Ed25519' });
    expect((await verifyJwt(decode(token), pem('PUBLIC KEY', await subtle.exportKey('spki', ed.publicKey)))).status).toBe('valid');
  });

  it('forkert nøgletype, alg: none og manglende signatur verificeres aldrig som gyldige', async () => {
    const ec = (await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair;
    const ecPem = pem('PUBLIC KEY', await subtle.exportKey('spki', ec.publicKey));
    const rsToken = `${b64u('{"alg":"RS256"}')}.${b64u('{}')}.c2ln`;
    expect(await verifyJwt(decode(rsToken), ecPem)).toMatchObject({ status: 'error', code: 'keyType' });
    const none = decode(`${b64u('{"alg":"none"}')}.${b64u('{"admin":true}')}.`);
    expect(isUnsecured(none)).toBe(true);
    expect(await verifyJwt(none, 'x')).toMatchObject({ status: 'error', code: 'unsecured' });
    const noSig = decode(`${b64u('{"alg":"HS256"}')}.${b64u('{}')}.`);
    expect(isUnsecured(noSig)).toBe(true);
    expect(await verifyJwt(noSig, 'x')).toMatchObject({ status: 'error', code: 'unsecured' });
    expect(await verifyJwt(decode(`${b64u('{"alg":"XY1"}')}.e30.c2ln`), 'x')).toMatchObject({ status: 'error', code: 'unsupportedAlg' });
    expect(await verifyJwt(decode(rsToken), '')).toMatchObject({ status: 'error', code: 'keyMissing' });
    expect(await verifyJwt(decode(rsToken), 'ikke en nøgle!')).toMatchObject({ status: 'error', code: 'keyFormat' });
  });

  it('finder den offentlige nøgle i et certifikat', () => {
    const certPem = TEST_CERT;
    const derB64 = certPem.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
    const spki = spkiFromCertificate(Uint8Array.from(Buffer.from(derB64, 'base64')))!;
    const expected = new X509Certificate(certPem).publicKey.export({ type: 'spki', format: 'der' });
    expect(Buffer.from(spki).equals(expected)).toBe(true);
  });
});
