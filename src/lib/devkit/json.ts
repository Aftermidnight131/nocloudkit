// JSON-formatering og -validering (DevKit). Egen parser i stedet for JSON.parse, så
// (1) fejlpositionen og -forklaringen er ens i alle browsere, (2) store tal bevares tegn for tegn i output, og
// (3) indtastningen ikke skal holdes som objekter i hukommelsen for at blive formateret (strømmende, uden rekursion).

export type JsonErrorCode =
  | 'empty'
  | 'trailingComma'
  | 'singleQuote'
  | 'comment'
  | 'unquotedKey'
  | 'unexpectedEnd'
  | 'unexpectedChar'
  | 'badEscape'
  | 'controlChar'
  | 'badNumber'
  | 'expectedColon'
  | 'expectedComma'
  | 'extraData';

export interface JsonError {
  code: JsonErrorCode;
  offset: number;
  /** 1-baseret linje og kolonne (kolonne i tegn, ikke bytes). */
  line: number;
  column: number;
  /** Den linje, fejlen står på (forkortet omkring fejlen), og fejlens plads i den. */
  snippet: string;
  caret: number;
  /** Det fundne tegn eller ord, hvis der er et. */
  found?: string;
}

export interface BigNumber {
  raw: string;
  line: number;
  column: number;
}

export type Indent = 2 | 4 | 'tab' | 'min';

export type JsonPhase = 'parse' | 'sort' | 'write';

export interface FormatOptions {
  indent: Indent;
  sortKeys?: boolean;
  /** Fremskridt (0–1) pr. fase; kaldes ca. for hver 64.000 dele (bruges af Workeren). */
  onProgress?: (phase: JsonPhase, fraction: number) => void;
}

export interface JsonStats {
  bigNumberCount: number;
  /** De første store tal (højst 20) med placering. */
  bigNumbers: BigNumber[];
  depth: number;
  lines: number;
}

export type FormatResult = { ok: true; output: string; stats: JsonStats } | { ok: false; error: JsonError };

/** Træ med råtekst for strenge og tal, så intet ændres ved formatering eller sortering. */
/**
 * Kompakt træ: en enkeltværdi er sin råtekst (`"tekst"`, `12345678901234567890`, `true`, `null`); et objekt har
 * nøgle og værdi skiftevis i `e` (nøglen som råtekst). Få objekter pr. værdi, så store filer kan sorteres.
 */
export type JsonContainer = { t: 'o' | 'a'; e: JsonNode[] };
export type JsonNode = string | JsonContainer;

/** Trævisning og JWT-søgning kun op til denne størrelse (tegn). */
export const TREE_LIMIT = 5_000_000;

const MAX_BIG = 20;
const SNIPPET_RADIUS = 40;

/** Antal tegn (kodepunkter) mellem `from` og `to`: et emoji tæller som ét tegn. */
function codePoints(text: string, from: number, to: number): number {
  let count = 0;
  for (let i = from; i < to; i++) {
    const c = text.charCodeAt(i);
    if (c < 0xdc00 || c > 0xdfff) count++;
  }
  return count;
}

export function positionAt(text: string, offset: number): { line: number; column: number } {
  return positionsAt(text, [offset])[0]!;
}

/** Linje og kolonne for flere (stigende) positioner i én gennemgang. */
export function positionsAt(text: string, offsets: number[]): { line: number; column: number }[] {
  let line = 1;
  let lineStart = 0;
  let nl = text.indexOf('\n');
  return offsets.map((offset) => {
    while (nl !== -1 && nl < offset) {
      line++;
      lineStart = nl + 1;
      nl = text.indexOf('\n', lineStart);
    }
    return { line, column: codePoints(text, lineStart, offset) + 1 };
  });
}

/** Linjen omkring `offset`, forkortet til ca. 80 tegn, og pladsen for fejlen i den. */
export function snippetAt(text: string, offset: number): { snippet: string; caret: number } {
  const start = text.lastIndexOf('\n', offset - 1) + 1;
  let end = text.indexOf('\n', offset);
  if (end === -1) end = text.length;
  const from = Math.max(start, offset - SNIPPET_RADIUS);
  const to = Math.min(end, offset + SNIPPET_RADIUS);
  const prefix = from > start ? '…' : '';
  const suffix = to < end ? '…' : '';
  const before = text.slice(from, offset).replace(/\r/g, '');
  const snippet = prefix + before + text.slice(offset, to).replace(/\r/g, '') + suffix;
  return { snippet: snippet.replace(/\t/g, ' '), caret: [...prefix + before].length };
}

