// Hash-funktioner (DevKit): MD5, SHA-1, SHA-256, SHA-384 og SHA-512 som trinvise funktioner i ren TypeScript, så store
// filer kan hashes i bidder uden at ligge i hukommelsen, plus HMAC. Ingen WebAssembly: CSP'en tillader ikke
// 'wasm-unsafe-eval', og WebCrypto kan ikke hashe trinvist (eller MD5).
import { IV256_HEX, IV384_HEX, IV512_HEX, K256_HEX, K512_HEX } from './sha-constants';

export type HashAlg = 'md5' | 'sha1' | 'sha256' | 'sha384' | 'sha512';
export const HASH_ALGS: HashAlg[] = ['md5', 'sha1', 'sha256', 'sha384', 'sha512'];
/** Ikke sikre mod kollisioner – kun til checksummer. */
export const WEAK_ALGS: HashAlg[] = ['md5', 'sha1'];
export const DIGEST_BYTES: Record<HashAlg, number> = { md5: 16, sha1: 20, sha256: 32, sha384: 48, sha512: 64 };

export interface Hasher {
  update(data: Uint8Array): void;
  digest(): Uint8Array;
}

const words32 = (hex: string) => Int32Array.from(hex.match(/.{8}/g)!, (h) => parseInt(h, 16) | 0);
const K256 = words32(K256_HEX);
const IV256 = words32(IV256_HEX);
/** 64-bit-konstanter som par (høj, lav). */
const K512 = words32(K512_HEX);
const IV512 = words32(IV512_HEX);
const IV384 = words32(IV384_HEX);

/** Fælles ramme for blokbaserede hash-funktioner (Merkle–Damgård): buffer, længde og fyld. */
abstract class BlockHasher implements Hasher {
  protected readonly block: Uint8Array;
  private filled = 0;
  private length = 0; // bytes (op til 2^53)
  constructor(
    protected readonly blockSize: number,
    private readonly littleEndianLength: boolean,
    private readonly lengthBytes: number,
  ) {
    this.block = new Uint8Array(blockSize);
  }
  protected abstract compress(block: Uint8Array, offset: number): void;
  protected abstract output(): Uint8Array;

  update(data: Uint8Array) {
    this.length += data.length;
    let pos = 0;
    if (this.filled) {
      const take = Math.min(this.blockSize - this.filled, data.length);
      this.block.set(data.subarray(0, take), this.filled);
      this.filled += take;
      pos = take;
      if (this.filled < this.blockSize) return;
      this.compress(this.block, 0);
      this.filled = 0;
    }
    for (; pos + this.blockSize <= data.length; pos += this.blockSize) this.compress(data, pos);
    if (pos < data.length) {
      this.block.set(data.subarray(pos), 0);
      this.filled = data.length - pos;
    }
  }

  digest(): Uint8Array {
    const bits = this.length * 8;
    const pad = new Uint8Array(((this.filled + 1 + this.lengthBytes + this.blockSize - 1) / this.blockSize | 0) * this.blockSize - this.filled);
    pad[0] = 0x80;
    // Længden i bit (op til 2^53): høj og lav 32-bit-del.
    const hi = Math.floor(bits / 4294967296);
    const lo = bits >>> 0;
    const end = pad.length;
    if (this.littleEndianLength) {
      const at = end - this.lengthBytes;
      for (let k = 0; k < 4; k++) pad[at + k] = (lo >>> (8 * k)) & 0xff;
      for (let k = 0; k < 4; k++) pad[at + 4 + k] = (hi >>> (8 * k)) & 0xff;
    } else {
      for (let k = 0; k < 4; k++) pad[end - 1 - k] = (lo >>> (8 * k)) & 0xff;
      for (let k = 0; k < 4; k++) pad[end - 5 - k] = (hi >>> (8 * k)) & 0xff;
    }
    const savedLength = this.length;
    this.update(pad);
    this.length = savedLength;
    return this.output();
  }
}

// ——— MD5 (RFC 1321) ———
const MD5_K = Int32Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) | 0);
const MD5_S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];

