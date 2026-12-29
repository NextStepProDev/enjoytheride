/**
 * Validation of the numbers on a trip (`collections/Trips.ts`). Pure, so
 * `node --test` covers it without Payload.
 *
 * Money is in WHOLE złoty (PLN only — decided 12.12.2026): Agata types what
 * the participant pays, and a later Stripe Checkout multiplies by 100 itself.
 * A fractional amount is refused instead of rounded, so the panel never shows
 * one number and the contract another.
 *
 * Each function returns `true` or the Polish message the panel shows under
 * the field. ⚠️ A field's own `validate` REPLACES Payload's, the check of
 * `required` included: a trip could be published without a price (found
 * 24.12.2026). So a check used on a required field takes the field's settings
 * and refuses an empty value itself; saving a draft runs none of them.
 */

type Validation = true | string

/** What Payload passes next to the value — only what is read here. */
interface FieldSettings {
  required?: boolean
}

export const REQUIRED = 'To pole jest wymagane.'

function isEmpty(value: unknown): boolean {
  return value === null || value === undefined || value === ''
}

export function validateWholeAmount(value: unknown, field: FieldSettings = {}): Validation {
  if (isEmpty(value)) return field.required ? REQUIRED : true
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    return 'Pełne złote, bez groszy — liczba całkowita, zero lub więcej.'
  }
  return true
}

export function validatePlaces(value: unknown, field: FieldSettings = {}): Validation {
  if (isEmpty(value)) return field.required ? REQUIRED : true
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
    return 'Liczba miejsc to liczba całkowita, co najmniej 1.'
  }
  return true
}

/** From how many people the trip goes; optional, and never more than its places. */
export function validateMinParticipants(value: unknown, places: unknown): Validation {
  if (isEmpty(value)) return true
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
    return 'Liczba całkowita, co najmniej 1.'
  }
  if (typeof places === 'number' && value > places) {
    return 'Nie może być większa niż liczba miejsc.'
  }
  return true
}

/** One of the five steps (`lib/difficulty.ts`), or none. */
export function validateDifficulty(value: unknown): Validation {
  if (isEmpty(value)) return true
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > 5) {
    return 'Liczba całkowita od 1 do 5.'
  }
  return true
}

/** Distance and climbing: optional, whole kilometres / metres, never negative. */
export function validateWholeMeasure(value: unknown): Validation {
  if (isEmpty(value)) return true
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    return 'Liczba całkowita, zero lub więcej.'
  }
  return true
}
