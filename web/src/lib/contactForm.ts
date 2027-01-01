import { localePath, type Locale } from '@/i18n/config'
import { looksLikeEmail, looksLikePhone } from '@/lib/bookingForm'
import { normalizeEmail } from '@/lib/bookings'
import { CONTACT } from '@/lib/seo'
import { hasWebAddress } from '@/lib/webAddress'

/**
 * The contact form's fields and their check (19.12.2026, from abcwspinania's
 * `/kontakt`) — pure, so `node --test` covers it and the server action is
 * the only caller (rule 14: validation on the server; the browser's
 * `required` is a convenience, never the check).
 *
 * Short on purpose: a name, an address to answer to, a phone if the person
 * prefers a call, what it is about and the message. "What about" is a
 * TRIP from the offer or something else; a trip page's "Zapytaj o wyjazd"
 * arrives with its trip already chosen.
 */

export const CONTACT_TEXT_FIELDS = ['name', 'email', 'phone', 'message'] as const
export type ContactTextField = (typeof CONTACT_TEXT_FIELDS)[number]

const OPTIONAL: readonly ContactTextField[] = ['phone']

/** Longest accepted value; the panel's fields carry the same limits. */
export const CONTACT_MAX_LENGTH: Record<ContactTextField, number> = {
  name: 120,
  email: 254,
  phone: 30,
  message: 4000,
}

/** Shorter than this is not a question yet ("hej") — or a bot's filler. */
export const MIN_MESSAGE_LENGTH = 10

/** "Czego dotyczy" — one list for the form, the panel and Agata's email. */
export const CONTACT_TOPICS = ['trip', 'other'] as const
export type ContactTopic = (typeof CONTACT_TOPICS)[number]

/** The panel's words for each topic (the visitor's are in the dictionaries). */
export const CONTACT_TOPIC_OPTIONS: { label: string; value: ContactTopic }[] = [
  { label: 'Wyjazd z oferty', value: 'trip' },
  { label: 'Inna sprawa', value: 'other' },
]

export type ContactFieldError =
  'required' | 'tooLong' | 'tooShort' | 'link' | 'email' | 'phone' | 'consent'

/**
 * A web address in the NAME: only an outright link. A bare domain passes here,
 * because people sign with a company ("Anna, rowery.pl"). The message is
 * judged by `hasWebAddress`, which refuses a bare domain too.
 */
const LINK_IN_NAME = /https?:\/\/|\bwww\./i

export type ContactValues = Record<ContactTextField, string> & {
  topic: ContactTopic | ''
  /** The chosen trip's id as typed (a string), kept only with the topic "trip". */
  trip: string
}

export interface ContactCheck {
  values: ContactValues
  /** The trip as a number, when the topic is "trip" and one was chosen. */
  tripId: number | null
  errors: Partial<Record<ContactTextField | 'consent', ContactFieldError>>
}

/** A topic off the list (a tampered form) is no topic — never an error. */
export function parseTopic(raw: unknown): ContactTopic | '' {
  return typeof raw === 'string' && (CONTACT_TOPICS as readonly string[]).includes(raw)
    ? (raw as ContactTopic)
    : ''
}

/**
 * A trip id from the form: a positive whole number or nothing. The value
 * comes from the browser — a `NaN` in a relationship would fail the whole
 * save and lose the message.
 */
export function parseTripId(raw: unknown): number | null {
  if (typeof raw !== 'string' || !/^\d{1,9}$/.test(raw)) return null
  const id = Number(raw)
  return id > 0 ? id : null
}

/**
 * Reads and checks the form. Values come back trimmed (the email in lower
 * case), so the form can be shown again as typed after an error.
 */
export function checkContact(read: (name: string) => unknown): ContactCheck {
  const text = (name: string) => {
    const raw = read(name)
    return typeof raw === 'string' ? raw.trim() : ''
  }
  const topic = parseTopic(read('topic'))
  const tripRaw = text('trip')
  const values: ContactValues = {
    name: text('name'),
    email: normalizeEmail(text('email')),
    phone: text('phone'),
    message: text('message'),
    topic,
    trip: tripRaw,
  }

  const errors: ContactCheck['errors'] = {}
  for (const name of CONTACT_TEXT_FIELDS) {
    const value = values[name]
    if (!value) {
      if (!OPTIONAL.includes(name)) errors[name] = 'required'
    } else if (value.length > CONTACT_MAX_LENGTH[name]) {
      errors[name] = 'tooLong'
    }
  }
  // What spam through the form carries (abcwspinania, 29.12.2026). The visitor
  // is told to remove it, never silently dropped — a person may paste a link.
  if (!errors.name && LINK_IN_NAME.test(values.name)) errors.name = 'link'
  if (!errors.message && hasWebAddress(values.message)) errors.message = 'link'
  if (!errors.email && !looksLikeEmail(values.email)) errors.email = 'email'
  if (!errors.phone && values.phone && !looksLikePhone(values.phone)) errors.phone = 'phone'
  if (!errors.message && values.message.length < MIN_MESSAGE_LENGTH) errors.message = 'tooShort'
  if (read('consent') !== 'on') errors.consent = 'consent'

  // A trip left chosen before switching to "Inna sprawa" is not the subject.
  const tripId = topic === 'trip' ? parseTripId(tripRaw) : null
  return { values, tripId, errors }
}

/**
 * The query that preselects a trip — a trip page's "Zapytaj o ten wyjazd".
 * Named per language like the lightbox's (`?zdjecie=` / `?photo=`).
 */
export const CONTACT_TRIP_PARAM: Record<Locale, string> = { pl: 'wyjazd', en: 'trip' }

/** The contact page, with a trip chosen when there is one. */
export function contactHref(lang: Locale, tripSlug?: string): string {
  const path = localePath(lang, CONTACT[lang])
  return tripSlug ? `${path}?${CONTACT_TRIP_PARAM[lang]}=${encodeURIComponent(tripSlug)}` : path
}