class Md5 extends BlockHasher {
  private h = Int32Array.from([0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476]);
  private x = new Int32Array(16);
  constructor() {
    super(64, true, 8);
  }
  protected compress(b: Uint8Array, o: number) {
    const x = this.x;
    for (let i = 0; i < 16; i++) x[i] = b[o + 4 * i]! | (b[o + 4 * i + 1]! << 8) | (b[o + 4 * i + 2]! << 16) | (b[o + 4 * i + 3]! << 24);
    const h0 = this.h;
    let a = h0[0]!, bb = h0[1]!, c = h0[2]!, d = h0[3]!;
    for (let i = 0; i < 64; i++) {
      let f: number;
      let g: number;
      const round = i >> 4;
      if (round === 0) {
        f = (bb & c) | (~bb & d);
        g = i;
      } else if (round === 1) {
        f = (d & bb) | (~d & c);
        g = (5 * i + 1) & 15;
      } else if (round === 2) {
        f = bb ^ c ^ d;
        g = (3 * i + 5) & 15;
      } else {
        f = c ^ (bb | ~d);
        g = (7 * i) & 15;
      }
      const s = MD5_S[(round << 2) | (i & 3)]!;
      const t = (a + f + MD5_K[i]! + x[g]!) | 0;
      a = d;
      d = c;
      c = bb;
      bb = (bb + ((t << s) | (t >>> (32 - s)))) | 0;
    }
    const h = this.h;
    h[0] = (h[0]! + a) | 0;
    h[1] = (h[1]! + bb) | 0;
    h[2] = (h[2]! + c) | 0;
    h[3] = (h[3]! + d) | 0;
  }
  protected output() {
    const out = new Uint8Array(16);
    for (let i = 0; i < 16; i++) out[i] = (this.h[i >> 2]! >>> (8 * (i & 3))) & 0xff;
    return out;
  }
}

function bigEndian32(h: Int32Array, bytes: number): Uint8Array {
  const out = new Uint8Array(bytes);
  for (let i = 0; i < bytes; i++) out[i] = (h[i >> 2]! >>> (24 - 8 * (i & 3))) & 0xff;
  return out;
}

// ——— SHA-1 (FIPS 180-4) ———
class Sha1 extends BlockHasher {
  private h = Int32Array.from([0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0]);
  private w = new Int32Array(80);
  constructor() {
    super(64, false, 8);
  }
  protected compress(b: Uint8Array, o: number) {
    const w = this.w;
    for (let i = 0; i < 16; i++) w[i] = (b[o + 4 * i]! << 24) | (b[o + 4 * i + 1]! << 16) | (b[o + 4 * i + 2]! << 8) | b[o + 4 * i + 3]!;
    for (let i = 16; i < 80; i++) {
      const v = w[i - 3]! ^ w[i - 8]! ^ w[i - 14]! ^ w[i - 16]!;
      w[i] = (v << 1) | (v >>> 31);
    }
    const h0 = this.h;
    let a = h0[0]!, bb = h0[1]!, c = h0[2]!, d = h0[3]!, e = h0[4]!;
    for (let i = 0; i < 80; i++) {
      let f: number;
      let k: number;
      if (i < 20) {
        f = (bb & c) | (~bb & d);
        k = 0x5a827999;
      } else if (i < 40) {
        f = bb ^ c ^ d;
        k = 0x6ed9eba1;
      } else if (i < 60) {
        f = (bb & c) | (bb & d) | (c & d);
        k = 0x8f1bbcdc;
      } else {
        f = bb ^ c ^ d;
        k = 0xca62c1d6;
      }
      const t = (((a << 5) | (a >>> 27)) + f + e + k + w[i]!) | 0;
      e = d;
      d = c;
      c = (bb << 30) | (bb >>> 2);
      bb = a;
      a = t;
    }
    const h = this.h;
    h[0] = (h[0]! + a) | 0;
    h[1] = (h[1]! + bb) | 0;
    h[2] = (h[2]! + c) | 0;
    h[3] = (h[3]! + d) | 0;
    h[4] = (h[4]! + e) | 0;
  }
  protected output() {
    return bigEndian32(this.h, 20);
  }
}

// ——— SHA-256 ———
class Sha256 extends BlockHasher {
  private h = Int32Array.from(IV256);
  private w = new Int32Array(64);
  constructor() {
    super(64, false, 8);
  }
  protected compress(b: Uint8Array, o: number) {
    const w = this.w;
    for (let i = 0; i < 16; i++) w[i] = (b[o + 4 * i]! << 24) | (b[o + 4 * i + 1]! << 16) | (b[o + 4 * i + 2]! << 8) | b[o + 4 * i + 3]!;
    for (let i = 16; i < 64; i++) {
      const x = w[i - 15]!;
      const y = w[i - 2]!;
      const s0 = ((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3);
      const s1 = ((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10);
      w[i] = (w[i - 16]! + s0 + w[i - 7]! + s1) | 0;
    }
    const h0 = this.h;
    let a = h0[0]!, bb = h0[1]!, c = h0[2]!, d = h0[3]!, e = h0[4]!, f = h0[5]!, g = h0[6]!, hh = h0[7]!;
    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const t1 = (hh + S1 + ch + K256[i]! + w[i]!) | 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & bb) ^ (a & c) ^ (bb & c);
      const t2 = (S0 + maj) | 0;
      hh = g;
      g = f;
      f = e;
      e = (d + t1) | 0;
      d = c;
      c = bb;
      bb = a;
      a = (t1 + t2) | 0;
    }
    const h = this.h;
    h[0] = (h[0]! + a) | 0;
    h[1] = (h[1]! + bb) | 0;
    h[2] = (h[2]! + c) | 0;
    h[3] = (h[3]! + d) | 0;
    h[4] = (h[4]! + e) | 0;
    h[5] = (h[5]! + f) | 0;
    h[6] = (h[6]! + g) | 0;
    h[7] = (h[7]! + hh) | 0;
  }
  protected output() {
    return bigEndian32(this.h, 32);
  }
}

