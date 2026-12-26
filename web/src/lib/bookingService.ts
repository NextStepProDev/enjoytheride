import {
  commitTransaction,
  createLocalReq,
  initTransaction,
  killTransaction,
  type Payload,
  type PayloadRequest,
} from 'payload'
import { sql } from '@payloadcms/db-postgres'

import type { Locale } from '@/i18n/config'
import { birthDateForStorage, combinePhone, type BookingValues } from '@/lib/bookingForm'
import {
  ACTIVE_STATUSES,
  newBookingStatus,
  normalizeEmail,
  samePerson,
  type BookingStatus,
} from '@/lib/bookings'
import { DEFAULT_DEPOSIT_PERCENT, depositOf } from '@/lib/deposit'
import { extraLabel, offeredExtras } from '@/lib/extras'
import { startOfPolishDay } from '@/lib/polishDay'
import type { Booking, Trip } from '@/payload-types'

/**
 * Creating a booking — the part that must happen ALL AT ONCE. From
 * abcwspinania (`lib/bookingService.ts`), where it was measured.
 *
 * ⚠️ Why a transaction with a lock: counting the free places and saving the
 * booking are two steps. Measured there without the lock: five people booking
 * the last place at the same moment ALL got it — each counted "1 free" before
 * any of them saved; a double click booked one person twice. Every booking
 * for a trip takes a Postgres advisory lock on that trip inside its
 * transaction, so the next one waits until this one is committed, then counts
 * again. Bookings for different trips do not wait for each other.
 * **Do not move the count or the duplicate check out of this transaction.**
 *
 * Kept out of the server action so the integration tests can run it in
 * parallel (an action needs a browser request); the action does the
 * request-bound parts — the form, the rate limit, the emails after commit.
 */

/** Namespace for `pg_advisory_xact_lock(int, int)` — any fixed number. */
const LOCK_TRIP = 7401

interface Tx {
  execute: (query: unknown) => Promise<unknown>
}

/** The open transaction of `req`, to run raw SQL in it. */
export async function txOf(payload: Payload, req: Partial<PayloadRequest>): Promise<Tx> {
  const id = await req.transactionID
  const sessions = (payload.db as unknown as { sessions: Record<string, { db: Tx }> }).sessions
  const tx = id !== undefined ? sessions[String(id)]?.db : undefined
  if (!tx) throw new Error('No transaction to lock in')
  return tx
}

export interface BookingInput {
  tripId: number
  values: BookingValues
  locale: Locale
  /** `bookingConsentForStorage` — built by the action, never sent by the browser. */
  consentText: string
  /** The terms of participation accepted, as `getTermsInForce` labels them; null when none are published. */
  termsVersion: string | null
  /** The Standard Information Form confirmed, written the same way; null when none is published. */
  sfiVersion: string | null
  /** `imageConsentForStorage` when the voluntary box was ticked, else null. */
  imageConsentText: string | null
}

export type BookingResult =
  | { kind: 'unavailable' }
  /** The same person already booked this trip: nothing new, no emails. */
  | { kind: 'duplicate' }
  | { kind: 'created'; booking: Booking; status: BookingStatus; trip: Trip }

/** A trip that began before today, in Poland, can no longer be booked. */
function startedBeforeToday(startDate: string): boolean {
  return !(Date.parse(startDate) >= startOfPolishDay(new Date()).getTime())
}

/** The places a trip's bookings take — `req` keeps it inside the caller's transaction. */
export async function takenPlaces(
  payload: Payload,
  tripId: number,
  req?: Partial<PayloadRequest>,
): Promise<number> {
  const { totalDocs } = await payload.count({
    collection: 'bookings',
    where: { and: [{ trip: { equals: tripId } }, { status: { in: [...ACTIVE_STATUSES] } }] },
    req,
    overrideAccess: true,
  })
  return totalDocs
}

/** How many people wait for a place on the trip — `req` as above. */
export async function waitingPeople(
  payload: Payload,
  tripId: number,
  req?: Partial<PayloadRequest>,
): Promise<number> {
  const { totalDocs } = await payload.count({
    collection: 'bookings',
    where: { and: [{ trip: { equals: tripId } }, { status: { equals: 'waitlist' } }] },
    req,
    overrideAccess: true,
  })
  return totalDocs
}

/** Today's deposit, from "Ustawienia serwisu" — a booking keeps it with its amount. */
export async function currentDepositPercent(
  payload: Payload,
  req?: Partial<PayloadRequest>,
): Promise<number> {
  const config = await payload.findGlobal({
    slug: 'site-config',
    depth: 0,
    req,
    overrideAccess: true,
  })
  return config.depositPercent ?? DEFAULT_DEPOSIT_PERCENT
}

/**
 * The ticked extras as the booking keeps them, priced from the TRIP as it is
 * now — never from the browser. `name` and `option` in Polish, for the panel
 * and the contract; `label` as the participant read it.
 */