function makeError(text: string, offset: number, code: JsonErrorCode, found?: string): JsonError {
  const { line, column } = positionAt(text, offset);
  const { snippet, caret } = snippetAt(text, offset);
  return { code, offset, line, column, snippet, caret, found };
}

// Tegnkoder
const QUOTE = 34;
const BACKSLASH = 92;
const SLASH = 47;
const COMMA = 44;
const COLON = 58;
const LBRACE = 123;
const RBRACE = 125;
const LBRACKET = 91;
const RBRACKET = 93;

const NUMBER_RE = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;

interface Handler {
  open(kind: 'o' | 'a'): void;
  close(kind: 'o' | 'a'): void;
  key(raw: string): void;
  value(kind: 's' | 'n' | 'l', raw: string): void;
}

class Stop {
  constructor(readonly error: JsonError) {}
}

/**
 * Gennemgår JSON uden rekursion og kalder `handler` for hver del. Returnerer en fejl eller statistik.
 * Store heltal (uden for ±2^53) registreres, men deres tekst sendes uændret videre.
 */
function walk(text: string, handler: Handler, progress?: (fraction: number) => void): { error: JsonError } | { stats: Omit<JsonStats, 'lines'> } {
  const n = text.length;
  let i = text.charCodeAt(0) === 0xfeff ? 1 : 0;
  const stack: number[] = []; // LBRACE eller LBRACKET
  let depth = 0;
  let maxDepth = 0;
  let bigNumberCount = 0;
  const bigOffsets: number[] = [];
  const bigRaw: string[] = [];
  let lastComma = -1;

  const fail = (offset: number, code: JsonErrorCode, found?: string): never => {
    throw new Stop(makeError(text, offset, code, found));
  };

  const skipWs = () => {
    while (i < n) {
      const c = text.charCodeAt(i);
      if (c === 32 || c === 10 || c === 13 || c === 9) i++;
      else break;
    }
  };

  /** Forklarer et uventet tegn: kommentar, enkelt-anførselstegn eller blot et forkert tegn. */
  const unexpected = (): never => {
    if (i >= n) fail(n, 'unexpectedEnd');
    const c = text.charCodeAt(i);
    if (c === SLASH && (text.charCodeAt(i + 1) === SLASH || text.charCodeAt(i + 1) === 42)) fail(i, 'comment');
    if (c === 39) fail(i, 'singleQuote', "'");
    const word = /^[A-Za-z_$][\w$]*/.exec(text.slice(i, i + 40));
    return fail(i, 'unexpectedChar', word ? word[0] : String.fromCodePoint(text.codePointAt(i)!));
  };

  const readString = (): string => {
    const start = i;
    i++; // "
    for (;;) {
      if (i >= n) fail(start, 'unexpectedEnd');
      const c = text.charCodeAt(i);
      if (c === QUOTE) {
        i++;
        return text.slice(start, i);
      }
      if (c === BACKSLASH) {
        const e = text.charCodeAt(i + 1);
        if (e === 117) {
          // \uXXXX
          if (!/^[0-9a-fA-F]{4}$/.test(text.slice(i + 2, i + 6))) fail(i, 'badEscape', text.slice(i, i + 6));
          i += 6;
          continue;
        }
        // " \ / b f n r t
        if (e === 34 || e === 92 || e === 47 || e === 98 || e === 102 || e === 110 || e === 114 || e === 116) {
          i += 2;
          continue;
        }
        if (i + 1 >= n) fail(start, 'unexpectedEnd');
        fail(i, 'badEscape', text.slice(i, i + 2));
      }
      if (c < 0x20) fail(i, 'controlChar', c === 10 ? '\\n' : c === 9 ? '\\t' : `U+${c.toString(16).padStart(4, '0')}`);
      i++;
    }
  };

  const readValue = () => {
    const c = text.charCodeAt(i);
    if (c === QUOTE) {
      handler.value('s', readString());
      return;
    }
    if (c === 45 || (c >= 48 && c <= 57)) {
      NUMBER_RE.lastIndex = i;
      const m = NUMBER_RE.exec(text);
      if (!m) fail(i, 'badNumber', text.slice(i, i + 12).split(/[\s,\]}]/)[0]);
      const raw = m![0];
      const next = text.charCodeAt(i + raw.length);
      // 01, 1., 1e, -: tallet fortsætter med noget, der ikke er tilladt.
      if ((next >= 48 && next <= 57) || next === 46 || next === 101 || next === 69 || next === 45 || next === 43)
        fail(i, 'badNumber', text.slice(i, i + raw.length + 1));
      if (raw.length >= 16 && !/[.eE]/.test(raw) && !Number.isSafeInteger(Number(raw))) {
        bigNumberCount++;
        if (bigOffsets.length < MAX_BIG) {
          bigOffsets.push(i);
          bigRaw.push(raw);
        }
      }
      i += raw.length;
      handler.value('n', raw);
      return;
    }
    for (const lit of ['true', 'false', 'null']) {
      if (text.startsWith(lit, i)) {
        const next = text.charCodeAt(i + lit.length);
        if (!((next >= 65 && next <= 90) || (next >= 97 && next <= 122) || (next >= 48 && next <= 57))) {
          i += lit.length;
          handler.value('l', lit);
          return;
        }
      }
    }
    unexpected();
  };

  try {
    skipWs();
    if (i >= n) return { error: makeError(text, i, 'empty') };
    // Tilstande: forventer værdi; forventer nøgle (efter { eller ,); efter værdi.
    let expectValue = true;
    let steps = 0;
    for (;;) {
      if (progress && (++steps & 0xffff) === 0) progress(i / n);
      if (expectValue) {
        skipWs();
        if (i >= n) fail(n, 'unexpectedEnd');
        const c = text.charCodeAt(i);
        if (c === LBRACE || c === LBRACKET) {
          i++;
          handler.open(c === LBRACE ? 'o' : 'a');
          stack.push(c);
          depth++;
          if (depth > maxDepth) maxDepth = depth;
          skipWs();
          const close = c === LBRACE ? RBRACE : RBRACKET;
          if (text.charCodeAt(i) === close) {
            i++;
            handler.close(c === LBRACE ? 'o' : 'a');
            stack.pop();
            depth--;
            expectValue = false;
            continue;
          }
          if (c === LBRACE) {
            readKey(false);
            continue; // efter nøgle og kolon forventes en værdi
          }
          continue; // første element i en liste
        }
        if ((c === RBRACKET || c === RBRACE) && prevIsComma()) fail(lastComma, 'trailingComma', ',');
        readValue();
        expectValue = false;
        continue;
      }
      // Efter en værdi
      skipWs();
      if (!stack.length) {
        if (i < n) {
          const c = text.charCodeAt(i);
          if (c === SLASH && (text.charCodeAt(i + 1) === SLASH || text.charCodeAt(i + 1) === 42)) fail(i, 'comment');
          fail(i, 'extraData', String.fromCodePoint(text.codePointAt(i)!));
        }
        break;
      }
      if (i >= n) fail(n, 'unexpectedEnd');
      const top = stack[stack.length - 1];
      const c = text.charCodeAt(i);
      if (c === COMMA) {
        lastComma = i;
        i++;
        if (top === LBRACE) {
          readKey(true);
        } else {
          expectValue = true;
        }
        if (top === LBRACE) expectValue = true;
        continue;
      }
      if ((top === LBRACE && c === RBRACE) || (top === LBRACKET && c === RBRACKET)) {
        i++;
        handler.close(top === LBRACE ? 'o' : 'a');
        stack.pop();
        depth--;
        continue;
      }
      if (c === SLASH && (text.charCodeAt(i + 1) === SLASH || text.charCodeAt(i + 1) === 42)) fail(i, 'comment');
      if (c === RBRACE || c === RBRACKET) fail(i, 'unexpectedChar', String.fromCharCode(c));
      fail(i, 'expectedComma', String.fromCodePoint(text.codePointAt(i)!));
    }
  } catch (e) {
    if (e instanceof Stop) return { error: e.error };
    throw e;
  }
  const bigNumbers = positionsAt(text, bigOffsets).map((p, k) => ({ raw: bigRaw[k]!, ...p }));
  return { stats: { bigNumberCount, bigNumbers, depth: maxDepth } };

  // Hjælpere, der deler tilstand med løkken ovenfor.
  function prevIsComma() {
    return lastComma >= 0 && text.slice(lastComma + 1, i).trim() === '';
  }
  /** Læser `"nøgle":` (efter `{` eller `,`). `afterComma`: et `}` her er et efterstillet komma. */
  function readKey(afterComma: boolean) {
    skipWs();
    if (i >= n) fail(n, 'unexpectedEnd');
    const c = text.charCodeAt(i);
    if (c === RBRACE && afterComma) fail(lastComma, 'trailingComma', ',');
    if (c !== QUOTE) {
      if (/[A-Za-z_$]/.test(text[i]!)) {
        const word = /^[A-Za-z_$][\w$]*/.exec(text.slice(i, i + 40))![0];
        fail(i, 'unquotedKey', word);
      }
      unexpected();
    }
    handler.key(readString());
    skipWs();
    if (text.charCodeAt(i) !== COLON) {
      if (i >= n) fail(n, 'unexpectedEnd');
      fail(i, 'expectedColon', String.fromCodePoint(text.codePointAt(i)!));
    }
    i++;
  }
}
function countLines(text: string): number {
  let lines = 1;
  for (let i = text.indexOf('\n'); i !== -1; i = text.indexOf('\n', i + 1)) lines++;
  return lines;
}

