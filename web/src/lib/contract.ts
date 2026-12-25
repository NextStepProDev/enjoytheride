import { depositLabel } from '@/lib/deposit'
import { formatDateRange, formatPrice } from '@/lib/tripFormat'

/**
 * The contract (stage 3) — its TEXT, as blocks `contractPdf.ts` lays out.
 * Pure: plain values in, tested under `node --test`.
 *
 * ⚠️ A SKELETON (18.12.2026): the parties, the trip and the money come from
 * the booking and `site-config`; the legal body waits for the organiser's
 * template (`pytania.md`). Until it is here every page says "WZÓR ROBOCZY",
 * and nothing sends the contract to a participant — the panel only shows it.
 * Polish only for now: the contract's binding language; an English courtesy
 * copy comes with the template.
 *
 * Blanks Agata must fill are written in square brackets — the same signal
 * the broadcasts use in abcwspinania.
 */

export interface ContractData {
  organiser: {
    name: string
    street: string
    postalCode: string
    city: string
    nip: string
    regon: string
    /** The tour operator register number — null until Agata has it. */
    tourismRegister: string | null
  }
  participant: {
    firstName: string
    lastName: string
    /** ISO date; empty, like the address and the phone, on a booking taken by phone. */
    birthDate: string
    street: string
    postalCode: string
    city: string
    country: string
    phone: string
    email: string | null
  }
  trip: { title: string; startDate: string; endDate: string; url: string }
  /** PLN, as copied onto the booking — with the extras. */
  price: number
  /** "Rower: M — 600 zł", one line each (`polishExtras`). */
  extras: string[]
  deposit: number
  /** The percent it was counted with; null on a booking from before the percent. */
  depositPercent: number | null
  /** When the booking was made — the contract's date. */
  bookedAt: string
  /** The terms of participation accepted, as stored on the booking; null when none were published. */
  termsVersion: string | null
}

export type ContractBlock =
  | { kind: 'title'; text: string }
  | { kind: 'draft'; text: string }
  | { kind: 'section'; text: string }
  | { kind: 'paragraph'; text: string; bold?: boolean }
  | { kind: 'item'; number: string; text: string }
  | { kind: 'signatures' }

export const DRAFT_NOTICE =
  'WZÓR ROBOCZY — dane z zapisu są prawdziwe, treść umowy czeka na wzór organizatora. Nie wysyłać uczestnikom.'

const polishDay = new Intl.DateTimeFormat('pl-PL', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'Europe/Warsaw',
})

const pln = (amount: number) => formatPrice('pl', amount)

/** A detail of the participant, or a blank to fill in: a booking taken by phone may lack any. */
const orBlank = (value: string, what: string) => value.trim() || `[${what} — do uzupełnienia]`

export function contractBlocks(data: ContractData): ContractBlock[] {
  const { organiser: o, participant: p, trip } = data
  const rest = Math.max(0, data.price - data.deposit)
  const born = p.birthDate && polishDay.format(new Date(p.birthDate))
  let n = 0
  const item = (text: string): ContractBlock => ({ kind: 'item', number: `${++n}.`, text })
  const section = (text: string): ContractBlock => {
    n = 0
    return { kind: 'section', text }
  }

  return [
    { kind: 'title', text: 'Umowa o udział w imprezie turystycznej' },
    { kind: 'draft', text: DRAFT_NOTICE },
    {
      kind: 'paragraph',
      text: `zawarta ${polishDay.format(new Date(data.bookedAt))} r. (dzień zapisu przez stronę internetową) pomiędzy:`,
    },
    section('§ 1. Strony'),
    item(
      `Organizator: ${o.name}, ${o.street}, ${o.postalCode} ${o.city}, NIP ${o.nip}, REGON ${o.regon}, ` +
        `wpisany do rejestru organizatorów turystyki pod numerem ${o.tourismRegister || '[numer wpisu — do uzupełnienia]'}.`,
    ),
    item(
      `Uczestnik: ${p.firstName} ${p.lastName}, ur. ${orBlank(born, 'data urodzenia')}, ` +
        `zam. ${orBlank(p.street, 'ulica i numer')}, ${orBlank(`${p.postalCode} ${p.city}`, 'kod i miejscowość')}` +
        `${p.country && `, ${p.country}`}; tel. ${orBlank(p.phone, 'telefon')}` +
        (p.email ? `, e-mail ${p.email}.` : '.'),
    ),
    section('§ 2. Impreza'),
    item(`Przedmiotem umowy jest udział Uczestnika w imprezie „${trip.title}”.`),
    item(`Termin: ${formatDateRange('pl', trip.startDate, trip.endDate)}.`),
    item(
      `Program, świadczenia wliczone w cenę i niewliczone opisuje strona imprezy: ${trip.url}, w brzmieniu z dnia zawarcia umowy.`,
    ),
    section('§ 3. Cena i płatności'),
    item(
      `Cena imprezy dla Uczestnika: ${pln(data.price)}` +
        (data.extras.length > 0
          ? `, w tym dodatki wybrane przez Uczestnika: ${data.extras.join('; ')}.`
          : '.'),
    ),
    item(
      data.deposit > 0
        ? `Zaliczka: ${depositLabel('pl', { price: data.price, deposit: data.deposit, percent: data.depositPercent })}, płatna [termin i numer rachunku — do uzupełnienia].` +
            (rest > 0 ? ` Pozostała kwota: ${pln(rest)}, płatna [termin — do uzupełnienia].` : '')
        : 'Cena płatna w całości [termin i numer rachunku — do uzupełnienia].',
    ),
    section('§ 4. Dokumenty'),
    item(
      data.termsVersion
        ? `Uczestnik przy zapisie zaakceptował Warunki Uczestnictwa w wersji: ${data.termsVersion}. Stanowią one integralną część umowy.`
        : 'Warunki Uczestnictwa: [przy zapisie nie było opublikowanych Warunków — do uzupełnienia].',
    ),
    item(
      '[Pozostałe postanowienia z wzoru umowy organizatora: zmiany umowy, odstąpienie i opłaty za rezygnację, ubezpieczenie, zabezpieczenie finansowe (gwarancja, Turystyczny Fundusz Gwarancyjny), odpowiedzialność, reklamacje, informacje wymagane ustawą o imprezach turystycznych.]',
    ),
    { kind: 'signatures' },
  ]
}

/** The blanks still in a contract — "[numer wpisu — do uzupełnienia]" and the like. */
export function contractBlanks(blocks: ContractBlock[]): string[] {
  const text = blocks.map((b) => ('text' in b ? b.text : '')).join('\n')
  return [...new Set(text.match(/\[[^[\]\n]{1,300}\]/g) ?? [])]
}
