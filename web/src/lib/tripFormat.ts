import type { Locale } from '@/i18n/config'

/**
 * How trip facts read on the site — pure, so `node --test` covers them.
 *
 * Dates are calendar days in POLISH time (rule 25): the panel's dayOnly
 * picker stores noon UTC, and formatting in UTC could move a day near
 * midnight. Money is whole PLN (rule 32).
 */

const INTL_LOCALE: Record<Locale, string> = { pl: 'pl-PL', en: 'en-GB' }

/** "14–21 czerwca 2027", "28 czerwca – 5 lipca 2027"; one day for a one-day trip. */
export function formatDateRange(lang: Locale, start: string, end: string): string {
  return new Intl.DateTimeFormat(INTL_LOCALE[lang], {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Europe/Warsaw',
  }).formatRange(new Date(start), new Date(end))
}

/**
 * The compact form for the home page's strip of dates: numeric in Polish
 * ("20–27.03.2027", "28.06–05.07.2027"), a short month in English ("20–27 Mar
 * 2027" — "20/03/2027 – 27/03/2027" reads as a sum). Polish days (rule 25).
 */
export function formatDateRangeShort(lang: Locale, start: string, end: string): string {
  const options: Intl.DateTimeFormatOptions =
    lang === 'pl'
      ? { day: 'numeric', month: '2-digit', year: 'numeric' }
      : { day: 'numeric', month: 'short', year: 'numeric' }
  return new Intl.DateTimeFormat(INTL_LOCALE[lang], {
    ...options,
    timeZone: 'Europe/Warsaw',
  }).formatRange(new Date(start), new Date(end))
}

/** "Październik 2026" / "October 2026" — for a finished trip, where the days no longer matter. */
export function formatMonth(lang: Locale, date: string): string {
  const month = new Intl.DateTimeFormat(INTL_LOCALE[lang], {
    month: 'long',
    year: 'numeric',
    timeZone: 'Europe/Warsaw',
  }).format(new Date(date))
  return month.charAt(0).toLocaleUpperCase(INTL_LOCALE[lang]) + month.slice(1)
}

/**
 * "4 990 zł" / "PLN 4,990". Grouping ALWAYS: Polish convention leaves a
 * four-digit number unspaced ("4990 zł"), which next to "14 990 zł" on the
 * same list reads as a different kind of number.
 */
export function formatPrice(lang: Locale, amount: number): string {
  return new Intl.NumberFormat(INTL_LOCALE[lang], {
    style: 'currency',
    currency: 'PLN',
    maximumFractionDigits: 0,
    useGrouping: 'always',
  }).format(amount)
}

/** "520 km", "9 800 m" — a whole number with its unit. */
export function formatMeasure(lang: Locale, value: number, unit: 'km' | 'm'): string {
  return `${new Intl.NumberFormat(INTL_LOCALE[lang], { useGrouping: 'always' }).format(value)} ${unit}`
}

/** Days on the trip, counting both ends: 14–21 June is 8 days. */
export function tripDays(start: string, end: string): number {
  const day = (value: string) =>
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Warsaw' }).format(new Date(value))
  const ms = Date.parse(day(end)) - Date.parse(day(start))
  return Math.round(ms / 86_400_000) + 1
}

const DAY_WORDS: Record<Locale, { one: string; other: string }> = {
  pl: { one: 'dzień', other: 'dni' },
  en: { one: 'day', other: 'days' },
}

/** "1 dzień", "8 dni" / "1 day", "8 days" — Polish has only these two forms for days. */
export function formatDayCount(lang: Locale, count: number): string {
  return `${count} ${count === 1 ? DAY_WORDS[lang].one : DAY_WORDS[lang].other}`
}
