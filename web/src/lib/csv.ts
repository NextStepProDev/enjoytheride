/**
 * CSV for Polish Excel — a trip's participant list (insurance, rooms, the
 * hotel). Pure functions, tested under `node --test`. From abcwspinania
 * (`lib/csv.ts`), where each of these four traps was measured:
 *
 *  1. Encoding. Without a byte-order mark Excel reads UTF-8 as Windows-1250
 *     and "Żaneta" opens as "Å»aneta".
 *  2. Separator. Polish Excel splits on SEMICOLONS (the comma is the decimal
 *     separator); a comma file opens as one column.
 *  3. Formulas. A name typed into the public form as `=HYPERLINK(...)` would
 *     run as a formula on Agata's computer (CSV injection). A cell that
 *     starts with = + - @ tab or CR gets an apostrophe in front.
 *  4. Phones. "+48600100200" is read as the number 48600100200 — the plus
 *     and the grouping are lost. A phone goes out as `="+48 600 100 200"`, a
 *     formula Excel shows as text.
 */

const FORMULA_START = /^[=+\-@\t\r]/

/** One text cell: guarded against formulas, quoted when it must be. */
export function csvCell(value: string | null | undefined): string {
  let text = value ?? ''
  if (FORMULA_START.test(text)) text = `'${text}`
  return /[";\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

/**
 * A phone as typed in the form (digits, spaces, `+ ( ) . / -` — checked by
 * `checkBooking`, unlike abcwspinania's normalised numbers) goes out as a
 * text formula, so Excel keeps the plus and the spaces. The pattern admits
 * no quote, so the value cannot end the formula's string; anything else — a
 * phone typed otherwise in the panel — is an ordinary guarded cell.
 */
export function csvPhone(value: string | null | undefined): string {
  const phone = (value ?? '').trim()
  if (!/^\+?[\d\s()./-]+$/.test(phone) || !/\d/.test(phone)) return csvCell(value)
  return `="${phone}"`
}

/** Rows of ALREADY ENCODED cells (`csvCell`, `csvPhone`) → the file. */
export function toCsv(rows: string[][]): string {
  return '\uFEFF' + rows.map((row) => row.join(';')).join('\r\n') + '\r\n'
}
