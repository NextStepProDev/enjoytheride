import type { Locale } from '@/i18n/config'
import { depositLabel } from '@/lib/deposit'
import { renderEmail, type RenderedEmail } from '@/lib/email/layout'
import { BRAND } from '@/lib/site'
import { formatDateRange, formatPrice } from '@/lib/tripFormat'

/**
 * Email templates — one function per email, each returning a subject and the
 * rendered body (the shape from abcwspinania, `lib/email/templates.ts`).
 *
 * Emails to PARTICIPANTS (stage 2) will keep Polish and English side by side
 * in one `Record<Locale, …>` per template, so a sentence added to one language
 * and forgotten in the other fails the type check. Emails to the owner are
 * Polish only.
 *
 * Pure functions: the caller passes plain values in, which keeps these
 * testable under `node --test` and keeps Payload out of them.
 */

export interface Email extends RenderedEmail {
  subject: string
}

export interface PanelAccountChangedData {
  name?: string | null
  /** What changed — at least one is true. */
  password: boolean
  /** The NEW address, when the address changed; null otherwise. */
  newEmail?: string | null
  changedAt: Date
  /**
   * The address of the panel account that made the change, when it was not
   * the owner. Every panel account can change every other one (no roles), so
   * the owner is told who did it.
   */
  changedBy?: string | null
  /** The panel's "forgot password" screen. */
  forgotUrl: string
}

/**
 * To the owner of a panel account, after its password or address changed in
 * the panel. Payload changes a password WITHOUT asking for the current one, so
 * a session left open on someone else's computer is enough to take the
 * account over; this email is how the owner finds out (abcwspinania,
 * decided 13.10.2026). Polish only: panel accounts are Agata's and Mateusz's.
 */
export function panelAccountChangedEmail(data: PanelAccountChangedData): Email {
  const what =
    data.password && data.newEmail
      ? 'hasło i adres e-mail'
      : data.password
        ? 'hasło'
        : 'adres e-mail'
  const when = new Intl.DateTimeFormat('pl-PL', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: 'Europe/Warsaw',
  }).format(data.changedAt)

  // The panel keeps a full name ("Imię i nazwisko"); the greeting needs the first.
  const firstName = data.name?.trim().split(/\s+/)[0]

  const details: [string, string][] = [['Kiedy', when]]
  if (data.newEmail) details.push(['Nowy adres', data.newEmail])
  if (data.changedBy) details.push(['Zmienione z konta', data.changedBy])

  // After an address change "forgot password" sends its link to the NEW
  // address — after a takeover, the intruder's. Then the way back is a
  // person who can put the address right, not the reset screen.
  const paragraphs = [
    `W panelu strony ${BRAND} zmieniono ${what} Twojego konta. Jeśli to Ty — wszystko w porządku, nic nie musisz robić.`,
    data.newEmail
      ? 'Jeśli to nie Ty — od razu zadzwoń albo napisz do Mateusza. Nie używaj „Nie pamiętasz hasła?”: po zmianie adresu link do nowego hasła poszedłby na nowy adres, nie do Ciebie.'
      : 'Jeśli to nie Ty, ustaw od razu nowe hasło: na ekranie logowania do panelu kliknij „Nie pamiętasz hasła?” i wpisz swój adres. Link do ustawienia hasła przyjdzie na Twoją skrzynkę. Potem daj znać Mateuszowi.',
  ]

  return {
    subject: `Zmieniono ${what} do panelu — ${BRAND}`,
    ...renderEmail({
      lang: 'pl',
      heading: firstName ? `Cześć ${firstName}!` : 'Cześć!',
      paragraphs,
      details,
      action: data.newEmail
        ? undefined
        : { label: 'Nie pamiętasz hasła? Ustaw nowe', href: data.forgotUrl },
      note: 'Ten mail przychodzi przy każdej zmianie hasła lub adresu konta w panelu — także po Twojej własnej.',
    }),
  }
}

