import { createHash, createHmac as nodeHmac, randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { algsForLength, createHasher, createHmac, HASH_ALGS, hashBytes, parseExpected, sameBytes, toHex } from '../../src/lib/devkit/hash';

const NODE: Record<string, string> = { md5: 'md5', sha1: 'sha1', sha256: 'sha256', sha384: 'sha384', sha512: 'sha512' };
const enc = (s: string) => new TextEncoder().encode(s);

describe('hash: kendte testvektorer', () => {
  it('"abc" og tom streng (FIPS 180-4 / RFC 1321)', () => {
    expect(toHex(hashBytes('md5', enc('')))).toBe('d41d8cd98f00b204e9800998ecf8427e');
    expect(toHex(hashBytes('md5', enc('abc')))).toBe('900150983cd24fb0d6963f7d28e17f72');
    expect(toHex(hashBytes('sha1', enc('abc')))).toBe('a9993e364706816aba3e25717850c26c9cd0d89d');
    expect(toHex(hashBytes('sha256', enc('abc')))).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(toHex(hashBytes('sha384', enc('abc')))).toBe('cb00753f45a35e8bb5a03d699ac65007272c32ab0eded1631a8b605a43ff5bed8086072ba1e7cc2358baeca134c825a7');
    expect(toHex(hashBytes('sha512', enc('abc')))).toBe(
      'ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f',
    );
  });

  it('samme resultat som Node crypto for alle længder omkring blokgrænserne og æøå/emoji', () => {
    const lengths = [0, 1, 55, 56, 57, 63, 64, 65, 111, 112, 113, 127, 128, 129, 1000, 100_003];
    for (const alg of HASH_ALGS)
      for (const n of lengths) {
        const data = randomBytes(n);
        expect(toHex(hashBytes(alg, data)), `${alg} ${n}`).toBe(createHash(NODE[alg]!).update(data).digest('hex'));
      }
    for (const alg of HASH_ALGS) expect(toHex(hashBytes(alg, enc('Hej æøå 🙂')))).toBe(createHash(NODE[alg]!).update('Hej æøå 🙂').digest('hex'));
  });

  it('trinvis opdatering i skæve bidder giver samme resultat som én blok', () => {
    const data = randomBytes(300_001);
    for (const alg of HASH_ALGS) {
      const h = createHasher(alg);
      for (let i = 0; i < data.length; ) {
        const step = 1 + ((i * 7919) % 4099);
        h.update(data.subarray(i, i + step));
        i += step;
      }
      expect(toHex(h.digest()), alg).toBe(createHash(NODE[alg]!).update(data).digest('hex'));
    }
  });
});

describe('HMAC', () => {
  it('RFC 4231 testcase 1, 2, 6 og 7 (SHA-256/384/512)', () => {
    const cases: [Uint8Array, Uint8Array][] = [
      [new Uint8Array(20).fill(0x0b), enc('Hi There')],
      [enc('Jefe'), enc('what do ya want for nothing?')],
      [new Uint8Array(131).fill(0xaa), enc('Test Using Larger Than Block-Size Key - Hash Key First')],
      [new Uint8Array(131).fill(0xaa), enc('This is a test using a larger than block-size key and a larger than block-size data. The key needs to be hashed before being used by the HMAC algorithm.')],
    ];
    expect(toHex(hashBytes('sha256', cases[0]![1], cases[0]![0]))).toBe('b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7');
    expect(toHex(hashBytes('sha512', cases[1]![1], cases[1]![0]))).toBe(
      '164b7a7bfcf819e2e395fbe73b56e0a387bd64222e831fd610270cd7ea2505549758bf75c05a994a6d034f65f8f0e6fdcaeab1a34d4a6b4b636e070a38bce737',
    );
    for (const alg of HASH_ALGS)
      for (const [key, msg] of cases) expect(toHex(hashBytes(alg, msg, key)), alg).toBe(nodeHmac(NODE[alg]!, key).update(msg).digest('hex'));
  });

  it('trinvis HMAC', () => {
    const key = enc('nøgle');
    const data = randomBytes(10_000);
    const h = createHmac('sha256', key);
    h.update(data.subarray(0, 333));
    h.update(data.subarray(333));
    expect(toHex(h.digest())).toBe(nodeHmac('sha256', key).update(data).digest('hex'));
  });
});

describe('sammenlign med forventet hash', () => {
  it('hex (små og store bogstaver), Base64, præfiks og sha256sum-linje', () => {
    const digest = hashBytes('sha256', enc('abc'));
    const hex = toHex(digest);
    for (const t of [hex, hex.toUpperCase(), ` sha256:${hex} `, `SHA-256 = ${hex}`, `${hex}  fil.zip`, Buffer.from(digest).toString('base64')])
      expect(sameBytes(parseExpected(t)!, digest), t).toBe(true);
    expect(parseExpected('ikke en hash!')).toBeNull();
    expect(algsForLength(32)).toEqual(['sha256']);
    expect(algsForLength(20)).toEqual(['sha1']);
  });
});
