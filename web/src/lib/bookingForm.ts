import { normalizeEmail, parseBookingSource, type BookingSource } from '@/lib/bookings'

/**
 * The booking form's fields and their check — pure, so `node --test` covers
 * it and the server action is the only caller (rule 14: validation on the
 * server; the browser's own `required` is a convenience, never the check).
 *
 * The fields are what the CONTRACT needs (stage 3, a Polish package-travel
 * contract): who travels — name, birth date, home address — and how to reach
 * them. No PESEL: participants are adults (decided 18.12.2026), and a birth
 * date is what the insurance asks for. A participant abroad has no Polish
 * postcode, so the address is checked for presence and length only.
 */

export const TEXT_FIELDS = [
  'firstName',
  'lastName',
  'email',
  'phone',
  'birthDate',
  'street',
  'postalCode',
  'city',
  'country',
  'companion',
  'message',
] as const

export type TextField = (typeof TEXT_FIELDS)[number]

const OPTIONAL: readonly TextField[] = ['companion', 'message']

/** Longest accepted value; the panel's fields carry the same limits. */
export const MAX_LENGTH: Record<TextField, number> = {
  firstName: 60,
  lastName: 80,
  email: 254,
  phone: 30,
  birthDate: 10,
  street: 120,
  postalCode: 12,
  city: 80,
  country: 60,
  companion: 200,
  message: 1000,
}

export type FieldError =
  'required' | 'tooLong' | 'email' | 'phone' | 'birthDate' | 'adult' | 'consent' | 'terms' | 'sfi'

/**
 * `source` — "Skąd o nas wiesz?", a list, not a text: an answer off the list
 * (a tampered form) counts as no answer and never stops a booking.
 */
export type BookingValues = Record<TextField, string> & { source: BookingSource | '' }

export interface BookingCheck {
  values: BookingValues
  errors: Partial<Record<TextField | 'consent' | 'terms' | 'sfi', FieldError>>
}

/** Adults only (decided 18.12.2026) — 18 on the trip's FIRST day. */
export const MIN_AGE = 18

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** The same check for every form that takes an address (the booking, the newsletter). */
export function looksLikeEmail(value: string): boolean {
  return value.length <= MAX_LENGTH.email && EMAIL.test(value)
}
// Digits with the usual separators, an optional leading "+": 7–15 digits.
const PHONE = /^\+?[\d\s()./-]+$/

/** The same check for every form that takes a phone number (the booking, the contact form). */
export function looksLikePhone(value: string): boolean {
  const digits = value.replace(/\D/g, '').length
  return PHONE.test(value) && digits >= 7 && digits <= 15
}

/** `YYYY-MM-DD` of a real calendar day, or null. */
export function parseDay(value: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null
  const [year, month, day] = match.slice(1).map(Number) as [number, number, number]
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
    ? { year, month, day }
    : null
}

/** Full years between a birth day and a day, both `YYYY-MM-DD`. */
export function ageOn(birthDay: string, onDay: string): number | null {
  const birth = parseDay(birthDay)
  const on = parseDay(onDay)
  if (!birth || !on) return null
  const hadBirthday = on.month > birth.month || (on.month === birth.month && on.day >= birth.day)
  return on.year - birth.year - (hadBirthday ? 0 : 1)
}

/**
 * Reads and checks the form. `tripStartDay` is the trip's first day in
 * Polish time (`YYYY-MM-DD`, `polishDate`). Values come back trimmed (the
 * email also in lower case), so the form can be shown again as typed.
 *
 * `withTerms`: the terms of participation are published, so the form asks
 * for their acceptance. Until Agata writes them there is nothing to accept,
 * and the box is not shown — nor required. `withSfi`: the same for the Standard
 * Information Form — the organiser must prove she gave it (art. 41 of the
 * package travel act), so the box confirms the participant read it.
 */
export function checkBooking(
  read: (name: string) => unknown,
  tripStartDay: string,
  withTerms: boolean,
  withSfi = false,
): BookingCheck {
  const values = Object.fromEntries(
    TEXT_FIELDS.map((name) => {
      const raw = read(name)
      return [name, typeof raw === 'string' ? raw.trim() : '']
    }),
  ) as BookingValues
  values.email = normalizeEmail(values.email)
  values.source = parseBookingSource(read('source'))

  const errors: BookingCheck['errors'] = {}
  for (const name of TEXT_FIELDS) {
    const value = values[name]
    if (!value) {
      if (!OPTIONAL.includes(name)) errors[name] = 'required'
    } else if (value.length > MAX_LENGTH[name]) {
      errors[name] = 'tooLong'
    }
  }

  if (!errors.email && !EMAIL.test(values.email)) errors.email = 'email'
  if (!errors.phone && !looksLikePhone(values.phone)) errors.phone = 'phone'
  if (!errors.birthDate) {
    const age = ageOn(values.birthDate, tripStartDay)
    // Over 110 is a typo in the year, not a participant.
    if (age === null || age < 0 || age > 110) errors.birthDate = 'birthDate'
    else if (age < MIN_AGE) errors.birthDate = 'adult'
  }

  if (read('consent') !== 'on') errors.consent = 'consent'
  if (withTerms && read('terms') !== 'on') errors.terms = 'terms'
  if (withSfi && read('sfi') !== 'on') errors.sfi = 'sfi'

  return { values, errors }
}

/** The birth day as the panel's date field stores a day: noon UTC, never a day off. */
export function birthDateForStorage(day: string): string {
  return `${day}T12:00:00.000Z`
}
