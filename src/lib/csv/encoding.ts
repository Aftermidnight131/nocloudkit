// Tegnsæt for CSV: UTF-8 (med eller uden BOM) eller Windows-1252, som dansk Excel ofte gemmer i.

export type CsvEncoding = 'utf-8' | 'windows-1252';

/** UTF-8, hvis bytes er gyldig UTF-8 (eller starter med BOM); ellers Windows-1252. */
export function detectEncoding(bytes: Uint8Array): CsvEncoding {
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) return 'utf-8';
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return 'utf-8';
  } catch {
    return 'windows-1252';
  }
}

export function decodeCsv(bytes: Uint8Array, encoding: CsvEncoding): string {
  const text = new TextDecoder(encoding).decode(bytes);
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}
