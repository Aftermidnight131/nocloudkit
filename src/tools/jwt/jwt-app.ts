// JWT-dekoder (DevKit): finder tokenet, dekoder, viser tidsstatus live, advarer om usikre tokens og følsomme
// felter og verificerer signaturen lokalt med WebCrypto. Intet sendes eller gemmes.
import { fmt } from '../../i18n/format';
import { encodeText } from '../../lib/devkit/base64';
import { Editor } from '../../lib/devkit/editor';
import {
  decodeJwt,
  extractToken,
  formatClaimDate,
  isUnsecured,
  relativeTime,
  sensitiveFields,
  timeClaims,
  tokenStatus,
  usesSecret,
  verifyJwt,
  type DecodedJwt,
} from '../../lib/devkit/jwt';
import { DevSession } from '../../lib/devkit/session';

type Dict = Record<string, string>;
type Strings = Dict & {
  found: Dict;
  sensitiveKinds: Dict;
  claimNames: Dict;
  verifyNotes: Dict;
  verifyErrors: Dict;
  decodeErrors: Dict;
  partNames: Dict;
  cleared: string;
  clearedClipboard: string;
};

const EXAMPLE_SECRET = 'demo-hemmelighed';

/** Eksempel: et HS256-token, der udløber om en time, signeret med hemmeligheden "demo-hemmelighed". */
async function exampleToken(lang: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = encodeText(JSON.stringify({ alg: 'HS256', typ: 'JWT' }), { url: true });
  const body = lang === 'da' ? { sub: 'demo-123', rolle: 'læser', iat: now, exp: now + 3600 } : { sub: 'demo-123', role: 'reader', iat: now, exp: now + 3600 };
  const payload = encodeText(JSON.stringify(body), { url: true });
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(EXAMPLE_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${header}.${payload}`)));
  let bin = '';
  for (const b of sig) bin += String.fromCharCode(b);
  return `${header}.${payload}.${btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
}

export function initJwtTool(root: HTMLElement) {
  const lang = root.dataset.lang ?? 'da';
  const s = JSON.parse(root.dataset.strings ?? '{}') as Strings;
  const $ = <T extends Element>(sel: string) => root.querySelector<T>(sel)!;

  const session = new DevSession(root, () => clearAll(), s);
  const input = new Editor($('#jwt-input').closest<HTMLElement>('[data-editor]')!, {
    lang,
    onChange: () => {
      endExample();
      decode();
    },
    onRun: () => void verify(),
  });

  const found = $<HTMLElement>('[data-found]');
  const decodeError = $<HTMLElement>('[data-decode-error]');
  const decoded = $<HTMLElement>('[data-decoded]');
  const status = $<HTMLElement>('[data-status]');
  const unsecured = $<HTMLElement>('[data-unsecured]');
  const jweNote = $<HTMLElement>('[data-jwe]');
  const sensitive = $<HTMLElement>('[data-sensitive]');
  const headerEl = $<HTMLElement>('[data-header]');
  const payloadEl = $<HTMLElement>('[data-payload]');
  const claimsPart = $<HTMLElement>('[data-claims-part]');
  const claimsBody = $<HTMLElement>('[data-claims]');
  const keyField = $<HTMLTextAreaElement>('#jwt-key');
  const keyLabel = $<HTMLElement>('[data-key-label]');
  const secretB64 = $<HTMLElement>('[data-secret-b64]');
  const verifyResult = $<HTMLElement>('[data-verify-result]');
  const verifyNotes = $<HTMLElement>('[data-verify-notes]');

  let jwt: DecodedJwt | null = null;
  let tick = 0;

  function resetVerify() {
    verifyResult.hidden = true;
    verifyNotes.hidden = true;
  }

  function decode() {
    jwt = null;
    resetVerify();
    found.hidden = true;
    decodeError.hidden = true;
    decoded.hidden = true;
    clearInterval(tick);
    const text = input.value;
    if (!text.trim()) return;
    const ex = extractToken(text);
    if (!ex) {
      decodeError.hidden = false;
      decodeError.textContent = s.notFound;
      return;
    }
    if (ex.source !== 'raw') {
      found.hidden = false;
      found.textContent = fmt(s.found[ex.source] ?? '', { field: ex.field ?? '' });
    }
    const r = decodeJwt(ex.token);
    if (!r.ok) {
      decodeError.hidden = false;
      const e = r.error;
      const part = 'part' in e ? (s.partNames[e.part] ?? e.part) : '';
      decodeError.textContent = fmt(s.decodeErrors[e.code] ?? e.code, {
        part,
        count: 'count' in e ? e.count : 0,
        message: e.code === 'json' ? `${e.error.code} (${e.error.line}:${e.error.column})` : '',
      });
      return;
    }
    jwt = r.jwt;
    render();
  }

  function render() {
    if (!jwt) return;
    decoded.hidden = false;
    headerEl.textContent = jwt.header.pretty;
    const payload = jwt.payload;
    $<HTMLElement>('[data-payload-part]').hidden = !payload;
    payloadEl.textContent = payload?.pretty ?? '';
    jweNote.hidden = jwt.kind !== 'jwe';
    unsecured.hidden = !isUnsecured(jwt);
    unsecured.textContent = fmt(s.unsecured, { alg: jwt.alg ?? 'none' });
    // Følsomme felter
    const fields = payload ? sensitiveFields(payload.value) : [];
    sensitive.hidden = !fields.length;
    sensitive.textContent = fmt(s.sensitive, { list: fields.map((f) => `${s.sensitiveKinds[f.kind]} ("${f.path}")`).join(', ') });
    // Verifikation: hemmelighed eller offentlig nøgle
    const secret = usesSecret(jwt.alg);
    keyLabel.textContent = secret ? keyLabel.dataset.secret! : keyLabel.dataset.public!;
    secretB64.hidden = !secret;
    $('[data-alg]').textContent = fmt(s.algLabel, { alg: jwt.alg ?? 'none' });
    renderTimes();
    clearInterval(tick);
    if (payload) tick = window.setInterval(renderTimes, 1000);
  }

  function renderTimes() {
    if (!jwt?.payload) {
      status.hidden = true;
      claimsPart.hidden = true;
      return;
    }
    const now = Date.now();
    const st = tokenStatus(jwt.payload.value, now);
    status.hidden = false;
    status.dataset.state = st.state;
    status.textContent =
      st.state === 'noExp'
        ? s.statusNoExp
        : fmt(st.state === 'valid' ? s.statusValid : st.state === 'expired' ? s.statusExpired : s.statusNotYet, {
            rel: relativeTime(st.state === 'expired' ? -st.ms : st.ms, lang),
          });
    const claims = timeClaims(jwt.payload.value);
    claimsPart.hidden = !claims.length;
    claimsBody.replaceChildren(
      ...claims.map((c) => {
        const tr = document.createElement('tr');
        const cells = [
          s.claimNames[c.name] ?? c.name,
          formatClaimDate(c.date, lang, 'Europe/Copenhagen'),
          formatClaimDate(c.date, lang, 'UTC'),
          relativeTime(c.date.getTime() - now, lang),
        ];
        for (const [i, text] of cells.entries()) {
          const td = document.createElement('td');
          td.textContent = Number.isNaN(c.date.getTime()) && i > 0 ? '–' : text;
          if (i === 0 && c.looksLikeMs) {
            const note = document.createElement('span');
            note.className = 'ms';
            note.textContent = s.looksLikeMs;
            td.append(note);
          }
          tr.append(td);
        }
        return tr;
      }),
    );
  }

  async function verify() {
    if (!jwt) return;
    const r = await verifyJwt(jwt, keyField.value, { secretBase64: secretB64.querySelector('input')!.checked });
    verifyResult.hidden = false;
    verifyResult.className = `notice ${r.status === 'valid' ? 'notice-ok' : r.status === 'invalid' ? 'notice-danger' : 'notice-warn'}`;
    verifyResult.textContent =
      r.status === 'error' ? fmt(s.verifyErrors[r.code] ?? r.code, { alg: jwt.alg ?? 'none' }) : r.status === 'valid' ? s.verifyValid : s.verifyInvalid;
    verifyNotes.hidden = !r.notes.length;
    verifyNotes.textContent = r.notes.map((n) => s.verifyNotes[n]).join(' ');
  }

  $('[data-verify-run]').addEventListener('click', () => void verify());
  keyField.addEventListener('input', resetVerify);
  keyField.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      void verify();
    }
  });
  secretB64.addEventListener('change', resetVerify);

  for (const b of root.querySelectorAll<HTMLButtonElement>('[data-copy]')) {
    b.addEventListener('click', async () => {
      const text = b.dataset.copy === 'header' ? headerEl.textContent : payloadEl.textContent;
      try {
        await navigator.clipboard.writeText(text ?? '');
        session.markCopied();
        b.textContent = `${s.copied} ✓`;
        setTimeout(() => (b.textContent = s.copy), 2000);
      } catch {
        /* kopiering afvist: brugeren kan markere teksten */
      }
    });
  }

  function clearAll() {
    endExample();
    clearInterval(tick);
    input.clear();
    keyField.value = '';
    decode();
  }

  // Eksempel ved første visning: token og hemmelighed er udfyldt, så verifikationen er grøn med det samme (besked 025).
  // Det hele ryddes ved første ændring af tokenet.
  const exampleNote = $<HTMLElement>('[data-example-note]');
  let exampleActive = false;
  function endExample() {
    if (!exampleActive) return;
    exampleActive = false;
    exampleNote.hidden = true;
    keyField.value = '';
    resetVerify();
  }
  void exampleToken(lang).then(async (t) => {
    if (!input.isEmpty) return;
    input.setExample(t);
    decode();
    exampleActive = true;
    exampleNote.hidden = false;
    keyField.value = EXAMPLE_SECRET;
    $<HTMLDetailsElement>('[data-verify]').open = true;
    await verify();
  });
}
