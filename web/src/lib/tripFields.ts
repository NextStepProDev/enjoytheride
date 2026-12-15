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
 * the field. Empty values pass: `required` decides whether a field may be
 * empty, and drafts skip it on purpose.
 */

type Validation = true | string

function isEmpty(value: unknown): boolean {
  return value === null || value === undefined || value === ''
}

export function validateWholeAmount(value: unknown): Validation {
  if (isEmpty(value)) return true
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    return 'Pełne złote, bez groszy — liczba całkowita, zero lub więcej.'
  }
  return true
}

export function validateDeposit(value: unknown, price: unknown): Validation {
  const amount = validateWholeAmount(value)
  if (amount !== true || isEmpty(value)) return amount
  if (typeof price === 'number' && (value as number) > price) {
    return 'Zaliczka nie może być wyższa niż cena wyjazdu.'
  }
  return true
}

export function validatePlaces(value: unknown): Validation {
  if (isEmpty(value)) return true
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
    return 'Liczba miejsc to liczba całkowita, co najmniej 1.'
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