/** "Nie pamiętasz hasła?" in the panel. The link works for an hour (Payload's default). */
export function panelResetEmail(url: string): Email {
  return {
    subject: `Nowe hasło do panelu — ${BRAND}`,
    ...renderEmail({
      lang: 'pl',
      heading: 'Ustaw nowe hasło',
      paragraphs: [
        `Ktoś (mamy nadzieję, że Ty) poprosił o nowe hasło do panelu strony ${BRAND}.`,
        'Kliknij przycisk i wpisz nowe hasło, co najmniej 12 znaków. Link działa przez godzinę.',
      ],
      action: { label: 'Ustaw nowe hasło', href: url },
      note: 'To nie Ty? Nic nie rób, hasło zostaje bez zmian.',
    }),
  }
}

// --- Bookings (stage 2) ----------------------------------------------------------

export interface BookingEmailData {
  lang: Locale
  firstName: string
  lastName: string
  tripTitle: string
  startDate: string
  endDate: string
  /** With the extras. */
  price: number
  /** One line each (`lib/bookedExtras.ts`), in the reader's language. */
  extras: string[]
  deposit: number
  /** The percent it was counted with, on a booking that has one. */
  depositPercent?: number | null
  /** A place, or the waiting list. */
  waitlist: boolean
}

const BOOKING_TEXT: Record<
  Locale,
  {
    subject: (trip: string, waitlist: boolean) => string
    greeting: (name: string) => string
    callout: (waitlist: boolean) => string
    paragraphs: (trip: string, waitlist: boolean) => string[]
    trip: string
    dates: string
    price: string
    extras: string
    priceWithExtras: string
    deposit: string
    note: string
  }
> = {
  pl: {
    subject: (trip, waitlist) =>
      waitlist ? `Lista rezerwowa: ${trip}` : `Zapis przyjęty: ${trip}`,
    greeting: (name) => `Cześć ${name}!`,
    callout: (waitlist) =>
      waitlist ? 'Jesteś na liście rezerwowej.' : 'Twoje miejsce jest zarezerwowane.',
    paragraphs: (trip, waitlist) =>
      waitlist
        ? [
            `Dziękujemy za zapis na wyjazd „${trip}”. Wszystkie miejsca są już zajęte, więc wpisaliśmy Cię na listę rezerwową.`,
            'Gdy zwolni się miejsce, odezwiemy się — wtedy prześlemy umowę i dane do wpłaty.',
          ]
        : [`Dziękujemy za zapis na wyjazd „${trip}”.`, 'Wkrótce prześlemy umowę i dane do wpłaty.'],
    trip: 'Wyjazd',
    dates: 'Termin',
    price: 'Cena',
    extras: 'Dodatki',
    priceWithExtras: 'Cena z dodatkami',
    deposit: 'Zaliczka',
    note: 'Chcesz coś zmienić albo zrezygnować? Odpowiedz na tego maila — trafi prosto do nas.',
  },
  en: {
    subject: (trip, waitlist) => (waitlist ? `Waiting list: ${trip}` : `Booking received: ${trip}`),
    greeting: (name) => `Hi ${name}!`,
    callout: (waitlist) => (waitlist ? 'You are on the waiting list.' : 'Your place is reserved.'),
    paragraphs: (trip, waitlist) =>
      waitlist
        ? [
            `Thank you for booking “${trip}”. All places are taken, so we have put you on the waiting list.`,
            'When a place frees up, we will get in touch and send you the contract and the payment details.',
          ]
        : [
            `Thank you for booking “${trip}”.`,
            'We will send you the contract and the payment details shortly.',
          ],
    trip: 'Trip',
    dates: 'Dates',
    price: 'Price',
    extras: 'Extras',
    priceWithExtras: 'Price with extras',
    deposit: 'Deposit',
    note: 'Want to change something or cancel? Reply to this email — it comes straight to us.',
  },
}

