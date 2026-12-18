import type { Locale } from '@/i18n/config'
import { BRAND } from '@/lib/site'

/**
 * The consent under the booking form — rule 16: saved as TEXT + version, the
 * SAME string under the checkbox and in the database, in both languages.
 * If the clause lived separately in the view and in the write path, a change
 * of wording would leave no way to show what a given person agreed to.
 *
 * Built from one function for the page and for the server action, with the
 * organiser's details from the panel (`site-config` → company): the action
 * builds it again at the moment of saving, never takes it from the request.
 *
 * Change the wording — change `BOOKING_CONSENT_VERSION`, so the clauses can
 * be told apart in the database.
 *
 * Since 18.12.2026 (stage 4) it is an ACKNOWLEDGEMENT, not a consent: the
 * booking is a contract, so its legal basis is art. 6(1)(b) GDPR. A consent
 * one "can withdraw at any time" pretended the trip depended on it — and a
 * withdrawal would have left no basis for data the contract and the tax
 * law still need. The privacy policy (`components/pages/PrivacyPolicyPage`)
 * says the rest; the words `PRIVACY_LINK_TEXT` become its link on the form,
 * while the stored text stays plain.
 */
export const BOOKING_CONSENT_VERSION = '2026-12-18b'

/** The words of the clause the form turns into a link to the privacy policy. */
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

const TEXT: Record<Locale, (controller: string) => string> = {
  pl: (controller) =>
    `Zapoznałem(-am) się z ${PRIVACY_LINK_TEXT.pl}. Przyjmuję do wiadomości, że ` +
    'moje dane (imię, nazwisko, data urodzenia, adres, e-mail, telefon) są ' +
    'przetwarzane w celu przyjęcia zapisu na wybrany wyjazd, kontaktu w jego ' +
    'sprawie oraz zawarcia i wykonania umowy o udział w imprezie turystycznej. ' +
    `Administratorem danych jest ${controller}.`,
  en: (controller) =>
    `I have read the ${PRIVACY_LINK_TEXT.en}. I understand that my data (first ` +
    'and last name, date of birth, address, email, phone) is processed to take ' +
    'my booking for the chosen trip, to contact me about it, and to conclude and ' +
    `perform the package travel contract. The data controller is ${controller}.`,
}

/** The clause as the participant reads it under the form. */
export function bookingConsentText(lang: Locale, company: Controller | null | undefined): string {
  return TEXT[lang](controllerLine(company))
}

/** What goes into the database: the version, the language and the text, so the row stands alone. */
export function bookingConsentForStorage(
  lang: Locale,
  company: Controller | null | undefined,
): string {
  return `[${BOOKING_CONSENT_VERSION} ${lang}] ${bookingConsentText(lang, company)}`
}
