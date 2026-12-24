import type { Locale } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries/index'
import { extraLabel } from '@/lib/extras'
import { formatPrice } from '@/lib/tripFormat'

/**
 * A booking's extras in words — for the emails, the contract and the Excel
 * list. Apart from `lib/extras.ts`, which the form takes to the browser: this
 * one reads both dictionaries. Pure, so `node --test` covers it.
 */

/** One row of `Bookings.extras`. */
export interface BookedExtra {
  id?: string | null
  name: string
  option?: string | null
  price: number
  /** As the participant read it, in their language. */
  label?: string | null
}

const inPolish = ({ name, option }: BookedExtra) => extraLabel(name, option)

/** "Rower: M — 600 zł" for each, in Polish: Agata's email, the contract, Excel. */
export function polishExtras(extras: readonly BookedExtra[] | null | undefined): string[] {
  return (extras ?? []).map((extra) => `${inPolish(extra)} — ${charge('pl', extra.price)}`)
}

/** The same for the participant; an extra added in the panel has only its Polish name. */
export function participantExtras(
  lang: Locale,
  extras: readonly BookedExtra[] | null | undefined,
): string[] {
  return (extras ?? []).map(
    (extra) => `${extra.label || inPolish(extra)} — ${charge(lang, extra.price)}`,
  )
}

function charge(lang: Locale, price: number): string {
  return price ? formatPrice(lang, price) : getDictionary(lang).trips.free
}

/**
 * The rows as a save in the panel leaves them. `label` is hidden there, so a
 * size corrected from M to L would keep saying M in the participant's email:
 * a row whose name or option changed, or a new (duplicated) one, loses it.
 */
export function withCurrentLabels<T extends BookedExtra>(
  rows: readonly T[],
  before: readonly BookedExtra[] | null | undefined,
): T[] {
  return rows.map((row) => {
    const old = before?.find(({ id }) => id && id === row.id)
    return old && inPolish(old) === inPolish(row) ? row : { ...row, label: null }
  })
}
