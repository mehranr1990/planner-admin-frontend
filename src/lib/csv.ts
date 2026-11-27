/**
 * CSV helpers for locally produced files. Cells starting with = + - @ (or a
 * tab/carriage return) are prefixed with an apostrophe so spreadsheet apps do
 * not evaluate them as formulas.
 */
const FORMULA_START = /^[=+\-@\t\r]/;

export function escapeCsvCell(value: unknown): string {
  let s = value == null ? '' : String(value);
  if (FORMULA_START.test(s)) s = `'${s}`;
  if (/[",\n\r]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function toCsv(header: string[], rows: unknown[][]): string {
  return [header, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\r\n');
}