function indentUnit(indent: Indent): string {
  return indent === 'tab' ? '\t' : indent === 'min' ? '' : ' '.repeat(indent);
}

/** Skriver JSON med indrykning eller minificeret, direkte fra `walk` (uden træ). */
class Writer implements Handler {
  /** Stykker samles i bidder: lange `+=`-kæder bliver langsomme ved mange MB. */
  private buf: string[] = [];
  private chunks: string[] = [];
  private w(s: string) {
    this.buf.push(s);
    if (this.buf.length >= 8192) {
      this.chunks.push(this.buf.join(''));
      this.buf = [];
    }
  }
  get out(): string {
    if (this.buf.length) {
      this.chunks.push(this.buf.join(''));
      this.buf = [];
    }
    if (this.chunks.length > 1) this.chunks = [this.chunks.join('')];
    return this.chunks[0] ?? '';
  }
  private readonly unit: string;
  private readonly pretty: boolean;
  private readonly pads: string[] = ['\n'];
  private depth = 0;
  /** Antal elementer på hvert niveau, så kommaer og linjeskift kommer de rigtige steder. */
  private counts: number[] = [0];
  private afterKey = false;

  constructor(indent: Indent) {
    this.unit = indentUnit(indent);
    this.pretty = indent !== 'min';
  }
  private pad(depth: number) {
    while (this.pads.length <= depth) this.pads.push(this.pads[this.pads.length - 1] + this.unit);
    return this.pads[depth];
  }
  private before() {
    if (this.afterKey) {
      this.afterKey = false;
      return;
    }
    if (this.depth === 0) return;
    const c = this.counts[this.depth]++;
    if (c > 0) this.w(',');
    if (this.pretty) this.w(this.pad(this.depth));
  }
  open(kind: 'o' | 'a') {
    this.before();
    this.w(kind === 'o' ? '{' : '[');
    this.depth++;
    this.counts[this.depth] = 0;
  }
  close(kind: 'o' | 'a') {
    const empty = this.counts[this.depth] === 0;
    this.depth--;
    if (!empty && this.pretty) this.w(this.pad(this.depth));
    this.w(kind === 'o' ? '}' : ']');
  }
  key(raw: string) {
    this.before();
    this.w(raw);
    this.w(this.pretty ? ': ' : ':');
    this.afterKey = true;
  }
  value(_kind: 's' | 'n' | 'l', raw: string) {
    this.before();
    this.w(raw);
  }
}

