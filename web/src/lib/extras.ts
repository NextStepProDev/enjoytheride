import type { Trip } from '@/payload-types'

/**
 * A trip's extras as the page, the form and the server read them. Pure: the
 * form counts the sum with these in the browser, the server counts it again
 * from the trip (`lib/bookingService.ts`) and never trusts the browser's.
 */

export interface OfferedExtra {
  id: number
  name: string
  note: string | null
  /** Whole PLN for the whole trip; 0 = no extra charge. */
  price: number
  options: { id: string; label: string }[]
}

/** What a person ticked: the extra, and the option's id where there is a choice. */
export interface ChosenExtra {
  id: number
  option: string
}

/**
 * What the form showed, sent back with it (a hidden field): the price, the
 * deposit and every extra offered. The server compares it with the trip as it
 * is now — a price raised or an extra withdrawn while somebody was filling in
 * the form is shown to them first, never booked in silence.
 */
export const OFFER_FIELD = 'offer'
export function offerKey(
  trip: { price: number; deposit?: number | null },
  offered: readonly OfferedExtra[],
): string {
  return JSON.stringify([
    trip.price,
    trip.deposit ?? 0,
    offered.map(({ id, price, options }) => [id, price, options.map((option) => option.id)]),
  ])
}

export const extraField = (id: number) => `extra-${id}`
export const extraOptionField = (id: number) => `extra-${id}-option`

/**
 * The extras a trip offers, in the trip's order, in the language it was read
 * in (depth 1). One not translated yet is left out, like an untranslated row
 * of a page: its name, or every option of its choice.
 */
export function offeredExtras(trip: Pick<Trip, 'extras'>): OfferedExtra[] {
  const offered = new Map<number, OfferedExtra>()
  for (const row of trip.extras ?? []) {
    const extra = row.extra
    if (!extra || typeof extra !== 'object' || !extra.name?.trim() || offered.has(extra.id))
      continue
    const rows = extra.options ?? []
    const options = rows.flatMap(({ id, label }) =>
      id && label?.trim() ? [{ id, label: label.trim() }] : [],
    )
    if (rows.length > 0 && options.length === 0) continue
    offered.set(extra.id, {
      id: extra.id,
      name: extra.name.trim(),
      note: extra.note?.trim() || null,
      price: row.price ?? extra.price ?? 0,
      options,
    })
  }
  return [...offered.values()]
}

/** The ticked ones, from the form; an option off the list counts as none. */
export function readExtras(
  read: (name: string) => unknown,
  offered: readonly OfferedExtra[],
): ChosenExtra[] {
  return offered
    .filter(({ id }) => read(extraField(id)))
    .map(({ id, options }) => {
      const option = read(extraOptionField(id))
      return { id, option: options.some((one) => one.id === option) ? String(option) : '' }
    })
}

/** Ticked, with a choice to make, and nothing chosen. */
export function lacksOption(extra: OfferedExtra, chosen: readonly ChosenExtra[]): boolean {
  return extra.options.length > 0 && chosen.some(({ id, option }) => id === extra.id && !option)
}

/** "Bike hire: M" */
export function extraLabel(name: string, option: string | null | undefined): string {
  return option ? `${name}: ${option}` : name
}