/** To the participant, in their language, right after booking. */
export function bookingReceivedEmail(data: BookingEmailData): Email {
  const t = BOOKING_TEXT[data.lang]
  const details: [string, string][] = [
    [t.trip, data.tripTitle],
    [t.dates, formatDateRange(data.lang, data.startDate, data.endDate)],
  ]
  const withExtras = data.extras.length > 0
  if (withExtras) details.push([t.extras, data.extras.join('\n')])
  details.push([withExtras ? t.priceWithExtras : t.price, formatPrice(data.lang, data.price)])
  if (data.deposit > 0) {
    details.push([t.deposit, depositLabel(data.lang, { ...data, percent: data.depositPercent })])
  }
  return {
    subject: `${t.subject(data.tripTitle, data.waitlist)} — ${BRAND}`,
    ...renderEmail({
      lang: data.lang,
      preheader: t.callout(data.waitlist),
      heading: t.greeting(data.firstName),
      callout: t.callout(data.waitlist),
      paragraphs: t.paragraphs(data.tripTitle, data.waitlist),
      details,
      note: t.note,
    }),
  }
}

export interface BookingNoticeData extends BookingEmailData {
  email: string
  phone: string
  birthDate: string
  address: string
  /** "Name, phone" of the emergency contact. */
  emergency?: string
  /** One line of invoice details, or empty when none were given. */
  invoice?: string
  discountCode?: string | null
  /** The voluntary image consent was ticked. */
  imageConsent?: boolean
  companion?: string | null
  /** "Skąd o nas wiesz?" in the panel's words (`bookingSourceLabel`), or empty. */
  source?: string | null
  message?: string | null
  /** The booking in the panel. */
  panelUrl: string
}

/** To Agata, in Polish: who booked what, with everything the form had. */
export function bookingNoticeEmail(data: BookingNoticeData): Email {
  const name = `${data.firstName} ${data.lastName}`
  const details: [string, string][] = [
    ['Wyjazd', data.tripTitle],
    ['Termin', formatDateRange('pl', data.startDate, data.endDate)],
    ['Status', data.waitlist ? 'lista rezerwowa (brak miejsc)' : 'zgłoszony — miejsce zajęte'],
    ['Imię i nazwisko', name],
    ['E-mail', data.email],
    ['Telefon', data.phone],
    ['Data urodzenia', data.birthDate],
    ['Adres', data.address],
  ]
  if (data.extras.length > 0) {
    details.push(['Dodatki', data.extras.join('\n')])
    details.push(['Cena z dodatkami', formatPrice('pl', data.price)])
  }
  if (data.emergency) details.push(['Kontakt alarmowy', data.emergency])
  if (data.invoice) details.push(['Dane do faktury', data.invoice])
  if (data.discountCode) {
    details.push([
      'Kod rabatowy',
      `${data.discountCode} — cenę z rabatem i zaliczkę ustaw ręcznie w panelu`,
    ])
  }
  details.push(['Zgoda na wizerunek', data.imageConsent ? 'tak' : 'nie'])
  if (data.companion) details.push(['Z kim jedzie', data.companion])
  if (data.source) details.push(['Skąd o nas wie', data.source])
  if (data.message) details.push(['Uwagi', data.message])
  details.push(['Język', data.lang === 'pl' ? 'polski' : 'angielski'])
  return {
    subject: `${data.waitlist ? 'Lista rezerwowa' : 'Nowy zapis'}: ${name} — ${data.tripTitle}`,
    ...renderEmail({
      lang: 'pl',
      heading: data.waitlist ? 'Zapis na listę rezerwową' : 'Nowy zapis',
      paragraphs: [
        `${name} zapisuje się na wyjazd „${data.tripTitle}”. Uczestnik dostał potwierdzenie mailem.`,
      ],
      details,
      action: { label: 'Otwórz zapis w panelu', href: data.panelUrl },
      note: 'Odpowiedź na tego maila trafi do uczestnika.',
    }),
  }
}

// --- Broadcasts (stage 6) ----------------------------------------------------------

/** Why this person got a broadcast — the note under it. */
export type BroadcastReason =
  | { kind: 'trip'; label: string }
  | { kind: 'upcoming' }
  /** The newsletter: a consent, so the way out is in the email itself. */
  | { kind: 'newsletter'; unsubscribeUrl: string }

