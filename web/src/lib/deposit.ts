import type { Locale } from '@/i18n/config'
import { formatPrice } from '@/lib/tripFormat'
import { REQUIRED } from '@/lib/tripFields'

/**
 * The deposit (Agata, 25.12.2026): ONE percent for every trip, set in
 * "Ustawienia serwisu", counted from the whole price, the extras included. Pure:
 * the form counts it in the browser as extras are ticked, the server counts it
 * again for the booking (`lib/bookingService.ts`), which keeps the amount AND the
 * percent of the day.
 */

/** Until Agata sets another one, and when the settings cannot be read. */
export const DEFAULT_DEPOSIT_PERCENT = 30

/** Whole złoty, like every amount (`lib/tripFields.ts`); half a złoty goes up. */
export function depositOf(price: number, percent: number): number {
  return Math.round((price * percent) / 100)
}

/**
 * "30% (2097 zł)". The amount alone when the percent does not give it: a booking
 * from before the percent, or one whose price or deposit Agata changed by hand.
 */
export function depositLabel(
  lang: Locale,
  { price, deposit, percent }: { price: number; deposit: number; percent?: number | null },
): string {
  const amount = formatPrice(lang, deposit)
  return percent && depositOf(price, percent) === deposit ? `${percent}% (${amount})` : amount
}

/** The panel's check; refuses an empty field itself (CLAUDE.md, code rule 46). */
export function validateDepositPercent(value: unknown): true | string {
  if (value === null || value === undefined || value === '') return REQUIRED
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 100) {
    return 'Liczba całkowita od 0 do 100, bez znaku %.'
  }
  return true
}