// ——— SHA-512 og SHA-384: 64-bit-ord som par af 32-bit (høj, lav) ———
class Sha512 extends BlockHasher {
  private h: Int32Array;
  private w = new Int32Array(160);
  constructor(private readonly bytes: 48 | 64) {
    super(128, false, 16);
    this.h = Int32Array.from(bytes === 64 ? IV512 : IV384);
  }
  protected compress(b: Uint8Array, o: number) {
    const w = this.w;
    for (let i = 0; i < 32; i++) w[i] = (b[o + 4 * i]! << 24) | (b[o + 4 * i + 1]! << 16) | (b[o + 4 * i + 2]! << 8) | b[o + 4 * i + 3]!;
    for (let i = 16; i < 80; i++) {
      // σ0(w[i-15]) = rotr1 ^ rotr8 ^ shr7
      let xh = w[2 * (i - 15)]!;
      let xl = w[2 * (i - 15) + 1]!;
      const s0h = ((xh >>> 1) | (xl << 31)) ^ ((xh >>> 8) | (xl << 24)) ^ (xh >>> 7);
      const s0l = ((xl >>> 1) | (xh << 31)) ^ ((xl >>> 8) | (xh << 24)) ^ ((xl >>> 7) | (xh << 25));
      // σ1(w[i-2]) = rotr19 ^ rotr61 ^ shr6
      xh = w[2 * (i - 2)]!;
      xl = w[2 * (i - 2) + 1]!;
      const s1h = ((xh >>> 19) | (xl << 13)) ^ ((xl >>> 29) | (xh << 3)) ^ (xh >>> 6);
      const s1l = ((xl >>> 19) | (xh << 13)) ^ ((xh >>> 29) | (xl << 3)) ^ ((xl >>> 6) | (xh << 26));
      const lo = (s0l >>> 0) + (s1l >>> 0) + (w[2 * (i - 7) + 1]! >>> 0) + (w[2 * (i - 16) + 1]! >>> 0);
      w[2 * i] = (s0h + s1h + w[2 * (i - 7)]! + w[2 * (i - 16)]! + ((lo / 4294967296) | 0)) | 0;
      w[2 * i + 1] = lo | 0;
    }
    const h = this.h;
    let ah = h[0]!, al = h[1]!, bh = h[2]!, bl = h[3]!, ch = h[4]!, cl = h[5]!, dh = h[6]!, dl = h[7]!;
    let eh = h[8]!, el = h[9]!, fh = h[10]!, fl = h[11]!, gh = h[12]!, gl = h[13]!, hh = h[14]!, hl = h[15]!;
    for (let i = 0; i < 80; i++) {
      // Σ1(e) = rotr14 ^ rotr18 ^ rotr41
      const S1h = ((eh >>> 14) | (el << 18)) ^ ((eh >>> 18) | (el << 14)) ^ ((el >>> 9) | (eh << 23));
      const S1l = ((el >>> 14) | (eh << 18)) ^ ((el >>> 18) | (eh << 14)) ^ ((eh >>> 9) | (el << 23));
      const chh = (eh & fh) ^ (~eh & gh);
      const chl = (el & fl) ^ (~el & gl);
      const t1l = (hl >>> 0) + (S1l >>> 0) + (chl >>> 0) + (K512[2 * i + 1]! >>> 0) + (w[2 * i + 1]! >>> 0);
      const t1h = (hh + S1h + chh + K512[2 * i]! + w[2 * i]! + ((t1l / 4294967296) | 0)) | 0;
      // Σ0(a) = rotr28 ^ rotr34 ^ rotr39
      const S0h = ((ah >>> 28) | (al << 4)) ^ ((al >>> 2) | (ah << 30)) ^ ((al >>> 7) | (ah << 25));
      const S0l = ((al >>> 28) | (ah << 4)) ^ ((ah >>> 2) | (al << 30)) ^ ((ah >>> 7) | (al << 25));
      const majh = (ah & bh) ^ (ah & ch) ^ (bh & ch);
      const majl = (al & bl) ^ (al & cl) ^ (bl & cl);
      const t2l = (S0l >>> 0) + (majl >>> 0);
      const t2h = (S0h + majh + ((t2l / 4294967296) | 0)) | 0;
      hh = gh;
      hl = gl;
      gh = fh;
      gl = fl;
      fh = eh;
      fl = el;
      const elo = (dl >>> 0) + (t1l >>> 0);
      eh = (dh + t1h + ((elo / 4294967296) | 0)) | 0;
      el = elo | 0;
      dh = ch;
      dl = cl;
      ch = bh;
      cl = bl;
      bh = ah;
      bl = al;
      const alo = (t1l >>> 0) + (t2l >>> 0);
      ah = (t1h + t2h + ((alo / 4294967296) | 0)) | 0;
      al = alo | 0;
    }
    const add = (k: number, xh: number, xl: number) => {
      const lo = (h[k + 1]! >>> 0) + (xl >>> 0);
      h[k] = (h[k]! + xh + ((lo / 4294967296) | 0)) | 0;
      h[k + 1] = lo | 0;
    };
    add(0, ah, al);
    add(2, bh, bl);
    add(4, ch, cl);
    add(6, dh, dl);
    add(8, eh, el);
    add(10, fh, fl);
    add(12, gh, gl);
    add(14, hh, hl);
  }
  protected output() {
    return bigEndian32(this.h, this.bytes);
  }
}