/** Bygger et kompakt træ med råtekst (bruges til sortering og trævisning). */
class TreeBuilder implements Handler {
  root: JsonNode | null = null;
  private stack: JsonContainer[] = [];
  private pendingKey: string | null = null;
  private add(node: JsonNode) {
    const top = this.stack[this.stack.length - 1];
    if (!top) this.root = node;
    else if (top.t === 'o') top.e.push(this.pendingKey!, node);
    else top.e.push(node);
  }
  open(kind: 'o' | 'a') {
    const node: JsonContainer = { t: kind, e: [] };
    this.add(node);
    this.stack.push(node);
  }
  close() {
    this.stack.pop();
  }
  key(raw: string) {
    this.pendingKey = raw;
  }
  value(_kind: 's' | 'n' | 'l', raw: string) {
    this.add(raw);
  }
}

/** Afkoder en råtekst-nøgle eller -streng ("aæ" → aæ). */
export function decodeString(raw: string): string {
  return raw.includes('\\') ? (JSON.parse(raw) as string) : raw.slice(1, -1);
}

/** Typen af en enkeltværdi ud fra første tegn. */
export function scalarKind(raw: string): 'string' | 'number' | 'boolean' | 'null' {
  const c = raw[0];
  return c === '"' ? 'string' : c === 't' || c === 'f' ? 'boolean' : c === 'n' ? 'null' : 'number';
}