async function bookedExtras(
  payload: Payload,
  trip: Trip,
  chosen: BookingValues['extras'],
  req: Partial<PayloadRequest>,
) {
  const picked = offeredExtras(trip).flatMap((extra) => {
    const one = chosen.find(({ id }) => id === extra.id)
    return one ? [{ ...extra, option: extra.options.find(({ id }) => id === one.option) }] : []
  })
  if (picked.length === 0) return []
  const { docs } = await payload.find({
    collection: 'extras',
    where: { id: { in: picked.map(({ id }) => id) } },
    limit: picked.length,
    depth: 0,
    locale: 'pl',
    req,
    overrideAccess: true,
  })
  return picked.map(({ id, name, price, option }) => {
    const polish = docs.find((doc) => doc.id === id)
    return {
      name: polish?.name || name,
      option: polish?.options?.find((one) => one.id === option?.id)?.label || option?.label || null,
      price,
      label: extraLabel(name, option?.label),
    }
  })
}

export async function createBooking(payload: Payload, input: BookingInput): Promise<BookingResult> {
  // Normalised HERE, not only by the form: the duplicate check compares
  // exactly, and the collection's hook lowercases only on save — too late.
  const email = normalizeEmail(input.values.email)
  const req = await createLocalReq({}, payload)
  await initTransaction(req)
  try {
    const tx = await txOf(payload, req)
    await tx.execute(sql`SELECT pg_advisory_xact_lock(${LOCK_TRIP}, ${input.tripId})`)

    // --- the trip: published, with a page in this language, not yet started ---
    const trip = await payload
      .findByID({
        collection: 'trips',
        id: input.tripId,
        depth: 1, // the extras with their names and prices
        joins: false,
        locale: input.locale,
        fallbackLocale: false,
        req,
        overrideAccess: true,
      })
      .catch(() => null)
    if (
      !trip ||
      trip._status !== 'published' ||
      !trip.title?.trim() ||
      startedBeforeToday(trip.startDate)
    ) {
      await commitTransaction(req)
      return { kind: 'unavailable' }
    }

    // --- one person, one booking per trip (a double click included) ---
    // The same answer as a new booking: a different one would tell anyone
    // who types an address whether its owner is going. The address alone is not
    // a person (`samePerson`): two people booking with one are two bookings.
    const birthDate = birthDateForStorage(input.values.birthDate)
    const earlier = await payload.find({
      collection: 'bookings',
      where: {
        and: [
          { trip: { equals: trip.id } },
          { email: { equals: email } },
          { status: { not_equals: 'cancelled' } },
        ],
      },
      limit: 100,
      depth: 0,
      req,
      overrideAccess: true,
    })
    const { firstName } = input.values
    if (earlier.docs.some((booking) => samePerson(booking, { firstName, birthDate }))) {
      await commitTransaction(req)
      return { kind: 'duplicate' }
    }

    // --- a place or the waiting list: counted UNDER the lock ---
    const status = newBookingStatus(
      trip.bookingStatus,
      trip.places,
      await takenPlaces(payload, trip.id, req),
      await waitingPeople(payload, trip.id, req),
    )

    const { values } = input
    const extras = await bookedExtras(payload, trip, values.extras, req)
    const price = extras.reduce((sum, extra) => sum + extra.price, trip.price)
    const depositPercent = await currentDepositPercent(payload, req)
    const booking = await payload.create({
      collection: 'bookings',
      data: {
        trip: trip.id,
        status,
        firstName,
        lastName: values.lastName,
        email,
        phone: combinePhone(values.phonePrefix, values.phone),
        birthDate,
        street: values.street,
        houseNumber: values.houseNumber,
        apartmentNumber: values.apartmentNumber || null,
        postalCode: values.postalCode,
        city: values.city,
        country: values.country,
        emergencyName: values.emergencyName,
        emergencyPhone: values.emergencyPhone,
        invoiceName: values.invoiceName || null,
        invoiceStreet: values.invoiceStreet || null,
        invoicePostalCode: values.invoicePostalCode || null,
        invoiceCity: values.invoiceCity || null,
        invoiceNip: values.invoiceNip || null,
        discountCode: values.discountCode || null,
        companion: values.companion || null,
        source: values.source || null,
        message: values.message || null,
        locale: input.locale,
        extras,
        price,
        deposit: depositOf(price, depositPercent),
        depositPercent,
        consentText: input.consentText,
        consentDate: new Date().toISOString(),
        termsVersion: input.termsVersion,
        sfiVersion: input.sfiVersion,
        imageConsentText: input.imageConsentText,
        imageConsentDate: input.imageConsentText ? new Date().toISOString() : null,
      },
      req,
      overrideAccess: true,
    })

    await commitTransaction(req)
    return { kind: 'created', booking, status, trip }
  } catch (error) {
    await killTransaction(req)
    throw error
  }
}