export function createHasher(alg: HashAlg): Hasher {
  switch (alg) {
    case 'md5':
      return new Md5();
    case 'sha1':
      return new Sha1();
    case 'sha256':
      return new Sha256();
    case 'sha384':
      return new Sha512(48);
    case 'sha512':
      return new Sha512(64);
  }
}

const BLOCK: Record<HashAlg, number> = { md5: 64, sha1: 64, sha256: 64, sha384: 128, sha512: 128 };

/** HMAC (RFC 2104) med valgfri hash-funktion. */
export function createHmac(alg: HashAlg, key: Uint8Array): Hasher {
  const size = BLOCK[alg];
  let k = key;
  if (k.length > size) {
    const h = createHasher(alg);
    h.update(k);
    k = h.digest();
  }
  const ipad = new Uint8Array(size).fill(0x36);
  const opad = new Uint8Array(size).fill(0x5c);
  for (let i = 0; i < k.length; i++) {
    ipad[i]! ^= k[i]!;
    opad[i]! ^= k[i]!;
  }
  const inner = createHasher(alg);
  inner.update(ipad);
  return {
    update: (d) => inner.update(d),
    digest: () => {
      const outer = createHasher(alg);
      outer.update(opad);
      outer.update(inner.digest());
      return outer.digest();
    },
  };
}

export function hashBytes(alg: HashAlg, data: Uint8Array, hmacKey?: Uint8Array | null): Uint8Array {
  const h = hmacKey ? createHmac(alg, hmacKey) : createHasher(alg);
  h.update(data);
  return h.digest();
}

export function toHex(bytes: Uint8Array, upper = false): string {
  let s = '';
  for (const b of bytes) s += b.toString(16).padStart(2, '0');
  return upper ? s.toUpperCase() : s;
}

/**
 * Renser en forventet hash (mellemrum, "sha256:"-præfiks, filnavn efter hashen som i `sha256sum`-output) og
 * returnerer bytes, hvis den er hex eller Base64; ellers null.
 */
export function parseExpected(text: string): Uint8Array | null {
  let t = text.trim();
  if (!t) return null;
  t = t.replace(/^(md5|sha-?1|sha-?256|sha-?384|sha-?512)\s*[:=]\s*/i, '');
  // "hash  filnavn" (sha256sum): kun når første ord er en hex-hash.
  const first = t.split(/\s+/)[0]!;
  if (first !== t && /^[0-9a-f]{32,}$/i.test(first)) t = first;
  if (/^[0-9a-f]+$/i.test(t) && t.length % 2 === 0 && t.length >= 32) return Uint8Array.from(t.match(/../g)!, (h) => parseInt(h, 16));
  const b64 = t.replace(/-/g, '+').replace(/_/g, '/');
  // Base64 af mindst 16 bytes (MD5) – kortere ord er ikke en hash.
  if (b64.length >= 22 && /^[A-Za-z0-9+/]+={0,2}$/.test(b64)) {
    try {
      const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
      return Uint8Array.from(bin, (c) => c.charCodeAt(0));
    } catch {
      return null;
    }
  }
  return null;
}

export function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((x, i) => x === b[i]);
}

/** Algoritmer, hvis længde passer til den forventede hash (til en hjælpetekst, når intet matcher). */
export function algsForLength(bytes: number): HashAlg[] {
  return HASH_ALGS.filter((a) => DIGEST_BYTES[a] === bytes);
}
