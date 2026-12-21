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
 * law still need. The privacy policy (Agata's, in the panel) says
 * the rest; the words `PRIVACY_LINK_TEXT` become its link on the form,
 * while the stored text stays plain.
 *
 * On 21.12.2026 Agata briefly switched this to a consent wording (version
 * `2026-12-21`, live in 0.28.1, no booking saved under it) and returned to
 * this acknowledgement herself the same day.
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

/**
 * The newsletter's own consent (stage 6, 18.12.2026) — marketing, so a real
 * consent (art. 6(1)(a) GDPR and the Polish electronic communications act),
 * apart from the booking's acknowledgement: someone who booked a trip has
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
 * The contact form's clause (19.12.2026) — like the booking's, an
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

/**
 * The booking form's voluntary consent to the use of the participant's image
 * (photos and recordings from the trip) — a REAL consent (art. 6(1)(a) GDPR),
 * apart from the booking's acknowledgement: nobody is refused a place for
 * leaving it empty, and it can be withdrawn. Stored only when ticked, TEXT +
 * version (rule 16). ⚠️ A DRAFT of the wording (21.12.2026): Agata's own
 * words, from her 19.12 list, are not in the repository — she confirms or
 * replaces them, and a change of words is a new version.
 */
export const IMAGE_CONSENT_VERSION = '2026-12-21'

const IMAGE_TEXT: Record<Locale, (controller: string) => string> = {
  pl: (controller) =>
    'Wyrażam zgodę na nieodpłatne wykorzystanie mojego wizerunku na zdjęciach i ' +
    'nagraniach z wyjazdu do promocji wyjazdów na stronie internetowej i w mediach ' +
    'społecznościowych. Zgoda jest dobrowolna — jej brak nie wpływa na zapis. ' +
    'Mogę ją wycofać w każdej chwili, pisząc do administratora; wycofanie nie ' +
    'wpływa na zgodność z prawem wcześniejszego wykorzystania. ' +
    `Administratorem danych jest ${controller}.`,
  en: (controller) =>
    'I consent to the free use of my image in photos and recordings from the trip ' +
    'to promote trips on the website and on social media. The consent is voluntary — ' +
    'leaving it out does not affect my booking. I can withdraw it at any time by ' +
    'writing to the controller; withdrawing does not affect the lawfulness of earlier ' +
    `use. The data controller is ${controller}.`,
}

/** The clause as the participant reads it under the form. */
export function imageConsentText(lang: Locale, company: Controller | null | undefined): string {
  return IMAGE_TEXT[lang](controllerLine(company))
}

/** What goes into the database: version, language, text — the row stands alone. */
export function imageConsentForStorage(
  lang: Locale,
  company: Controller | null | undefined,
): string {
  return `[${IMAGE_CONSENT_VERSION} ${lang}] ${imageConsentText(lang, company)}`
}
