// UUID v4, UUID v7 (tidsordnet, RFC 9562) og ULID – generering og "Undersøg". Tilfældighed fra crypto.getRandomValues.

export type IdKind = 'v4' | 'v7' | 'ulid';

const HEX = Array.from({ length: 256 }, (_, i) => i.toString(16).padStart(2, '0'));
const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

function random(n: number): Uint8Array {
  const b = new Uint8Array(n);
  crypto.getRandomValues(b);
  return b;
}

export function formatUuid(b: Uint8Array): string {
  let s = '';
  for (let i = 0; i < 16; i++) {
    if (i === 4 || i === 6 || i === 8 || i === 10) s += '-';
    s += HEX[b[i]!];
  }
  return s;
}

export function uuidV4(): string {
  const b = random(16);
  b[6] = (b[6]! & 0x0f) | 0x40;
  b[8] = (b[8]! & 0x3f) | 0x80;
  return formatUuid(b);
}

/**
 * UUID v7 med 12-bit tæller i rand_a (RFC 9562, metode 1), så id'er fra samme millisekund stadig stiger.
 * Løber tælleren over, eller går uret baglæns, bruges forrige millisekund + 1.
 */
export class UuidV7 {
  private lastMs = -1;
  private counter = 0;
  constructor(private readonly now: () => number = Date.now) {}

  next(): string {
    let ms = this.now();
    if (ms <= this.lastMs) {
      ms = this.lastMs;
      this.counter++;
      if (this.counter > 0xfff) {
        ms++;
        this.counter = random(2)[0]! & 0x7ff;
      }
    } else this.counter = ((random(2)[0]! << 3) | (random(1)[0]! & 7)) & 0x7ff; // start i nederste halvdel
    this.lastMs = ms;
    const b = random(16);
    // 48 bit millisekunder (store-endian)
    let t = ms;
    for (let i = 5; i >= 0; i--) {
      b[i] = t % 256;
      t = Math.floor(t / 256);
    }
    b[6] = 0x70 | (this.counter >> 8);
    b[7] = this.counter & 0xff;
    b[8] = (b[8]! & 0x3f) | 0x80;
    return formatUuid(b);
  }
}

/** ULID: 48 bit tid + 80 bit tilfældighed i Crockford Base32; inden for samme millisekund lægges 1 til (monotont). */
export class Ulid {
  private lastMs = -1;
  private rand: Uint8Array = new Uint8Array(10);
  constructor(private readonly now: () => number = Date.now) {}

  next(): string {
    let ms = this.now();
    if (ms <= this.lastMs) {
      ms = this.lastMs;
      // 80-bit +1; løber den over (yderst usandsynligt), går vi videre til næste millisekund.
      let i = 9;
      while (i >= 0 && this.rand[i] === 0xff) this.rand[i--] = 0;
      if (i < 0) {
        ms++;
        this.rand = random(10);
      } else this.rand[i]!++;
    } else this.rand = random(10);
    this.lastMs = ms;
    let out = '';
    let t = ms;
    const time: string[] = [];
    for (let i = 0; i < 10; i++) {
      time.unshift(CROCKFORD[t % 32]!);
      t = Math.floor(t / 32);
    }
    out += time.join('');
    // 80 bit → 16 tegn à 5 bit
    let bits = 0;
    let value = 0;
    for (const byte of this.rand) {
      value = (value << 8) | byte;
      bits += 8;
      while (bits >= 5) {
        out += CROCKFORD[(value >>> (bits - 5)) & 31];
        bits -= 5;
      }
      value &= (1 << bits) - 1;
    }
    return out;
  }
}

export interface GenerateOptions {
  kind: IdKind;
  count: number;
  upper: boolean;
  /** Kun UUID. */
  hyphens: boolean;
}

export const MAX_COUNT = 10_000;

export function generateIds(opts: GenerateOptions, gens = { v7: new UuidV7(), ulid: new Ulid() }): string[] {
  const n = Math.max(1, Math.min(MAX_COUNT, Math.floor(opts.count) || 1));
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    let id = opts.kind === 'v4' ? uuidV4() : opts.kind === 'v7' ? gens.v7.next() : gens.ulid.next();
    if (opts.kind !== 'ulid') {
      if (!opts.hyphens) id = id.replace(/-/g, '');
      if (opts.upper) id = id.toUpperCase();
    } else if (!opts.upper) id = id.toLowerCase();
    out.push(id);
  }
  return out;
}

// ——— Undersøg ———

export type Variant = 'ncs' | 'rfc' | 'microsoft' | 'future';

export type Inspection =
  | { kind: 'uuid'; normalized: string; version: number; variant: Variant; special: 'nil' | 'max' | null; date: Date | null }
  | { kind: 'ulid'; normalized: string; date: Date }
  | { kind: 'invalid' };

/** v1 og v6: 100-ns-intervaller siden 15. oktober 1582. */
const GREGORIAN_OFFSET_MS = 12_219_292_800_000;

export function inspectId(input: string): Inspection {
  const raw = input.trim().replace(/^urn:uuid:/i, '').replace(/^\{(.*)\}$/, '$1');
  const hex = raw.replace(/-/g, '');
  if (/^[0-9a-f]{32}$/i.test(hex) && (raw.length === 32 || /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(raw))) {
    const h = hex.toLowerCase();
    const normalized = `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
    const special = /^0+$/.test(h) ? 'nil' : /^f+$/.test(h) ? 'max' : null;
    const version = parseInt(h[12]!, 16);
    const v = parseInt(h[16]!, 16);
    const variant: Variant = v < 8 ? 'ncs' : v < 12 ? 'rfc' : v < 14 ? 'microsoft' : 'future';
    let date: Date | null = null;
    if (!special && variant === 'rfc') {
      if (version === 7) date = new Date(parseInt(h.slice(0, 12), 16));
      else if (version === 1 || version === 6) {
        const ticks = version === 1 ? BigInt(`0x${h.slice(13, 16)}${h.slice(8, 12)}${h.slice(0, 8)}`) : BigInt(`0x${h.slice(0, 12)}${h.slice(13, 16)}`);
        date = new Date(Number(ticks / 10_000n) - GREGORIAN_OFFSET_MS);
      }
    }
    return { kind: 'uuid', normalized, version, variant, special, date };
  }
  const u = raw.toUpperCase();
  if (/^[0-7][0-9A-HJKMNP-TV-Z]{25}$/.test(u)) {
    let ms = 0;
    for (const c of u.slice(0, 10)) ms = ms * 32 + CROCKFORD.indexOf(c);
    return { kind: 'ulid', normalized: u, date: new Date(ms) };
  }
  return { kind: 'invalid' };
}
