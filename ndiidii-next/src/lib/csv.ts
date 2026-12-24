import type { SheetRow } from './sheets';

/** Header normalisation, mirrored from sheets.ts so this module stays dep-free. */
const normaliseHeader = (h: string): string => h.toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * Minimal RFC-4180-ish CSV parser: quoted fields, escaped quotes (""), embedded
 * commas and newlines. Returns a grid of raw strings.
 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (c === '\r') {
      // swallow CR (Windows line endings)
    } else {
      field += c;
    }
  }

  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

/** Parse CSV text into the same shape `readTab()` returns, so mappers.ts works unchanged. */
export function csvToRows(csv: string): SheetRow[] {
  const table = parseCsv(csv.replace(/^\uFEFF/, '').trim()); // strip UTF-8 BOM
  if (table.length < 2) return [];
  const headers = table[0].map((h) => String(h ?? '').trim());

  const rows: SheetRow[] = [];
  for (let i = 1; i < table.length; i++) {
    const line = table[i] ?? [];
    const cells: Record<string, string> = {};
    const raw: Record<string, string> = {};
    let anyValue = false;
    headers.forEach((header, col) => {
      const value = String(line[col] ?? '').trim();
      if (value) anyValue = true;
      if (col === 0) return; // first column is the ID, handled separately (matches readTab)
      if (!header) return;
      cells[normaliseHeader(header)] = value;
      raw[header] = value;
    });
    if (!anyValue) continue;
    rows.push({ first: String(line[0] ?? '').trim(), cells, raw, rowNumber: i + 1 });
  }
  return rows;
}
