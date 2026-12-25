import type { Payload } from 'payload'

import { localePath } from '@/i18n/config'
import { polishExtras } from '@/lib/bookedExtras'
import { streetLine } from '@/lib/bookingAddress'
import type { ContractData } from '@/lib/contract'
import { contractPdf } from '@/lib/contractPdf'
import { publicUrl } from '@/lib/email/links'
import { readPrivateFile } from '@/lib/privateFiles'

/**
 * The contract of one booking (stage 3, skeleton): gathers the booking, its
 * trip (Polish), the company from `site-config` and the signature from
 * "Umowy", and lays it out (`contract.ts` → `contractPdf.ts`). Panel only —
 * the endpoint on `Bookings` checks the account.
 */

export type ContractResult =
  { ok: true; pdf: Uint8Array; filename: string } | { ok: false; status: number; message: string }

const COMPANY_FIELDS = {
  name: 'nazwa firmy',
  street: 'ulica i numer',
  postalCode: 'kod pocztowy',
  city: 'miejscowość',
  nip: 'NIP',
  regon: 'REGON',
} as const

/** "zapis-Kowalski" → ASCII for a file name every system takes. */
function fileSafe(value: string): string {
  return (
    value
      .normalize('NFKD')
      // NFKD splits "ó" into "o" + a combining accent; drop the accents, or each
      // became a dash ("z-o-lc", seen red in contract.int.ts).
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/ł/g, 'l')
      .replace(/Ł/g, 'L')
      .replace(/[^\w-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .toLowerCase()
  )
}

export async function bookingContract(payload: Payload, id: number): Promise<ContractResult> {
  const booking = await payload
    .findByID({ collection: 'bookings', id, depth: 0, overrideAccess: true, disableErrors: true })
    .catch(() => null)
  if (!booking) return { ok: false, status: 404, message: 'Nie ma takiego zapisu.' }
  if (booking.anonymizedAt) {
    return {
      ok: false,
      status: 410,
      message: 'Dane osobowe tego zapisu zostały już usunięte (okres przechowywania minął).',
    }
  }
  const tripId = typeof booking.trip === 'object' ? booking.trip.id : booking.trip
  const [trip, config, settings] = await Promise.all([
    payload.findByID({
      collection: 'trips',
      id: tripId,
      depth: 0,
      locale: 'pl',
      fallbackLocale: false,
      joins: false,
      overrideAccess: true,
    }),
    payload.findGlobal({ slug: 'site-config', depth: 0, overrideAccess: true }),
    payload.findGlobal({ slug: 'contract-config', depth: 1, overrideAccess: true }),
  ])

  const company = config.company ?? {}
  const missing = Object.entries(COMPANY_FIELDS)
    .filter(([key]) => !String(company[key as keyof typeof COMPANY_FIELDS] ?? '').trim())
    .map(([, label]) => label)
  if (missing.length) {
    return {
      ok: false,
      status: 409,
      message: `Uzupełnij dane firmy w „Ustawieniach serwisu”: ${missing.join(', ')}.`,
    }
  }

  const data: ContractData = {
    organiser: {
      name: company.name!,
      street: company.street!,
      postalCode: company.postalCode!,
      city: company.city!,
      nip: company.nip!,
      regon: company.regon!,
      tourismRegister: company.tourismRegister?.trim() || null,
    },
    participant: {
      firstName: booking.firstName,
      lastName: booking.lastName,
      birthDate: booking.birthDate ?? '',
      street: streetLine(booking),
      postalCode: booking.postalCode ?? '',
      city: booking.city ?? '',
      country: booking.country ?? '',
      phone: booking.phone ?? '',
      email: booking.email ?? null,
    },
    trip: {
      title: trip.title ?? '',
      startDate: trip.startDate,
      endDate: trip.endDate,
      url: `${publicUrl()}${localePath('pl', `/wyjazdy/${trip.slug}`)}`,
    },
    price: booking.price ?? trip.price,
    extras: polishExtras(booking.extras),
    deposit: booking.deposit ?? 0,
    depositPercent: booking.depositPercent ?? null,
    bookedAt: booking.createdAt,
    termsVersion: booking.termsVersion ?? null,
  }

  const file = typeof settings.signature === 'object' ? settings.signature : null
  const bytes = await readPrivateFile(file)
  const type =
    file?.mimeType === 'image/png' ? 'png' : file?.mimeType === 'image/jpeg' ? 'jpg' : null
  const pdf = await contractPdf(data, bytes && type ? { bytes, type } : null)
  return {
    ok: true,
    pdf,
    filename: `umowa-${fileSafe(trip.slug)}-${fileSafe(booking.lastName)}-${booking.id}.pdf`,
  }
}
