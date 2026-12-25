import { isValidNip } from '@/lib/companyFields'
import { normalizeEmail, parseBookingSource, type BookingSource } from '@/lib/bookings'
import { lacksOption, readExtras, type ChosenExtra, type OfferedExtra } from '@/lib/extras'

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

/** Hidden, sent when the page told that the places are taken (`lib/bookingAction.ts`). */
export const WAITLIST_FIELD = 'waitlist'

export const TEXT_FIELDS = [
  'firstName',
  'lastName',
  'email',
  'phonePrefix',
  'phone',
  'birthDate',
  'birthDay',
  'birthMonth',
  'birthYear',
  'street',
  'houseNumber',
  'apartmentNumber',
  'postalCode',
  'city',
  'country',
  'emergencyName',
  'emergencyPhone',
  'invoiceName',
  'invoiceStreet',
  'invoicePostalCode',
  'invoiceCity',
  'invoiceNip',
  'discountCode',
  'companion',
  'message',
] as const

export type TextField = (typeof TEXT_FIELDS)[number]

/**
 * Fields a person may leave empty. The invoice block is optional AS A WHOLE:
 * once any of it is filled, `checkBooking` asks for the rest (not the NIP —
 * a private person may want an invoice too). The prefix is a list with a
 * default; an answer off it counts as no prefix.
 */
const OPTIONAL: readonly TextField[] = [
  'phonePrefix',
  'birthDay',
  'birthMonth',
  'birthYear',
  'apartmentNumber',
  'invoiceName',
  'invoiceStreet',
  'invoicePostalCode',
  'invoiceCity',
  'invoiceNip',
  'discountCode',
  'companion',
  'message',
]

/** The invoice block: filled in part → the name and the address are needed. */
const INVOICE_REQUIRED = [
  'invoiceName',
  'invoiceStreet',
  'invoicePostalCode',
  'invoiceCity',
] as const

/**
 * Country calling codes the phone's list offers: Poland first, then Europe,
 * the US with Canada and Australia, by code. A number typed with its own "+"
 * or "00" ignores the list, and the hint under the field says so — a country
 * missing here is never a dead end. One row per prefix: the list picks its
 * choice by the value.
 */
export const PHONE_PREFIXES = [
  { code: 'PL', dial: '+48' },
  { code: 'AD', dial: '+376' },
  { code: 'AL', dial: '+355' },
  { code: 'AT', dial: '+43' },
  { code: 'AU', dial: '+61' },
  { code: 'BA', dial: '+387' },
  { code: 'BE', dial: '+32' },
  { code: 'BG', dial: '+359' },
  { code: 'BY', dial: '+375' },
  { code: 'CH', dial: '+41' },
  { code: 'CY', dial: '+357' },
  { code: 'CZ', dial: '+420' },
  { code: 'DE', dial: '+49' },
  { code: 'DK', dial: '+45' },
  { code: 'EE', dial: '+372' },
  { code: 'ES', dial: '+34' },
  { code: 'FI', dial: '+358' },
  { code: 'FR', dial: '+33' },
  { code: 'GB', dial: '+44' },
  { code: 'GR', dial: '+30' },
  { code: 'HR', dial: '+385' },
  { code: 'HU', dial: '+36' },
  { code: 'IE', dial: '+353' },
  { code: 'IS', dial: '+354' },
  { code: 'IT', dial: '+39' },
  { code: 'LI', dial: '+423' },
  { code: 'LT', dial: '+370' },
  { code: 'LU', dial: '+352' },
  { code: 'LV', dial: '+371' },
  { code: 'MC', dial: '+377' },
  { code: 'MD', dial: '+373' },
  { code: 'ME', dial: '+382' },
  { code: 'MK', dial: '+389' },
  { code: 'MT', dial: '+356' },
  { code: 'NL', dial: '+31' },
  { code: 'NO', dial: '+47' },
  { code: 'PT', dial: '+351' },
  { code: 'RO', dial: '+40' },
  { code: 'RS', dial: '+381' },
  { code: 'RU', dial: '+7' },
  { code: 'SE', dial: '+46' },
  { code: 'SI', dial: '+386' },
  { code: 'SK', dial: '+421' },
  { code: 'SM', dial: '+378' },
  { code: 'TR', dial: '+90' },
  { code: 'UA', dial: '+380' },
  { code: 'US/CA', dial: '+1' },
  { code: 'XK', dial: '+383' },
] as const

export const DEFAULT_PHONE_PREFIX = '+48'

/** Longest accepted value; the panel's fields carry the same limits. */
export const MAX_LENGTH: Record<TextField, number> = {
  firstName: 60,
  lastName: 80,
  email: 254,
  phonePrefix: 5,
  phone: 30,
  birthDate: 10,
  birthDay: 2,
  birthMonth: 2,
  birthYear: 4,
  street: 120,
  houseNumber: 15,
  apartmentNumber: 15,
  postalCode: 12,
  city: 80,
  country: 60,
  emergencyName: 120,
  emergencyPhone: 30,
  invoiceName: 160,
  invoiceStreet: 160,
  invoicePostalCode: 12,
  invoiceCity: 80,
  invoiceNip: 20,
  discountCode: 40,
  companion: 200,
  message: 1000,
}

export type FieldError =
  | 'required'
  | 'tooLong'
  | 'link'
  | 'email'
  | 'phone'
  | 'birthDate'
  | 'adult'
  | 'nip'
  | 'consent'
  | 'terms'
  | 'sfi'
  | 'option'

/**
 * `source` — "Skąd o nas wiesz?", a list, not a text: an answer off the list
 * (a tampered form) counts as no answer and never stops a booking.
 */
