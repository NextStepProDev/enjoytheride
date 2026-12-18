import assert from 'node:assert/strict'

import { commitTransaction, createLocalReq, initTransaction } from 'payload'
import { sql } from '@payloadcms/db-postgres'

import { txOf } from '@/lib/bookingService'
import {
  LOCK_QUEUE,
  processBroadcast,
  processBroadcasts,
  queueBroadcast,
} from '@/lib/broadcastSender'
import { PAUSE_MINUTES } from '@/lib/broadcasts'
import type { Booking, Broadcast } from '@/payload-types'

import { cleanup, email, http, makeAdmin, makeTrip, outbox, payload, tag, test } from './harness'

/**
 * Broadcasts ("Wysyłki"): the recipient list is fixed at "Wyślij", a double
 * click queues it once, and Brevo's daily limit PAUSES the broadcast — it
 * tries again an hour later, by itself, until everything went out.
 *
 * The queue runs in the test process, with `LOCK_QUEUE` held by the test:
 * the server the tests talk to (dev or standalone in CI) runs its own timer
 * over the same database and would otherwise send these rows itself.
 */

async function holdQueue(): Promise<() => Promise<void>> {
  const req = await createLocalReq({}, payload)
  await initTransaction(req)
  const tx = await txOf(payload, req)
  await tx.execute(sql`SELECT pg_advisory_xact_lock(${LOCK_QUEUE})`)
  return () => commitTransaction(req)
}

/** One paragraph in the editor's own shape (Lexical JSON). */
const doc = (words: string): Broadcast['content'] => ({
  root: {
    type: 'root',
    direction: 'ltr',
    format: '',
    indent: 0,
    version: 1,
    children: [
      {
        type: 'paragraph',
        version: 1,
        children: [{ type: 'text', text: words, format: 0, version: 1 }],
      },
    ],
  },
})

let personNumber = 0

async function booked(
  tripId: number,
  status: Booking['status'],
  locale: 'pl' | 'en' = 'pl',
  address = email(`bc-${++personNumber}`),
) {
  const booking = await payload.create({
    collection: 'bookings',
    data: {
      trip: tripId,
      status,
      firstName: 'Wysyłka',
      lastName: `Test${personNumber}`,
      email: address,
      phone: '+48 600 100 200',
      birthDate: '1990-03-01T12:00:00.000Z',
      street: 'ul. Długa 5',
      postalCode: '00-001',
      city: 'Warszawa',
      country: 'Polska',
      consentText: '[test] potwierdzenie',
      locale,
    },
    overrideAccess: true,
  })
  cleanup(() => payload.delete({ collection: 'bookings', id: booking.id, overrideAccess: true }))
  return booking
}

async function makeBroadcast(data: Partial<Broadcast>) {
  const broadcast = await payload.create({
    collection: 'broadcasts',
    data: {
      subject: `Zbiórka ${tag}`,
      content: doc('Zbiórka o 9:00 pod hotelem.'),
      audience: 'trip',
      ...data,
    } as Broadcast,
    overrideAccess: true,
  })
  cleanup(async () => {
    await payload.delete({
      collection: 'broadcast-deliveries',
      where: { broadcast: { equals: broadcast.id } },
      overrideAccess: true,
    })
    await payload.db.deleteOne({
      collection: 'broadcasts',
      where: { id: { equals: broadcast.id } },
    })
  })
  return broadcast
}

const reread = (id: number) =>
  payload.findByID({ collection: 'broadcasts', id, depth: 0, joins: false, overrideAccess: true })

async function deliveriesOf(id: number) {
  return (
    await payload.find({
      collection: 'broadcast-deliveries',
      where: { broadcast: { equals: id } },
      sort: 'id',
      limit: 100,
      depth: 0,
      overrideAccess: true,
    })
  ).docs
}

/** Brevo refusing every email as its free plan does at the daily limit; counts the tries. */
function brevoAtLimit(): { tries: () => number; restore: () => void } {
  const real = payload.sendEmail
  let tries = 0
  payload.sendEmail = (async () => {
    tries += 1
    throw new Error('Brevo refused the email: 402 {"message":"not enough credits"}')
  }) as typeof payload.sendEmail
  return { tries: () => tries, restore: () => void (payload.sendEmail = real) }
}

