// Web Worker for DevKit: JSON og Base64 behandles her, så siden ikke fryser ved store inddata (50 MB+).
// Intet sendes ud af browseren; Workeren har ingen netværkskald.
import { cleanBase64, dataUri, decodeClean, encodeBytes, guessDirection, sniffType, utf8OrNull, type Base64Error, type Sniffed } from './base64';
import { createHasher, createHmac, type HashAlg } from './hash';
import { TREE_LIMIT, findJwtInTree, formatJson, looksLikeJwt, parseJsonTree, unwrapJsonString, type FormatResult, type Indent, type JsonNode } from './json';


export type Detected = 'stringified' | 'base64' | 'jwt' | null;

export type WorkerRequest =
  | {
      id: number;
      type: 'json';
      text?: string;
      file?: File;
      indent: Indent;
      sortKeys: boolean;
      /** false: behandl indtastningen præcis som den er (brugeren har fravalgt gættet). */
      detect: boolean;
      tree: boolean;
    }
  | { id: number; type: 'b64-encode'; text?: string; file?: File; url: boolean; wrap: boolean; asDataUri: boolean }
  | { id: number; type: 'b64-decode'; text?: string; file?: File }
  | { id: number; type: 'b64-guess'; text: string }
  | { id: number; type: 'hash'; text?: string; file?: File; algs: HashAlg[]; key: Uint8Array | null };

export type JsonReply = {
  id: number;
  type: 'json';
  result: FormatResult;
  detected: Detected;
  /** Den tekst, der faktisk blev formateret (efter et gæt), hvis den er lille nok til at vise. */
  source: string | null;
  sourceLength: number;
  tree: JsonNode | null;
  jwtField: string | null;
};

export type WorkerResponse =
  | JsonReply
  | { id: number; type: 'b64-encoded'; output: string; inputBytes: number; mime: string | null }
  | {
      id: number;
      type: 'b64-decoded';
      ok: true;
      bytes: ArrayBuffer;
      text: string | null;
      sniffed: Sniffed;
      variant: 'standard' | 'url';
    }
  | { id: number; type: 'b64-decoded'; ok: false; error: Base64Error }
  | { id: number; type: 'b64-guess'; direction: 'encode' | 'decode' }
  | { id: number; type: 'hashed'; digests: Partial<Record<HashAlg, Uint8Array>>; bytes: number }
  | { id: number; type: 'error'; message: string };

/** Faser, der vises med fremskridt, når en opgave tager mere end ca. 1 s (besked 025). */
export type ProgressPhase = 'read' | 'parse' | 'sort' | 'write' | 'encode' | 'decode' | 'hash';
export type WorkerProgress = { id: number; type: 'progress'; phase: ProgressPhase; fraction: number };

const HASH_CHUNK = 4 * 1024 * 1024;
let current = 0;
let lastReport = 0;
/** Sender fremskridt højst ca. 6 gange i sekundet (og altid ved faseskift). */
let lastPhase: ProgressPhase | null = null;
function report(phase: ProgressPhase, fraction: number) {
  const now = performance.now();
  if (phase === lastPhase && now - lastReport < 150) return;
  lastReport = now;
  lastPhase = phase;
  (self as unknown as Worker).postMessage({ id: current, type: 'progress', phase, fraction } satisfies WorkerProgress);
}

function runJson(req: Extract<WorkerRequest, { type: 'json' }>, text: string): Omit<JsonReply, 'id' | 'type'> {
  const opts = { indent: req.indent, sortKeys: req.sortKeys, onProgress: (phase: 'parse' | 'sort' | 'write', f: number) => report(phase, f) };
  let detected: Detected = null;
  let source = text;
  if (req.detect) {
    const inner = unwrapJsonString(text);
    if (inner !== null) {
      detected = 'stringified';
      source = inner;
    }
  }
  let result = formatJson(source, opts);
  if (!result.ok && req.detect && detected === null) {
    if (looksLikeJwt(text)) detected = 'jwt';
    else if (guessDirection(text) === 'decode') {
      const c = cleanBase64(text);
      const decoded = c.ok ? utf8OrNull(decodeClean(c.value.data)) : null;
      const r = decoded !== null ? formatJson(decoded, opts) : null;
      if (r?.ok) {
        detected = 'base64';
        source = decoded!;
        result = r;
      }
    }
  }
  let tree: JsonNode | null = null;
  let jwtField: string | null = null;
  if (result.ok && source.length <= TREE_LIMIT) {
    const t = parseJsonTree(source);
    if (t.ok) {
      jwtField = findJwtInTree(t.tree)?.path ?? null;
      if (req.tree) tree = t.tree;
    }
  }
  return { result, detected, source: detected ? (source.length <= TREE_LIMIT ? source : null) : null, sourceLength: source.length, tree, jwtField };
}

