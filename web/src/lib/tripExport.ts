import type { PayloadRequest } from 'payload'

import { isAdmin } from '@/lib/access'
import { polishExtras } from '@/lib/bookedExtras'
import { streetLine } from '@/lib/bookingAddress'
import { BOOKING_STATUS_OPTIONS, bookingSourceLabel, type BookingStatus } from '@/lib/bookings'
import { csvCell, csvPhone, toCsv } from '@/lib/csv'
import type { Booking } from '@/payload-types'

/**
 * GET /api/trips/:id/export — one trip's participant list as a CSV for
 * Polish Excel (`lib/csv.ts`): for the insurer (name, birth date, address),
 * the rooms ("Z kim jedzie") and the money. Panel accounts only: it is every
 * participant's personal data. Shape from abcwspinania (`sessionExport.ts`).
 *
 * Every booking is in it, in the order Agata reads a list: those with a
 * place first (in order of booking), then the waiting list, then
 * cancellations — the status in its own column, so a filter in Excel drops
 * what is not wanted.
 */

const ORDER: Record<BookingStatus, number> = {
  new: 0,
  deposit: 0,
  paid: 0,
  waitlist: 1,
  cancelled: 2,
}

const LABEL = Object.fromEntries(BOOKING_STATUS_OPTIONS.map((o) => [o.value, o.label])) as Record<
  BookingStatus,
  string
>

const day = new Intl.DateTimeFormat('pl-PL', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'Europe/Warsaw',
})
const dayTime = new Intl.DateTimeFormat('pl-PL', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: 'Europe/Warsaw',
})

const HEADER = [
  'Lp.',
  'Imię',
  'Nazwisko',
  'Data urodzenia',
  'Telefon',
  'E-mail',
  'Ulica i numer',
  'Kod pocztowy',
  'Miejscowość',
  'Kraj',
  'Z kim jedzie',
  'Skąd o nas wie',
  'Status',
  'Cena (zł)',
  'Zaliczka (zł)',
  'Wiadomość od uczestnika',
  'Notatki',
  'Język',
  'Data zapisu',
  // Added with the form's second version (21.12.2026) — at the END, so a
  // sheet Agata already built on the old columns keeps its place.
  'Kontakt alarmowy',
  'Telefon alarmowy',
  'Faktura: nazwa',
  'Faktura: adres',
  'Faktura: NIP',
  'Kod rabatowy',
  'Zgoda na wizerunek',
  // 24.12.2026. The price column already holds them.
  'Dodatki',
  'Dodatki razem (zł)',
]

/** "tak", "wycofana d.MM.yyyy" or empty — what the sheet says about the image consent. */
function imageConsentLabel(b: Booking): string {
  if (!b.imageConsentText) return ''
  return b.imageConsentWithdrawnAt
    ? `wycofana ${day.format(new Date(b.imageConsentWithdrawnAt))}`
    : 'tak'
}

export function bookingRows(bookings: Booking[]): string[][] {
  const ordered = [...bookings].sort(
    (a, b) =>
      ORDER[a.status as BookingStatus] - ORDER[b.status as BookingStatus] ||
      a.createdAt.localeCompare(b.createdAt),
  )
  return ordered.map((b, i) => [
    String(i + 1),
    csvCell(b.firstName),
    csvCell(b.lastName),
    csvCell(b.birthDate ? day.format(new Date(b.birthDate)) : ''),
    csvPhone(b.phone),
    csvCell(b.email),
    csvCell(streetLine(b)),
    csvCell(b.postalCode),
    csvCell(b.city),
    csvCell(b.country),
    csvCell(b.companion),
    csvCell(bookingSourceLabel(b.source)),
    csvCell(LABEL[b.status as BookingStatus] ?? b.status),
    b.price == null ? '' : String(b.price),
    b.deposit == null ? '' : String(b.deposit),
    csvCell(b.message),
    csvCell(b.notes),
    csvCell(b.locale === 'en' ? 'angielski' : 'polski'),
    csvCell(dayTime.format(new Date(b.createdAt))),
    csvCell(b.emergencyName),
    csvPhone(b.emergencyPhone),
    csvCell(b.invoiceName),
    csvCell(
      [b.invoiceStreet, [b.invoicePostalCode, b.invoiceCity].filter(Boolean).join(' ')]
        .filter(Boolean)
        .join(', '),
    ),
    csvCell(b.invoiceNip),
    csvCell(b.discountCode),
    csvCell(imageConsentLabel(b)),
    csvCell(polishExtras(b.extras).join('; ')),
    b.extras?.length ? String(b.extras.reduce((sum, { price }) => sum + price, 0)) : '',
  ])
}

export async function exportTripHandler(req: PayloadRequest): Promise<Response> {
  if (!isAdmin({ req })) return new Response('Forbidden', { status: 403 })
  const id = Number(req.routeParams?.id)
  if (!Number.isInteger(id) || id <= 0) return new Response('Not found', { status: 404 })

  const trip = await req.payload
    .findByID({
      collection: 'trips',
      id,
      depth: 0,
      joins: false,
      draft: true,
      req,
      overrideAccess: true,
    })
    .catch(() => null)
  if (!trip) return new Response('Not found', { status: 404 })

  const { docs } = await req.payload.find({
    collection: 'bookings',
    // An anonymised booking has no one to list (`lib/dailySweep.ts`).
    where: { and: [{ trip: { equals: id } }, { anonymizedAt: { exists: false } }] },
    sort: 'createdAt',
    limit: 1000,
    depth: 0,
    req,
    overrideAccess: true,
  })
  const date = (trip.startDate ?? '').slice(0, 10)
  return new Response(toCsv([HEADER.map((h) => csvCell(h)), ...bookingRows(docs)]), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      // ASCII-only file name: the slug and the date are ASCII by construction.
      'Content-Disposition': `attachment; filename="zapisy-${trip.slug}-${date}.csv"`,
      'Cache-Control': 'no-store',
    },
  })
}
