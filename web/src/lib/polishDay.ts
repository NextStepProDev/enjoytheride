/**
 * The calendar day IN POLAND, and the moment it begins.
 *
 * Time zone of trips, decided 15.12.2026 (CLAUDE.md, code rule 25): a trip's
 * dates are calendar days, and "today" is the POLISH day — the business and
 * Agata are in Poland, wherever the trip goes. The server runs on UTC, so
 * `setUTCHours(0, 0, 0, 0)` would keep yesterday's trip "upcoming" for an hour
 * or two after Polish midnight.
 *
 * Copied from abcwspinania (`lib/polishDay.ts`), where a date from the panel's
 * dayOnly picker is stored as noon UTC, a seed writes UTC midnight and older
 * rows Polish midnight. All three fall on the right day in Polish time, so the
 * moment Polish midnight begins is the one boundary that keeps every row of
 * today and drops every row of yesterday, whichever way it was written.
 */

const polishDayFormat = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Warsaw' })

/** The Polish calendar day of an instant, as `YYYY-MM-DD` (sorts as text). */
export function polishDate(instant: Date | number): string {
  return polishDayFormat.format(instant)
}

/**
 * The instant at which `now`'s Polish day began. Poland is UTC+1 or UTC+2, so
 * that midnight is 23:00 or 22:00 UTC the day before; try 22:00 and step to
 * 23:00 when 22:00 still belongs to the previous Polish day (winter). Both
 * daylight-saving switches happen at 01:00 UTC, after midnight, so neither can
 * land between the two candidates.
 */
export function startOfPolishDay(now: Date): Date {
  const [year, month, day] = polishDate(now).split('-').map(Number)
  const twoHoursBefore = Date.UTC(year, month - 1, day) - 2 * 60 * 60 * 1000
  const candidate =
    polishDate(twoHoursBefore) === polishDate(now)
      ? twoHoursBefore
      : twoHoursBefore + 60 * 60 * 1000
  return new Date(candidate)
}