async function handle(req: WorkerRequest): Promise<{ reply: WorkerResponse; transfer?: Transferable[] }> {
  switch (req.type) {
    case 'json': {
      if (req.file) report('read', 0);
      const text = req.text ?? (await req.file!.text());
      return { reply: { id: req.id, type: 'json', ...runJson(req, text) } };
    }
    case 'b64-encode': {
      let bytes: Uint8Array;
      let mime: string | null = null;
      if (req.file) {
        report('read', 0);
        bytes = new Uint8Array(await req.file.arrayBuffer());
        mime = req.file.type || sniffType(bytes).mime;
      } else bytes = new TextEncoder().encode(req.text ?? '');
      const b64 = encodeBytes(bytes, { url: req.url && !req.asDataUri, wrap: req.wrap && !req.asDataUri }, (f) => report('encode', f));
      const output = req.asDataUri ? dataUri(mime ?? 'text/plain;charset=utf-8', b64) : b64;
      return { reply: { id: req.id, type: 'b64-encoded', output, inputBytes: bytes.length, mime } };
    }
    case 'b64-decode': {
      if (req.file) report('read', 0);
      const text = req.text ?? (await req.file!.text());
      report('decode', 0);
      const c = cleanBase64(text);
      if (!c.ok) return { reply: { id: req.id, type: 'b64-decoded', ok: false, error: c.error } };
      const bytes = decodeClean(c.value.data, (f) => report('decode', f));
      const sniffed = sniffType(bytes, c.value.mime);
      const asText = sniffed.mime === 'text/plain' || sniffed.mime === 'application/json' || sniffed.mime === 'text/html' ? utf8OrNull(bytes) : null;
      return {
        reply: { id: req.id, type: 'b64-decoded', ok: true, bytes: bytes.buffer as ArrayBuffer, text: asText, sniffed, variant: c.value.variant },
        transfer: [bytes.buffer as ArrayBuffer],
      };
    }
    case 'b64-guess':
      return { reply: { id: req.id, type: 'b64-guess', direction: guessDirection(req.text) } };
    case 'hash': {
      const hashers = req.algs.map((a) => [a, req.key ? createHmac(a, req.key) : createHasher(a)] as const);
      let bytes = 0;
      if (req.file) {
        // I bidder: filen ligger aldrig i hukommelsen på én gang.
        const size = req.file.size;
        for (let o = 0; o < size; o += HASH_CHUNK) {
          report('hash', o / size);
          const chunk = new Uint8Array(await req.file.slice(o, o + HASH_CHUNK).arrayBuffer());
          for (const [, h] of hashers) h.update(chunk);
        }
        bytes = size;
      } else {
        const data = new TextEncoder().encode(req.text ?? '');
        for (const [, h] of hashers) h.update(data);
        bytes = data.length;
      }
      const digests: Partial<Record<HashAlg, Uint8Array>> = {};
      for (const [a, h] of hashers) digests[a] = h.digest();
      return { reply: { id: req.id, type: 'hashed', digests, bytes } };
    }
  }
}

self.onmessage = async (e: MessageEvent<WorkerRequest>) => {
  current = e.data.id;
  lastPhase = null;
  try {
    const { reply, transfer } = await handle(e.data);
    (self as unknown as Worker).postMessage(reply, transfer ?? []);
  } catch (err) {
    (self as unknown as Worker).postMessage({ id: e.data.id, type: 'error', message: (err as Error).message } satisfies WorkerResponse);
  }
};