test('broadcasts: a fixed list, queued once, paused at the limit and resumed an hour later', async () => {
  const release = await holdQueue()
  const owner = email('bc-owner')
  const before = process.env.ADMIN_NOTIFY_EMAIL
  process.env.ADMIN_NOTIFY_EMAIL = owner
  try {
    const trip = await makeTrip()
    const anna = await booked(trip.id, 'new')
    const ben = await booked(trip.id, 'paid', 'en')
    await booked(trip.id, 'waitlist')
    await booked(trip.id, 'cancelled')

    const broadcast = await makeBroadcast({
      trip: trip.id,
      subjectEn: `Meeting ${tag}`,
      contentEn: doc('We meet at 9:00 by the hotel.'),
    })

    // Two clicks at once: one queues, the other is refused.
    const [first, second] = await Promise.all([
      queueBroadcast(payload, broadcast.id),
      queueBroadcast(payload, broadcast.id),
    ])
    const results = [first, second].sort((a) => (a.ok ? -1 : 1))
    assert.deepEqual(results[0], { ok: true, queued: 2 })
    assert.equal(results[1]!.ok, false)
    assert.equal(!results[1]!.ok && results[1]!.status, 409)

    // Fixed at "Wyślij": a booking made now does not join the list.
    await booked(trip.id, 'new')
    assert.deepEqual(
      (await deliveriesOf(broadcast.id)).map((d) => [d.email, d.language, d.status]),
      [
        [anna.email, 'pl', 'pending'],
        [ben.email, 'en', 'pending'],
      ],
    )

    // What people got cannot change any more.
    await assert.rejects(
      payload.update({
        collection: 'broadcasts',
        id: broadcast.id,
        data: { subject: 'Inna treść' },
        overrideAccess: true,
      }),
      /już wysłana/,
    )

    // The server's own tick finds the queue taken and leaves it alone.
    const sentBefore = outbox.length
    await processBroadcasts(payload)
    assert.equal(outbox.length, sentBefore)
    assert.equal((await deliveriesOf(broadcast.id))[0]!.status, 'pending')

    // Brevo at its daily limit: the whole broadcast waits an hour, nobody fails.
    const limit = brevoAtLimit()
    try {
      await processBroadcast(payload, await reread(broadcast.id))
      const paused = await reread(broadcast.id)
      const wait = Date.parse(paused.pausedUntil ?? '') - Date.now()
      assert.ok(
        wait > (PAUSE_MINUTES - 1) * 60_000 && wait <= PAUSE_MINUTES * 60_000,
        `paused for ${wait} ms`,
      )
      assert.match(paused.lastError ?? '', /not enough credits/)
      assert.equal(paused.status, 'sending')
      assert.equal(limit.tries(), 1, 'stops at the first refusal')
      assert.deepEqual(
        (await deliveriesOf(broadcast.id)).map((d) => d.status),
        ['pending', 'pending'],
      )
      // Still within the hour: no new try.
      await processBroadcast(payload, paused)
      assert.equal(limit.tries(), 1)
    } finally {
      limit.restore()
    }

    // An hour later the limit has reset: the rest goes out by itself.
    await payload.update({
      collection: 'broadcasts',
      id: broadcast.id,
      data: { pausedUntil: new Date(Date.now() - 1000).toISOString() },
      context: { broadcastQueue: true },
      overrideAccess: true,
    })
    await processBroadcast(payload, await reread(broadcast.id))

    const toAnna = outbox.find((m) => m.to === anna.email)
    const toBen = outbox.find((m) => m.to === ben.email)
    assert.equal(toAnna?.subject, `Zbiórka ${tag}`)
    assert.match(toAnna?.text ?? '', /masz zapis na wyjazd: Wyjazd testowy/)
    assert.equal(toAnna?.replyTo, owner)
    assert.equal(toBen?.subject, `Meeting ${tag}`)
    assert.match(String(toBen?.headers?.['List-Unsubscribe']), /\/en\/o-mailach\/wypisz>$/)

    const done = await reread(broadcast.id)
    assert.equal(done.status, 'sent')
    assert.equal(done.sentCount, 2)
    assert.equal(done.pausedUntil ?? null, null)
    assert.equal(done.lastError ?? null, null)
  } finally {
    process.env.ADMIN_NOTIFY_EMAIL = before
    await release()
  }
})

