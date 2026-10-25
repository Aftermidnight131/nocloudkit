// Web Worker til CSV-renseren: indlæsning, rensning og eksport kører her, så siden ikke fryser ved store filer.
import { decodeCsv, detectEncoding, type CsvEncoding } from '../../lib/csv/encoding';
import { parseCsv, toCsv, type Delimiter } from '../../lib/csv/io';
import { cleanTable, detectRoles, type CleanOptions, type CleanResult, type IssueKind } from '../../lib/csv/clean';
import { POSTNUMRE } from '../../data/postnumre';

export type WorkerRequest =
  | { id: number; type: 'load'; bytes: ArrayBuffer; encoding: CsvEncoding | 'auto'; delimiter: Delimiter | 'auto'; hasHeader: boolean }
  | { id: number; type: 'clean'; options: Omit<CleanOptions, 'postalCodes'>; previewRows: number; flaggedRows: number }
  | {
      id: number;
      type: 'export';
      variant: 'excel' | 'standard';
      issueColumn: string | null;
      issueLabels: Record<IssueKind, string>;
    };

export type WorkerResponse =
  | {
      id: number;
      type: 'loaded';
      encoding: CsvEncoding;
      delimiter: Delimiter;
      header: string[];
      rowCount: number;
      roles: ReturnType<typeof detectRoles>;
    }
  | {
      id: number;
      type: 'cleaned';
      header: string[];
      stats: CleanResult['stats'];
      preview: string[][];
      flagged: { row: string[]; issues: IssueKind[] }[];
      flaggedTotal: number;
    }
  | { id: number; type: 'exported'; text: string }
  | { id: number; type: 'error'; message: string };

let table: { header: string[]; rows: string[][] } | null = null;
let cleaned: CleanResult | null = null;
const postalCodes = new Set(POSTNUMRE);

const reply = (msg: WorkerResponse) => (self as unknown as Worker).postMessage(msg);

self.onmessage = (e: MessageEvent<WorkerRequest>) => {
  const m = e.data;
  try {
    if (m.type === 'load') {
      const bytes = new Uint8Array(m.bytes);
      const encoding = m.encoding === 'auto' ? detectEncoding(bytes) : m.encoding;
      const parsed = parseCsv(decodeCsv(bytes, encoding), m.delimiter, m.hasHeader);
      table = { header: parsed.header, rows: parsed.rows };
      cleaned = null;
      reply({
        id: m.id,
        type: 'loaded',
        encoding,
        delimiter: parsed.delimiter,
        header: parsed.header,
        rowCount: parsed.rows.length,
        roles: detectRoles(parsed.header, parsed.rows),
      });
    } else if (m.type === 'clean') {
      if (!table) throw new Error('Ingen fil indlæst');
      cleaned = cleanTable(table.header, table.rows, { ...m.options, postalCodes });
      const flagged: { row: string[]; issues: IssueKind[] }[] = [];
      let flaggedTotal = 0;
      cleaned.issues.forEach((issues, i) => {
        if (!issues.length) return;
        flaggedTotal++;
        if (flagged.length < m.flaggedRows) flagged.push({ row: cleaned!.rows[i], issues });
      });
      reply({
        id: m.id,
        type: 'cleaned',
        header: cleaned.header,
        stats: cleaned.stats,
        preview: cleaned.rows.slice(0, m.previewRows),
        flagged,
        flaggedTotal,
      });
    } else if (m.type === 'export') {
      if (!cleaned) throw new Error('Intet at eksportere');
      const withIssues = m.issueColumn !== null && cleaned.issues.some((i) => i.length);
      const header = withIssues ? [...cleaned.header, m.issueColumn!] : cleaned.header;
      const rows = withIssues
        ? cleaned.rows.map((r, i) => [...r, cleaned!.issues[i].map((k) => m.issueLabels[k]).join('; ')])
        : cleaned.rows;
      const excel = m.variant === 'excel';
      const text = toCsv(header, rows, { delimiter: excel ? ';' : ',', bom: excel, excelText: excel });
      reply({ id: m.id, type: 'exported', text });
    }
  } catch (err) {
    reply({ id: m.id, type: 'error', message: String(err) });
  }
};