/** Sorterer et objekts par (nøgle, værdi, nøgle, værdi …) efter nøglen; hver nøgle afkodes kun én gang. */
function sortPairs(e: JsonNode[]) {
  if (e.length < 4) return;
  const pairs: [string, string, JsonNode][] = [];
  for (let k = 0; k < e.length; k += 2) pairs.push([decodeString(e[k] as string), e[k] as string, e[k + 1]!]);
  pairs.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  for (let k = 0; k < pairs.length; k++) {
    e[2 * k] = pairs[k]![1];
    e[2 * k + 1] = pairs[k]![2];
  }
}

function sortTree(node: JsonNode): void {
  // Uden rekursion, så dybe filer ikke giver stack overflow.
  const todo: JsonNode[] = [node];
  while (todo.length) {
    const cur = todo.pop()!;
    if (typeof cur === 'string') continue;
    if (cur.t === 'o') {
      sortPairs(cur.e);
      for (let k = 1; k < cur.e.length; k += 2) todo.push(cur.e[k]!);
    } else for (const v of cur.e) todo.push(v);
  }
}

/** Skriver et træ ud via samme Writer som den strømmende formatering. */
function writeTree(node: JsonNode, w: Handler) {
  const stack: { node: JsonContainer; i: number }[] = [];
  const visit = (n: JsonNode) => {
    if (typeof n === 'string') w.value('l', n);
    else {
      w.open(n.t);
      stack.push({ node: n, i: 0 });
    }
  };
  visit(node);
  while (stack.length) {
    const top = stack[stack.length - 1]!;
    const n = top.node;
    if (top.i >= n.e.length) {
      stack.pop();
      w.close(n.t);
      continue;
    }
    if (n.t === 'o') {
      w.key(n.e[top.i] as string);
      const v = n.e[top.i + 1]!;
      top.i += 2;
      visit(v);
    } else visit(n.e[top.i++]!);
  }
}

/** Formaterer, minificerer og validerer. Sortering kræver et træ; ellers skrives direkte. */
export function formatJson(text: string, opts: FormatOptions): FormatResult {
  const writer = new Writer(opts.indent);
  const on = opts.onProgress;
  if (opts.sortKeys) {
    const tree = new TreeBuilder();
    const r = walk(text, tree, on && ((f) => on('parse', f)));
    if ('error' in r) return { ok: false, error: r.error };
    on?.('sort', 0);
    sortTree(tree.root!);
    on?.('write', 0);
    writeTree(tree.root!, writer);
    const output = writer.out;
    return { ok: true, output, stats: { ...r.stats, lines: countLines(output) } };
  }
  const r = walk(text, writer, on && ((f) => on('parse', f)));
  if ('error' in r) return { ok: false, error: r.error };
  const output = writer.out;
  return { ok: true, output, stats: { ...r.stats, lines: countLines(output) } };
}

/** Træ til trævisningen (eller fejl). */
export function parseJsonTree(text: string): { ok: true; tree: JsonNode } | { ok: false; error: JsonError } {
  const tree = new TreeBuilder();
  const r = walk(text, tree);
  if ('error' in r) return { ok: false, error: r.error };
  return { ok: true, tree: tree.root! };
}

export function validateJson(text: string): JsonError | null {
  const noop: Handler = { open() {}, close() {}, key() {}, value() {} };
  const r = walk(text, noop);
  return 'error' in r ? r.error : null;
}

export interface RepairChanges {
  comments: number;
  singleQuotes: number;
  trailingCommas: number;
}