test('broadcasts: upcoming trips, the waiting list on request, one email per address', async () => {
  const release = await holdQueue()
  try {
    const DAY = 86_400_000
    const soon = await makeTrip()
    const later = await makeTrip(true, {
      startDate: new Date(Date.now() + 60 * DAY).toISOString(),
      endDate: new Date(Date.now() + 67 * DAY).toISOString(),
    })
    const past = await makeTrip(true, {
      startDate: new Date(Date.now() - 20 * DAY).toISOString(),
      endDate: new Date(Date.now() - 13 * DAY).toISOString(),
    })
    const twice = email('bc-twice')
    await booked(soon.id, 'deposit', 'pl', twice)
    await booked(later.id, 'new', 'pl', twice)
    const waiting = await booked(later.id, 'waitlist')
    const refused = await booked(later.id, 'paid')
    const gone = await booked(past.id, 'paid')

    const broadcast = await makeBroadcast({ audience: 'upcoming', includeWaitlist: true })
    const queued = await queueBroadcast(payload, broadcast.id)
    assert.ok(queued.ok)
    const addresses = (await deliveriesOf(broadcast.id)).map((d) => d.email)
    assert.ok(addresses.includes(twice) && addresses.includes(waiting.email!))
    assert.equal(addresses.filter((a) => a === twice).length, 1, 'one email per address')
    assert.ok(!addresses.includes(gone.email!), 'a past trip is not upcoming')

    // Brevo refuses ONE address: it fails alone, the rest goes out.
    const real = payload.sendEmail
    payload.sendEmail = (async (message: { to: string }) => {
      if (message.to === refused.email) {
        throw new Error('Brevo refused the email: 400 {"message":"email is not valid"}')
      }
      return real(message)
    }) as typeof payload.sendEmail
    try {
      // "Upcoming" also reaches other tests' bookings: more than one batch of
      // 20 — turn the queue until it is done, as the timer would.
      for (let tick = 0; tick < 50 && (await reread(broadcast.id)).status === 'sending'; tick++) {
        await processBroadcast(payload, await reread(broadcast.id))
      }
    } finally {
      payload.sendEmail = real
    }
    const rows = await deliveriesOf(broadcast.id)
    const failed = rows.filter((d) => d.status === 'failed')
    assert.deepEqual(
      failed.map((d) => d.email),
      [refused.email],
    )
    assert.ok(rows.every((d) => d.status !== 'pending'))
    const done = await reread(broadcast.id)
    assert.equal(done.status, 'sent')
    assert.equal(done.failedCount, 1)
  } finally {
    await release()
  }
})

test('broadcasts: the panel endpoints are for panel accounts only', async () => {
  const trip = await makeTrip()
  await booked(trip.id, 'new', 'en')
  const broadcast = await makeBroadcast({ trip: trip.id })
  for (const [path, method] of [
    ['summary', 'GET'],
    ['test', 'POST'],
    ['send', 'POST'],
  ] as const) {
    const response = await http(`/api/broadcasts/${broadcast.id}/${path}`, { method })
    assert.equal(response.status, 403, `${method} ${path}`)
  }
  assert.equal((await http(`/api/broadcasts/${broadcast.id}`)).status, 403)
  assert.equal((await http('/api/broadcast-deliveries')).status, 403)

  const admin = await makeAdmin()
  const summary = (await (
    await http(`/api/broadcasts/${broadcast.id}/summary`, { token: admin.token })
  ).json()) as { status: string; recipients: number; english: number; hasEnglish: boolean }
  assert.deepEqual(summary, {
    status: 'draft',
    recipients: 1,
    english: 1,
    hasEnglish: false,
    unreviewedCopy: false,
  })
})
