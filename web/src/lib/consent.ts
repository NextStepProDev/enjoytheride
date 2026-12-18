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
 * Change the wording — change `BOOKING_CONSENT_VERSION` (a date), so the
 * clauses can be told apart in the database. The privacy policy (stage 4)
 * will say the rest: legal basis, retention, rights.
 */
export const BOOKING_CONSENT_VERSION = '2026-12-18'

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
    'Wyrażam zgodę na przetwarzanie moich danych osobowych (imię, nazwisko, data ' +
    'urodzenia, adres, e-mail, telefon) w celu zapisu na wybrany wyjazd, kontaktu ' +
    'w jego sprawie oraz zawarcia i wykonania umowy o udział w imprezie turystycznej. ' +
    `Administratorem danych jest ${controller}. Zgodę mogę wycofać w każdej chwili, ` +
    'odpowiadając na mail potwierdzający zapis.',
  en: (controller) =>
    'I agree to the processing of my personal data (first and last name, date of ' +
    'birth, address, email, phone) to book the chosen trip, to be contacted about ' +
    'it, and to conclude and perform the package travel contract. The data ' +
    `controller is ${controller}. I can withdraw this consent at any time by ` +
    'replying to the booking confirmation email.',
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