/** De fejl, "Ret automatisk" kan rette. */
export const REPAIRABLE: JsonErrorCode[] = ['trailingComma', 'singleQuote', 'comment'];

/**
 * Retter netop tre almindelige fejl: kommentarer (// og /* *\/), strenge i enkelt-anførselstegn og
 * efterstillede kommaer. Alt andet røres ikke.
 */
export function repairJson(text: string): { text: string; changes: RepairChanges } {
  const changes: RepairChanges = { comments: 0, singleQuotes: 0, trailingCommas: 0 };
  // 1. Kommentarer væk (uden for strenge i " og ').
  let out = '';
  const n = text.length;
  let i = 0;
  while (i < n) {
    const c = text[i]!;
    if (c === '"' || c === "'") {
      const end = stringEnd(text, i, c);
      out += text.slice(i, end);
      i = end;
      continue;
    }
    if (c === '/' && text[i + 1] === '/') {
      const nl = text.indexOf('\n', i);
      i = nl === -1 ? n : nl;
      changes.comments++;
      continue;
    }
    if (c === '/' && text[i + 1] === '*') {
      const close = text.indexOf('*/', i + 2);
      i = close === -1 ? n : close + 2;
      changes.comments++;
      continue;
    }
    out += c;
    i++;
  }
  // 2. Enkelt-anførselstegn → dobbelte, og efterstillede kommaer væk.
  const src = out;
  out = '';
  i = 0;
  const m = src.length;
  while (i < m) {
    const c = src[i]!;
    if (c === '"') {
      const end = stringEnd(src, i, '"');
      out += src.slice(i, end);
      i = end;
      continue;
    }
    if (c === "'") {
      const end = stringEnd(src, i, "'");
      const inner = src.slice(i + 1, end - 1);
      out += '"' + inner.replace(/\\'|\\.|"/g, (s) => (s === "\\'" ? "'" : s === '"' ? '\\"' : s)) + '"';
      changes.singleQuotes++;
      i = end;
      continue;
    }
    if (c === ',') {
      let j = i + 1;
      while (j < m && /\s/.test(src[j]!)) j++;
      if (src[j] === '}' || src[j] === ']') {
        changes.trailingCommas++;
        i++;
        continue;
      }
    }
    out += c;
    i++;
  }
  return { text: out, changes };
}

/** Indeks lige efter strengen, der starter med `quote` ved `start` (eller tekstens slutning). */
function stringEnd(text: string, start: number, quote: string): number {
  let i = start + 1;
  while (i < text.length) {
    const c = text[i];
    if (c === '\\') i += 2;
    else if (c === quote) return i + 1;
    else if (c === '\n' && quote === "'") return i; // uafsluttet: stop ved linjeskift
    else i++;
  }
  return text.length;
}

/** Hvis hele indtastningen er én JSON-streng, hvis indhold selv er et objekt eller en liste. */
export function unwrapJsonString(text: string): string | null {
  const t = text.trim();
  if (t.length < 4 || t[0] !== '"' || t[t.length - 1] !== '"') return null;
  try {
    const inner = JSON.parse(t) as unknown;
    if (typeof inner !== 'string') return null;
    const s = inner.trim();
    if (!(s.startsWith('{') || s.startsWith('['))) return null;
    return validateJson(inner) ? null : inner;
  } catch {
    return null;
  }
}

const JWT_RE = /^eyJ[A-Za-z0-9_-]*\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*$/;

/** Første strengværdi i træet, der ligner en JWT (søger højst i 5.000 værdier). */
export function findJwtInTree(tree: JsonNode): { path: string } | null {
  const todo: [JsonNode, string][] = [[tree, '']];
  let seen = 0;
  for (let q = 0; q < todo.length && seen < 5000; q++, seen++) {
    const [node, path] = todo[q]!;
    if (typeof node === 'string') {
      if (node.length > 30 && node[0] === '"' && JWT_RE.test(node.slice(1, -1))) return { path: path || '$' };
    } else if (node.t === 'o') {
      for (let k = 0; k < node.e.length; k += 2) {
        const key = decodeString(node.e[k] as string);
        todo.push([node.e[k + 1]!, path ? `${path}.${key}` : key]);
      }
    } else node.e.forEach((v, idx) => todo.push([v, `${path}[${idx}]`]));
  }
  return null;
}

export function looksLikeJwt(text: string): boolean {
  return JWT_RE.test(text.trim());
}