const NEWSLETTER_NOTE: Record<Locale, { note: string; unsubscribe: string }> = {
  pl: {
    note: `Dostajesz tę wiadomość, bo zapisałeś(-aś) się na newsletter ${BRAND}. Odpowiedź na nią trafi wprost do nas.`,
    unsubscribe: 'Wypisz się z newslettera',
  },
  en: {
    note: `You are receiving this because you signed up for the ${BRAND} newsletter. Replies come straight to us.`,
    unsubscribe: 'Unsubscribe from the newsletter',
  },
}

const BROADCAST_NOTE: Record<Locale, { trip: (label: string) => string; upcoming: string }> = {
  pl: {
    trip: (label) =>
      `Dostajesz tę wiadomość, bo masz zapis na wyjazd: ${label}. Odpowiedź na nią trafi wprost do nas.`,
    upcoming: `Dostajesz tę wiadomość, bo masz zapis na nadchodzący wyjazd ${BRAND}. Odpowiedź na nią trafi wprost do nas.`,
  },
  en: {
    trip: (label) =>
      `You are receiving this because you are booked on the trip: ${label}. Replies come straight to us.`,
    upcoming: `You are receiving this because you are booked on an upcoming trip with ${BRAND}. Replies come straight to us.`,
  },
}

export interface BroadcastEmailData {
  subject: string
  /** Rendered by `renderRichText` (`email/richText.ts`) — escaped there. */
  body: { html: string; text: string }
  reason: BroadcastReason
}

/** A message Agata writes in the panel ("Wysyłki") to the participants. */
export function broadcastEmail(lang: Locale, data: BroadcastEmailData): Email {
  const reason = data.reason
  const note =
    reason.kind === 'trip'
      ? BROADCAST_NOTE[lang].trip(reason.label)
      : reason.kind === 'newsletter'
        ? NEWSLETTER_NOTE[lang].note
        : BROADCAST_NOTE[lang].upcoming
  // A subject is one line — a line break typed into it would be a header injection risk.
  const subject = data.subject.replace(/\s+/g, ' ').trim()
  return {
    subject,
    ...renderEmail({
      lang,
      preheader: data.body.text.slice(0, 120),
      heading: subject,
      paragraphs: [],
      body: data.body,
      note,
      ...(reason.kind === 'newsletter'
        ? { noteLink: { label: NEWSLETTER_NOTE[lang].unsubscribe, href: reason.unsubscribeUrl } }
        : {}),
    }),
  }
}

const CONFIRM: Record<
  Locale,
  { subject: string; heading: string; paragraphs: string[]; action: string; note: string }
> = {
  pl: {
    subject: `Potwierdź zapis na newsletter ${BRAND}`,
    heading: 'Potwierdź zapis na newsletter',
    paragraphs: [
      'Ktoś (mamy nadzieję, że Ty) zapisał ten adres na newsletter: informacje o nowych wyjazdach, terminach i promocjach.',
      'Kliknij przycisk, a na stronie potwierdź zapis. Bez tego nie wyślemy Ci żadnej wiadomości.',
    ],
    action: 'Przejdź do potwierdzenia',
    note: 'To nie Ty? Zignoruj tę wiadomość — bez potwierdzenia adres zniknie z naszej listy po 7 dniach.',
  },
  en: {
    subject: `Confirm your ${BRAND} newsletter sign-up`,
    heading: 'Confirm your newsletter sign-up',
    paragraphs: [
      'Someone (we hope it was you) signed this address up for our newsletter: news of new trips, dates and offers.',
      'Click the button and confirm on the page. Until then we will not send you anything.',
    ],
    action: 'Go to the confirmation',
    note: 'Not you? Ignore this email — without a confirmation the address leaves our list in 7 days.',
  },
}

/** Double opt-in: the link to the page with the "confirm" BUTTON (a scanner opens links). */
export function newsletterConfirmEmail(lang: Locale, data: { url: string }): Email {
  const t = CONFIRM[lang]
  return {
    subject: t.subject,
    ...renderEmail({
      lang,
      heading: t.heading,
      paragraphs: t.paragraphs,
      action: { label: t.action, href: data.url },
      note: t.note,
    }),
  }
}

// --- The waiting list ------------------------------------------------------------

