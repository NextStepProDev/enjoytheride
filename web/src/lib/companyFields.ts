/**
 * Validation of the company details in `globals/SiteConfig.ts` — the legal
 * identity printed in the footer, the contract (stage 3) and the privacy
 * policy (stage 4). Pure, so `node --test` covers it without Payload.
 *
 * Numbers are checked against their CHECKSUMS, not only their length: one
 * mistyped digit in a NIP would otherwise go straight into every contract.
 * Stored as bare digits (no dashes or spaces), so the contract and the footer
 * format them one way.
 *
 * Each function returns `true` or the Polish message the panel shows under
 * the field. Empty values pass: the details arrive piece by piece.
 */

type Validation = true | string

function isEmpty(value: unknown): boolean {
  return value === null || value === undefined || value === ''
}

function checksum(digits: string, weights: number[]): number {
  return weights.reduce((sum, weight, i) => sum + weight * Number(digits[i]), 0) % 11
}

const NIP_WEIGHTS = [6, 5, 7, 2, 3, 4, 5, 7, 6]
const REGON9_WEIGHTS = [8, 9, 2, 3, 4, 5, 6, 7]
const REGON14_WEIGHTS = [2, 4, 8, 5, 0, 9, 7, 3, 6, 1, 2, 4, 8]

export function isValidNip(nip: string): boolean {
  if (!/^\d{10}$/.test(nip)) return false
  const control = checksum(nip, NIP_WEIGHTS)
  return control !== 10 && control === Number(nip[9])
}

/** REGON has 9 digits (a business) or 14 (a local unit); 10 as remainder means 0. */
export function isValidRegon(regon: string): boolean {
  const weights = regon.length === 9 ? REGON9_WEIGHTS : regon.length === 14 ? REGON14_WEIGHTS : null
  if (!weights || !/^\d+$/.test(regon)) return false
  return checksum(regon, weights) % 10 === Number(regon[regon.length - 1])
}

export function validateNip(value: unknown): Validation {
  if (isEmpty(value)) return true
  if (typeof value !== 'string' || !/^\d{10}$/.test(value)) {
    return 'NIP to 10 cyfr.'
  }
  return isValidNip(value)
    ? true
    : 'Ten NIP ma błędną cyfrę kontrolną — sprawdź, czy nie ma literówki.'
}

export function validateRegon(value: unknown): Validation {
  if (isEmpty(value)) return true
  if (typeof value !== 'string' || !/^(\d{9}|\d{14})$/.test(value)) {
    return 'REGON to 9 albo 14 cyfr.'
  }
  return isValidRegon(value)
    ? true
    : 'Ten REGON ma błędną cyfrę kontrolną — sprawdź, czy nie ma literówki.'
}

export function validatePostalCode(value: unknown): Validation {
  if (isEmpty(value)) return true
  if (typeof value !== 'string' || !/^\d{2}-\d{3}$/.test(value)) {
    return 'Kod pocztowy w formacie 00-000.'
  }
  return true
}

/**
 * Typed with dashes or spaces ("952-186-61-26") → bare digits, before the
 * validation runs. Anything that is not a string is passed through untouched.
 */
export function digitsOnly(value: unknown): unknown {
  return typeof value === 'string' ? value.replace(/[\s-]/g, '') : value
}
