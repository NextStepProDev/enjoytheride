import type { Locale } from '@/i18n/config'
import { BRAND } from '@/lib/site'

/**
 * The consent under the booking form — rule 16: saved as TEXT + version, the
 * SAME string under the checkbox and in the database, in both languages, so
 * what a given person agreed to can always be shown. Built by one function
 * for the page and for the server action, which builds it again at the
 * moment of saving, never takes it from the request.
 *
 * Change the wording — change `BOOKING_CONSENT_VERSION`.
 *
 * The wording is Agata's (21.12.2026), the controller and a lawyer: sending
 * the form does not conclude the contract — that happens with the payment —
 * and she processes the data from the moment the form arrives, so it rests
 * on this consent. (18.12–21.12.2026 it was an acknowledgement of the
 * privacy policy, version `2026-12-18b`; rows saved then keep that text.)
 * The words `BOOKING_PRIVACY_LINK_TEXT` become the policy's link on the
 * form, while the stored text stays plain.
 */
export const BOOKING_CONSENT_VERSION = '2026-12-21'

/** The words of the booking clause the form turns into a link to the privacy policy. */
export const BOOKING_PRIVACY_LINK_TEXT: Record<Locale, string> = {
  pl: 'Polityką prywatności',
  en: 'Privacy Policy',
}

/** The same in the contact and newsletter clauses, which keep their own wording. */
export const PRIVACY_LINK_TEXT: Record<Locale, string> = {
  pl: 'polityką prywatności',
  en: 'privacy policy',
}

export interface Controller {
  name?: string | null
  street?: string | null
  postalCode?: string | null
  city?: string | null
}

/** "Name, street, postcode town" — the parts that are filled in; the brand without a name. */
export function controllerLine(company: Controller | null | undefined): string {
  const town = [company?.postalCode, company?.city]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(' ')
  return [company?.name?.trim() || BRAND, company?.street?.trim(), town].filter(Boolean).join(', ')
}

const BOOKING_TEXT: Record<Locale, string> = {
  pl:
    'Wyrażam zgodę na przetwarzanie moich danych osobowych w celu realizacji zamówienia, ' +
    `zgodnie z ${BOOKING_PRIVACY_LINK_TEXT.pl}.`,
  en:
    'I consent to the processing of my personal data for the purpose of carrying out my ' +
    `booking, in accordance with the ${BOOKING_PRIVACY_LINK_TEXT.en}.`,
}

/** The clause as the participant reads it under the form. */
export function bookingConsentText(lang: Locale): string {
  return BOOKING_TEXT[lang]
}

/** What goes into the database: the version, the language and the text, so the row stands alone. */
export function bookingConsentForStorage(lang: Locale): string {
  return `[${BOOKING_CONSENT_VERSION} ${lang}] ${bookingConsentText(lang)}`
}

/**
 * The newsletter's own consent (stage 6, 18.12.2026) — marketing, so a real
 * consent (art. 6(1)(a) GDPR and the Polish electronic communications act),
 * apart from the booking's consent: someone who booked a trip has
 * not agreed to promotions. Same rule 16: TEXT + version, one string under
 * the checkbox and in the database. Change the words — change the version.
 */
export const NEWSLETTER_CONSENT_VERSION = '2026-12-18'

const NEWSLETTER_TEXT: Record<Locale, (controller: string) => string> = {
  pl: (controller) =>
    'Chcę dostawać e-mailem newsletter: informacje o nowych wyjazdach, terminach ' +
    'i promocjach. Mogę się wypisać w każdej chwili linkiem w każdej wiadomości. ' +
    `Administratorem danych jest ${controller}. Zapoznałem(-am) się z ${PRIVACY_LINK_TEXT.pl}.`,
  en: (controller) =>
    'I want to receive the newsletter by email: news of new trips, dates and ' +
    'offers. I can unsubscribe at any time with the link in every message. ' +
    `The data controller is ${controller}. I have read the ${PRIVACY_LINK_TEXT.en}.`,
}

/** The clause as the visitor reads it next to the newsletter form. */
export function newsletterConsentText(
  lang: Locale,
  company: Controller | null | undefined,
): string {
  return NEWSLETTER_TEXT[lang](controllerLine(company))
}

/** What goes into the database: version, language, text — the row stands alone. */
export function newsletterConsentForStorage(
  lang: Locale,
  company: Controller | null | undefined,
): string {
  return `[${NEWSLETTER_CONSENT_VERSION} ${lang}] ${newsletterConsentText(lang, company)}`
}

/**
 * The contact form's clause (19.12.2026) — unlike the booking's, an
 * ACKNOWLEDGEMENT, not a consent: answering a message someone sent us is our
 * legitimate interest, or a step before a contract they asked about (art.
 * 6(1)(f) and (b) GDPR), so nothing here pretends it could be withdrawn.
 * Same rule 16: TEXT + version, one string under the checkbox and in the
 * database. Change the words — change the version.
 */
export const CONTACT_CONSENT_VERSION = '2026-12-19'

const CONTACT_TEXT: Record<Locale, (controller: string) => string> = {
  pl: (controller) =>
    `Zapoznałem(-am) się z ${PRIVACY_LINK_TEXT.pl}. Przyjmuję do wiadomości, że ` +
    'moje dane (imię i nazwisko, e-mail, telefon, jeśli go podam, i treść ' +
    'wiadomości) są przetwarzane, żeby odpowiedzieć na tę wiadomość. ' +
    `Administratorem danych jest ${controller}.`,
  en: (controller) =>
    `I have read the ${PRIVACY_LINK_TEXT.en}. I understand that my data (name, ` +
    'email, phone if I give it, and the message) is processed to answer this ' +
    `message. The data controller is ${controller}.`,
}

/** The clause as the visitor reads it under the contact form. */
export function contactConsentText(lang: Locale, company: Controller | null | undefined): string {
  return CONTACT_TEXT[lang](controllerLine(company))
}

/** What goes into the database: version, language, text — the row stands alone. */
export function contactConsentForStorage(
  lang: Locale,
  company: Controller | null | undefined,
): string {
  return `[${CONTACT_CONSENT_VERSION} ${lang}] ${contactConsentText(lang, company)}`
}