export type BookingValues = Record<TextField, string> & {
  source: BookingSource | ''
  /** Voluntary consents — kept so a refused form shows the boxes as they were. */
  image: boolean
  marketing: boolean
  /** What was ticked of the trip's extras (`lib/extras.ts`). */
  extras: ChosenExtra[]
}

export interface BookingCheck {
  values: BookingValues
  errors: Partial<Record<TextField | 'consent' | 'terms' | 'sfi' | 'extras', FieldError>>
}

/** Adults only (decided 18.12.2026) — 18 on the trip's FIRST day. */
export const MIN_AGE = 18

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * The participant's name goes into an email sent to whatever address was typed
 * next to it, so a web or e-mail address in it would be a stranger's link from
 * our domain (audit, 22.12.2026). Any dot followed by two letters counts, so no
 * list of domain endings has to be complete; "J.R." and "St. John" are names.
 * Only these two: every other field reaches the owner alone, and a company may
 * be called "Allegro.pl Sp. z o.o.".
 */
const NAMES_IN_EMAIL = ['firstName', 'lastName']
const LINK = /\.\p{L}{2}|[@/:]/u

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

/**
 * What the phone field is stored as: the prefix and the number in one string,
 * as the panel, the contract and the export show it. A number typed with its
 * own "+", or "00" for it, stands alone (the list is then ignored).
 */
export function combinePhone(prefix: string, number: string): string {
  const typed = number.trim().replace(/^00\s*/, '+')
  if (!typed || typed.startsWith('+')) return typed
  return prefix ? `${prefix} ${typed}` : typed
}

/** A NIP as people type it — "123-456-32-18", "PL 1234563218" — to its ten digits. */
export function nipDigits(value: string): string {
  return value.replace(/^\s*PL/i, '').replace(/[\s-]/g, '')
}

/**
 * The date of birth as three plain number fields (day, month, year) — the
 * browser's own date picker made people click through months to reach a
 * birth year. Digits only; the parts are put together as `YYYY-MM-DD`, and
 * a part that is not a number leaves the text as it is, so `parseDay` refuses it.
 */
export function composeBirthDate(day: string, month: string, year: string): string {
  const digits = (value: string) => /^\d{1,4}$/.test(value)
  if (![day, month, year].every(digits) || year.length !== 4) return [year, month, day].join('-')
  return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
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
  offered: readonly OfferedExtra[] = [],
): BookingCheck {
  const values = Object.fromEntries(
    TEXT_FIELDS.map((name) => {
      const raw = read(name)
      return [name, typeof raw === 'string' ? raw.trim() : '']
    }),
  ) as unknown as BookingValues
  // The three fields of the page; a plain `birthDate` (an older form, a
  // test) is used when none of them came.
  if (values.birthDay || values.birthMonth || values.birthYear) {
    values.birthDate = composeBirthDate(values.birthDay, values.birthMonth, values.birthYear)
  }
  values.email = normalizeEmail(values.email)
  values.source = parseBookingSource(read('source'))
  values.image = read('image') === 'on'
  values.marketing = read('marketing') === 'on'
  values.extras = readExtras(read, offered)
  if (!PHONE_PREFIXES.some((p) => p.dial === values.phonePrefix)) values.phonePrefix = ''
  values.discountCode = values.discountCode.toUpperCase()

  const errors: BookingCheck['errors'] = {}
  for (const name of TEXT_FIELDS) {
    const value = values[name]
    if (!value) {
      if (!OPTIONAL.includes(name)) errors[name] = 'required'
    } else if (value.length > MAX_LENGTH[name]) {
      errors[name] = 'tooLong'
    } else if (NAMES_IN_EMAIL.includes(name) && LINK.test(value)) {
      errors[name] = 'link'
    }
  }

  if (!errors.email && !EMAIL.test(values.email)) errors.email = 'email'
  // The number alone is judged too: with the prefix added, a stub like
  // "600 100" would pass the digit count.
  if (
    !errors.phone &&
    !(
      looksLikePhone(values.phone) && looksLikePhone(combinePhone(values.phonePrefix, values.phone))
    )
  ) {
    errors.phone = 'phone'
  }
  if (!errors.emergencyPhone && !looksLikePhone(values.emergencyPhone)) {
    errors.emergencyPhone = 'phone'
  }

  // The invoice block: optional, but whole once started (a NIP is checked
  // when given, not demanded).
  const invoiceStarted = [...INVOICE_REQUIRED, 'invoiceNip' as const].some((name) => values[name])
  if (invoiceStarted) {
    for (const name of INVOICE_REQUIRED) if (!values[name]) errors[name] = 'required'
  }
  if (values.invoiceNip && !errors.invoiceNip) {
    const nip = nipDigits(values.invoiceNip)
    if (!isValidNip(nip)) errors.invoiceNip = 'nip'
    else values.invoiceNip = nip
  }
  if (!errors.birthDate) {
    const age = ageOn(values.birthDate, tripStartDay)
    // Over 110 is a typo in the year, not a participant.
    if (age === null || age < 0 || age > 110) errors.birthDate = 'birthDate'
    else if (age < MIN_AGE) errors.birthDate = 'adult'
  }

  if (offered.some((extra) => lacksOption(extra, values.extras))) errors.extras = 'option'

  if (read('consent') !== 'on') errors.consent = 'consent'
  if (withTerms && read('terms') !== 'on') errors.terms = 'terms'
  if (withSfi && read('sfi') !== 'on') errors.sfi = 'sfi'

  return { values, errors }
}

/** The birth day as the panel's date field stores a day: noon UTC, never a day off. */
export function birthDateForStorage(day: string): string {
  return `${day}T12:00:00.000Z`
}