export interface PlaceFreedData {
  tripTitle: string
  startDate: string
  endDate: string
  placesLeft: number
  /** In order of booking — the first one is next in line. */
  waiting: { name: string; phone: string | null; email: string | null }[]
  /** The trip in the panel — its "Zapisy" tab lists everyone. */
  panelUrl: string
}

/**
 * To Agata: a place freed up on a trip with a waiting list (from
 * abcwspinania, decided 18.12.2026). Nobody is moved up automatically — she
 * may want to call first; changing a status sends the participant nothing,
 * so she tells the person herself.
 */
export function placeFreedEmail(data: PlaceFreedData): Email {
  const dates = formatDateRange('pl', data.startDate, data.endDate)
  const details: [string, string][] = [
    ['Wyjazd', data.tripTitle],
    ['Termin', dates],
    ['Wolne miejsca', String(data.placesLeft)],
    ...data.waiting.map((w, i): [string, string] => [
      `${i + 1}. na liście`,
      [w.name, w.phone, w.email].filter(Boolean).join(', '),
    ]),
  ]
  return {
    subject: `Zwolniło się miejsce: ${data.tripTitle}, ${dates}`.replace(/\s+/g, ' ').trim(),
    ...renderEmail({
      lang: 'pl',
      heading: 'Zwolniło się miejsce',
      paragraphs: [
        'Na tym wyjeździe jest wolne miejsce, a na liście rezerwowej czekają osoby — w kolejności zapisu. Nikt nie jest przesuwany sam: wybierz, kogo wpisać, i zmień tej osobie status z „lista rezerwowa” na „zgłoszony”.',
        'Zmiana statusu nie wysyła uczestnikowi maila — daj tej osobie znać sama (telefon albo odpowiedź na jej mail).',
        'Dopóki ktoś czeka, strona pokazuje „Brak miejsc”, a nowe osoby trafiają na koniec listy. Kto już nie chce jechać, temu ustaw status „rezygnacja” — gdy lista będzie pusta, zapisy na wolne miejsca otworzą się same.',
      ],
      details,
      action: { label: 'Otwórz wyjazd w panelu', href: data.panelUrl },
    }),
  }
}

// --- The contact form ------------------------------------------------------------

export interface ContactNoticeData {
  name: string
  email: string
  phone?: string | null
  /** "Wyjazd z oferty" / "Inna sprawa", or empty. */
  topic?: string | null
  /** The trip's title with its dates, when one was chosen. */
  trip?: string | null
  message: string
  lang: Locale
  /** The message in the panel. */
  panelUrl: string
}

/**
 * To Agata, in Polish: a message from the contact form, in full — she can
 * answer from her inbox without opening the panel. `replyTo` (set by the
 * caller) is the person who wrote, so "Odpowiedz" answers them.
 */
export function contactNoticeEmail(data: ContactNoticeData): Email {
  const details: [string, string][] = [
    ['Od', data.name],
    ['E-mail', data.email],
  ]
  if (data.phone) details.push(['Telefon', data.phone])
  if (data.topic) details.push(['Czego dotyczy', data.topic])
  if (data.trip) details.push(['Wyjazd', data.trip])
  details.push(['Wiadomość', data.message])
  details.push(['Język strony', data.lang === 'pl' ? 'polski' : 'angielski'])
  const about = data.trip ? ` — ${data.trip}` : ''
  return {
    subject: `Wiadomość ze strony: ${data.name}${about}`.replace(/\s+/g, ' ').trim(),
    ...renderEmail({
      lang: 'pl',
      preheader: data.message.slice(0, 120),
      heading: 'Nowa wiadomość ze strony',
      paragraphs: [
        data.lang === 'en'
          ? `${data.name} pisze przez formularz kontaktowy na angielskiej stronie — warto odpowiedzieć po angielsku.`
          : `${data.name} pisze przez formularz kontaktowy.`,
      ],
      details,
      action: { label: 'Otwórz wiadomość w panelu', href: data.panelUrl },
      note: 'Odpowiedź na tego maila trafi wprost do osoby, która pisała.',
    }),
  }
}
