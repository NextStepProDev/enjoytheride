import assert from 'node:assert/strict'

import { sendBookingEmails } from '@/lib/bookingEmails'
import type { BookingValues } from '@/lib/bookingForm'
import { extraField, extraOptionField } from '@/lib/extras'
import { createBooking } from '@/lib/bookingService'
import {
  BOOKING_CONSENT_VERSION,
  IMAGE_CONSENT_VERSION,
  NEWSLETTER_CONSENT_VERSION,
} from '@/lib/consent'
import { MIN_FILL_MS } from '@/lib/formGuard'
import type { Booking } from '@/payload-types'

import {
  cleanup,
  email,
  http,
  makeAdmin,
  makeTrip,
  outbox,
  payload,
  setDeposit,
  tag,
  test,
} from './harness'

/**
 * Bookings (stage 2): the transaction that counts places under a lock
 * (`lib/bookingService.ts`), the emails after it, the form's page, and one
 * booking sent through the real form the way a browser without JavaScript
 * sends it.
 */

const DAY = 86_400_000

let person = 0

function values(changes: Partial<BookingValues> = {}): BookingValues {
  person += 1
  return {
    firstName: 'Anna',
    lastName: `Testowa ${tag}`,
    email: email(`booking-${person}`),
    phonePrefix: '+48',
    phone: '600 100 200',
    birthDate: '1990-03-01',
    birthDay: '',
    birthMonth: '',
    birthYear: '',
    street: 'Długa',
    houseNumber: '5',
    apartmentNumber: '2',
    postalCode: '00-001',
    city: 'Warszawa',
    country: 'Polska',
    emergencyName: 'Jan Bliski',
    emergencyPhone: '+48 600 200 300',
    invoiceName: '',
    invoiceStreet: '',
    invoicePostalCode: '',
    invoiceCity: '',
    invoiceNip: '',
    discountCode: '',
    companion: '',
    message: '',
    source: '',
    image: false,
    marketing: false,
    extras: [],
    ...changes,
  }
}

/** The values as a browser posts them: a ticked box is "on", an empty one absent. */
function asForm(input: BookingValues): Record<string, string> & { email: string } {
  const fields = {} as Record<string, string> & { email: string }
  for (const [name, value] of Object.entries(input)) {
    if (value === false) continue
    if (Array.isArray(value)) {
      for (const { id, option } of value) {
        fields[extraField(id)] = 'on'
        fields[extraOptionField(id)] = option
      }
      continue
    }
    // The page has three number fields, not a date: post what a browser posts
    // (unpadded, to cover the padding too).
    if (name === 'birthDate') {
      const [year, month, day] = String(value).split('-')
      Object.assign(fields, {
        birthDay: String(Number(day)),
        birthMonth: String(Number(month)),
        birthYear: year,
      })
      continue
    }
    if (name === 'birthDay' || name === 'birthMonth' || name === 'birthYear') continue
    fields[name] = value === true ? 'on' : String(value)
  }
  return fields
}

/** Every booking of a trip, deleted before the trip (cleanups run newest first). */
function dropBookingsOf(tripId: number) {
  cleanup(() =>
    payload.delete({
      collection: 'bookings',
      where: { trip: { equals: tripId } },
      overrideAccess: true,
    }),
  )
}

async function book(tripId: number, changes: Partial<BookingValues> = {}, locale = 'pl' as const) {
  return createBooking(payload, {
    tripId,
    values: values(changes),
    locale,
    consentText: `[test] zgoda ${tag}`,
    termsVersion: null,
    sfiVersion: null,
    imageConsentText: changes.image ? `[test] wizerunek ${tag}` : null,
  })
}

/**
 * Every box the form may ask for, ticked. Which boxes exist depends on the
 * documents published in the database (terms, Standard Information Form) —
 * a field the form does not ask for is ignored, so posting them all keeps
 * these tests independent of what Agata has written so far.
 */
const CONFIRMED = { consent: 'on', terms: 'on', sfi: 'on' }

async function bookingsOf(tripId: number): Promise<Booking[]> {
  return (
    await payload.find({
      collection: 'bookings',
      where: { trip: { equals: tripId } },
      sort: 'createdAt',
      limit: 100,
      depth: 0,
      overrideAccess: true,
    })
  ).docs
}

test('bookings: a booking keeps the person, the consent and the price of the day', async () => {
  await setDeposit(30)
  const trip = await makeTrip()
  dropBookingsOf(trip.id)
  const result = await book(trip.id, { email: `  Anna.${tag}@Example.INVALID ` })
  assert.equal(result.kind, 'created')
  const [saved] = await bookingsOf(trip.id)
  assert.ok(saved)
  assert.equal(saved.status, 'new')
  assert.equal(saved.email, `anna.${tag}@example.invalid`.toLowerCase())
  assert.equal(saved.fullName, `Anna Testowa ${tag}`)
  assert.equal(saved.consentText, `[test] zgoda ${tag}`)
  assert.equal(saved.birthDate?.slice(0, 10), '1990-03-01')
  assert.equal(saved.price, 4990)
  assert.equal(saved.deposit, 1497)
  assert.equal(saved.depositPercent, 30)

  // A later change of the price or the deposit does not touch what this person agreed to pay.
  await setDeposit(50)
  await payload.update({
    collection: 'trips',
    id: trip.id,
    data: { price: 5990 },
    overrideAccess: true,
  })
  const again = await payload.findByID({
    collection: 'bookings',
    id: saved.id,
    depth: 0,
    overrideAccess: true,
  })
  assert.equal(again.price, 4990)
  assert.deepEqual([again.deposit, again.depositPercent], [1497, 30])
})

test('bookings: the same person twice is one booking', async () => {
  const trip = await makeTrip()
  dropBookingsOf(trip.id)
  const first = values()
  assert.equal((await book(trip.id, first)).kind, 'created')
  const second = await book(trip.id, {
    ...first,
    email: first.email.toUpperCase(),
    firstName: ' anna ',
  })
  assert.equal(second.kind, 'duplicate')
  assert.equal((await bookingsOf(trip.id)).length, 1)
})

test('bookings: two people with one address are two bookings, not one lost in silence', async () => {
  const trip = await makeTrip(true, { places: 2 })
  dropBookingsOf(trip.id)
  const anna = values()
  assert.equal((await book(trip.id, anna)).kind, 'created')
  const piotr = await book(trip.id, { ...anna, firstName: 'Piotr', birthDate: '1988-07-12' })
  assert.equal(piotr.kind === 'created' && piotr.status, 'new')
  // A father and a son of one name, and each of them only once.
  const son = { ...anna, birthDate: '2001-01-01' }
  assert.equal((await book(trip.id, son)).kind, 'created')
  assert.equal((await book(trip.id, son)).kind, 'duplicate')
  assert.deepEqual(
    (await bookingsOf(trip.id)).map(({ email: address, status }) => [address, status]),
    [
      [anna.email, 'new'],
      [anna.email, 'new'],
      [anna.email, 'waitlist'],
    ],
  )
  // Whoever cancelled may book again.
  const [first] = await bookingsOf(trip.id)
  await payload.update({
    collection: 'bookings',
    id: first!.id,
    data: { status: 'cancelled' },
    overrideAccess: true,
  })
  assert.equal((await book(trip.id, anna)).kind, 'created')
})

test('bookings: past the places a booking goes on the waiting list, and the trip shows full', async () => {
  const trip = await makeTrip(true, { places: 1 })
  dropBookingsOf(trip.id)
  const first = await book(trip.id)
  const second = await book(trip.id)
  assert.equal(first.kind === 'created' && first.status, 'new')
  assert.equal(second.kind === 'created' && second.status, 'waitlist')

  const page = await (await http(`/wyjazdy/${trip.slug}`)).text()
  assert.ok(page.includes('Brak miejsc'), 'the label is not counted')
  assert.ok(page.includes('Zapisz się na listę rezerwową'), 'the button does not say waiting list')

  // A cancellation gives the place back — to the one who waits, not to a stranger.
  const [taken, waiting] = await bookingsOf(trip.id)
  const cancel = (id: number) =>
    payload.update({
      collection: 'bookings',
      id,
      data: { status: 'cancelled' },
      overrideAccess: true,
    })
  await cancel(taken!.id)
  const third = await book(trip.id)
  assert.equal(third.kind === 'created' && third.status, 'waitlist', 'jumped the queue')
  const shown = async () =>
    (await (await http(`/wyjazdy/${trip.slug}`)).text()).split('</main>')[0]!
  assert.ok((await shown()).includes('Zapisz się na listę rezerwową'), 'the page offers the place')

  // Nobody waits any more: open again, by itself.
  await cancel(waiting!.id)
  await cancel(third.kind === 'created' ? third.booking.id : 0)
  assert.ok(!(await shown()).includes('Zapisz się na listę rezerwową'), 'still closed')
  const fourth = await book(trip.id)
  assert.equal(fourth.kind === 'created' && fourth.status, 'new')
})

test('bookings: five people at once for the last place — one gets it', async () => {
  const trip = await makeTrip(true, { places: 1 })
  dropBookingsOf(trip.id)
  const results = await Promise.all(Array.from({ length: 5 }, () => book(trip.id)))
  const statuses = results.map((r) => (r.kind === 'created' ? r.status : r.kind)).sort()
  assert.deepEqual(statuses, ['new', 'waitlist', 'waitlist', 'waitlist', 'waitlist'])

  // And one person clicking five times is one booking.
  const twice = values()
  const clicks = await Promise.all(Array.from({ length: 5 }, () => book(trip.id, twice)))
  assert.equal(clicks.filter((r) => r.kind === 'created').length, 1)
})

test('bookings: no booking on a draft, a started or an untranslated trip', async () => {
  const draft = await makeTrip(false)
  const started = await makeTrip(true, {
    startDate: new Date(Date.now() - 2 * DAY).toISOString(),
    endDate: new Date(Date.now() + 5 * DAY).toISOString(),
  })
  for (const trip of [draft, started]) {
    dropBookingsOf(trip.id)
    assert.equal((await book(trip.id)).kind, 'unavailable', trip.slug)
  }
  const polishOnly = await makeTrip()
  dropBookingsOf(polishOnly.id)
  assert.equal((await book(polishOnly.id, {}, 'en' as 'pl')).kind, 'unavailable')
  assert.equal((await bookingsOf(draft.id)).length + (await bookingsOf(started.id)).length, 0)
})

test('bookings: emails — the participant in their language, Agata with the details', async () => {
  const trip = await makeTrip()
  dropBookingsOf(trip.id)
  await payload.update({
    collection: 'trips',
    id: trip.id,
    locale: 'en',
    data: { title: `Test trip ${tag}` },
    overrideAccess: true,
  })
  const result = await book(
    trip.id,
    {
      source: 'friend',
      discountCode: 'LATO',
      image: true,
      invoiceName: 'Firma Testowa',
      invoiceStreet: 'Biznesowa 1',
      invoicePostalCode: '00-002',
      invoiceCity: 'Kraków',
      invoiceNip: '1234563218',
    },
    'en' as 'pl',
  )
  assert.equal(result.kind, 'created')
  if (result.kind !== 'created') return

  const owner = email('owner')
  const before = process.env.ADMIN_NOTIFY_EMAIL
  process.env.ADMIN_NOTIFY_EMAIL = owner
  try {
    await sendBookingEmails(payload, result.booking, result.trip)
  } finally {
    process.env.ADMIN_NOTIFY_EMAIL = before
  }

  const toParticipant = outbox.find((m) => m.to === result.booking.email)
  assert.ok(toParticipant, 'no email to the participant')
  assert.match(toParticipant.subject, new RegExp(`^Booking received: Test trip ${tag}`))
  assert.equal(toParticipant.replyTo, owner, 'replies must reach Agata')
  assert.match(toParticipant.headers['List-Unsubscribe'] ?? '', /\/en\/o-mailach\/wypisz>$/)

  const notice = outbox.find((m) => m.to === owner)
  assert.ok(notice, 'no email to Agata')
  assert.match(notice.subject, /^Nowy zapis: Anna Testowa/)
  assert.equal(notice.replyTo, result.booking.email)
  assert.match(notice.text, /01\.03\.1990/)
  assert.match(notice.text, /Długa 5\/2, 00-001 Warszawa, Polska/)
  assert.match(notice.text, /Kontakt alarmowy: Jan Bliski, \+48 600 200 300/)
  assert.match(
    notice.text,
    /Dane do faktury: Firma Testowa, Biznesowa 1, 00-002 Kraków, NIP 1234563218/,
  )
  assert.match(notice.text, /Kod rabatowy: LATO/)
  assert.match(notice.text, /Zgoda na wizerunek: tak/)
  assert.equal(result.booking.phone, '+48 600 100 200', 'the prefix and the number: one string')
  assert.match(notice.text, /Skąd o nas wie: polecenie znajomych/)
  assert.match(notice.text, new RegExp(`/admin/collections/bookings/${result.booking.id}`))
})

test('bookings: nobody outside the panel reads or creates them through the API', async () => {
  assert.equal((await http('/api/bookings')).status, 403)
  const post = await http('/api/bookings', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ firstName: 'x', lastName: 'y', trip: 1 }),
  })
  assert.equal(post.status, 403)
})

test('bookings: a trip with bookings cannot be deleted', async () => {
  const trip = await makeTrip()
  dropBookingsOf(trip.id)
  await book(trip.id)
  await assert.rejects(
    payload.delete({ collection: 'trips', id: trip.id, overrideAccess: true }),
    /ma zapisy/,
  )
})

test('bookings: the form page in both languages; closed once the trip has started', async () => {
  const trip = await makeTrip()
  await payload.update({
    collection: 'trips',
    id: trip.id,
    locale: 'en',
    data: { title: `Test trip ${tag}` },
    overrideAccess: true,
  })
  const pl = await http(`/wyjazdy/${trip.slug}/zapis`)
  assert.equal(pl.status, 200)
  const plHtml = (await pl.text()).replaceAll('<!-- -->', '')
  assert.equal(plHtml.match(/<h1[\s>]/g)?.length, 1, 'exactly one h1')
  assert.match(plHtml, /<meta name="robots" content="noindex, follow"/)
  assert.ok(plHtml.includes('Przyjmuję do wiadomości, że moje dane'))
  assert.ok(plHtml.includes('name="birthYear"'))

  const en = await http(`/en/trips/${trip.slug}/book`)
  assert.equal(en.status, 200)
  assert.ok((await en.text()).includes('I understand that my data'))
  assert.equal((await http(`/en/trips/${trip.slug}/zapis`)).status, 404)

  const draft = await makeTrip(false)
  assert.equal((await http(`/wyjazdy/${draft.slug}/zapis`)).status, 404)

  const started = await makeTrip(true, {
    startDate: new Date(Date.now() - 2 * DAY).toISOString(),
    endDate: new Date(Date.now() + 5 * DAY).toISOString(),
  })
  const closed = await (await http(`/wyjazdy/${started.slug}/zapis`)).text()
  assert.ok(closed.includes('Zapisy na ten wyjazd są zamknięte.'))
  assert.ok(!closed.includes('name="birthYear"'), 'a form on a started trip')
})

/**
 * The booking form's hidden inputs (the action's reference and bound
 * arguments), as a browser posts them. Only from the form with the time
 * stamp: every page also has the footer's newsletter form, and a browser
 * never sends two forms' inputs together.
 */
function hiddenInputs(page: string): [string, string][] {
  const html =
    [...page.matchAll(/<form[^>]*>[\s\S]*?<\/form>/g)].find((m) =>
      m[0].includes('formStamp'),
    )?.[0] ?? ''
  return [...html.matchAll(/<input type="hidden" name="([^"]+)"(?: value="([^"]*)")?/g)].map(
    (m) => [m[1]!, (m[2] ?? '').replaceAll('&quot;', '"').replaceAll('&amp;', '&')],
  )
}

test('bookings: the real form, posted without JavaScript, books and answers', async () => {
  const trip = await makeTrip()
  dropBookingsOf(trip.id)
  const page = await (await http(`/wyjazdy/${trip.slug}/zapis`)).text()
  const hidden = hiddenInputs(page)
  assert.ok(hidden.length > 0, 'no action reference in the form')
  assert.ok(
    hidden.some(([name]) => name === 'formStamp'),
    'no time stamp in the form',
  )
  // A person needs more than MIN_FILL_MS to fill it in; so does this test.
  await new Promise((resolve) => setTimeout(resolve, MIN_FILL_MS + 200))

  const send = async (fields: Record<string, string>) => {
    const form = new FormData()
    for (const [name, value] of hidden) form.append(name, value)
    for (const [name, value] of Object.entries(fields)) form.append(name, value)
    return http(`/wyjazdy/${trip.slug}/zapis`, { method: 'POST', body: form })
  }

  // The dictionary travels to the form as a prop, so EVERY message is in the
  // page's data whatever happened — assert the rendered elements instead.
  // A minor and no consent: nothing saved, the errors shown.
  const wrong = asForm(values({ birthDate: '2015-01-01', source: 'facebook' }))
  // `fixOrphans` binds one-letter words with a no-break space ("W\u00A0dniu").
  const refused = (await (await send(wrong)).text()).replaceAll('\u00A0', ' ')
  assert.match(
    refused,
    /<p id="birthDate-error"[^>]*>W dniu wyjazdu trzeba mieć ukończone 18 lat\./,
  )
  // What `useRevealOnError` takes the visitor to — see contact.int.ts.
  const summary = refused.match(/<p[^>]*role="alert"[^>]*>/)?.[0] ?? ''
  assert.ok(summary.includes('tabindex="-1"'), `the summary cannot take focus: ${summary}`)
  assert.match(
    refused,
    /<input[^>]*id="birthDay"[^>]*aria-invalid="true"|<input[^>]*aria-invalid="true"[^>]*id="birthDay"/,
  )
  assert.match(
    refused,
    /<p id="consent-error"[^>]*>Bez tego potwierdzenia nie możemy przyjąć zapisu\./,
  )
  assert.match(
    refused,
    /id="birthYear"[^>]*value="2015"|value="2015"[^>]*id="birthYear"/,
    'the form forgot what was typed',
  )
  assert.ok(!page.includes('type="date"'), 'the browser date picker is back')
  assert.match(refused, /<option value="facebook" selected=""/, 'the form forgot the answer')
  assert.ok(!refused.includes('role="status"'), 'a thank-you for a refused booking')
  assert.equal((await bookingsOf(trip.id)).length, 0)

  const good = { ...asForm(values()), ...CONFIRMED, source: 'instagram' }
  const answer = (await (await send(good)).text()).replaceAll('<!-- -->', '')
  assert.match(answer, /<div role="status"[^>]*><h2[^>]*>Dziękujemy — zapis przyjęty!<\/h2>/)
  assert.ok(!answer.includes('id="firstName"'), 'the form is still there')
  const [saved] = await bookingsOf(trip.id)
  assert.ok(saved, 'nothing saved')
  assert.equal(saved.email, good.email)
  assert.equal(saved.source, 'instagram', '"Skąd o nas wiesz?" not saved')
  assert.ok(
    (saved.consentText ?? '').startsWith(
      `[${BOOKING_CONSENT_VERSION} pl] Zapoznałem(-am) się z polityką prywatności.`,
    ),
    saved.consentText ?? '',
  )
  assert.equal(saved.locale, 'pl')
})

/** Posts the real form of `slug` with `fields`, after `waitMs`. */
async function postForm(
  slug: string,
  fields: Record<string, string>,
  waitMs: number,
  /** What happens while the form is open. */
  meanwhile: () => Promise<unknown> = async () => {},
) {
  const page = await (await http(`/wyjazdy/${slug}/zapis`)).text()
  await meanwhile()
  await new Promise((resolve) => setTimeout(resolve, waitMs))
  const form = new FormData()
  for (const [name, value] of hiddenInputs(page)) form.append(name, value)
  for (const [name, value] of Object.entries(fields)) form.set(name, value)
  return await (await http(`/wyjazdy/${slug}/zapis`, { method: 'POST', body: form })).text()
}

test('bookings: two people with one mailbox each get a booking', async () => {
  const trip = await makeTrip()
  dropBookingsOf(trip.id)
  const anna = values()
  const piotr = { ...anna, firstName: 'Piotr' }
  for (const person of [anna, piotr]) {
    const answer = await postForm(trip.slug, { ...asForm(person), ...CONFIRMED }, MIN_FILL_MS + 200)
    const done = answer.match(/<div role="status" tabindex="-1".*?<\/div>/)?.[0] ?? ''
    assert.match(done, /zapis przyjęty!/)
    // Agata, 26.12.2026: no "add another participant" here.
    assert.doesNotMatch(done, /<a /)
  }
  assert.deepEqual(
    (await bookingsOf(trip.id)).map(({ firstName, email: address }) => [firstName, address]),
    [
      ['Anna', anna.email],
      ['Piotr', anna.email],
    ],
  )
})

test('bookings: a bot gets the thank-you and nothing is saved or sent', async () => {
  const trip = await makeTrip()
  dropBookingsOf(trip.id)
  const good = { ...asForm(values()), ...CONFIRMED }

  // The honeypot filled, after a human-like wait.
  const trapped = await postForm(
    trip.slug,
    { ...good, website: 'https://spam.example' },
    MIN_FILL_MS + 200,
  )
  assert.match(trapped, /<div role="status"/, 'a bot must see the same thank-you')
  // Sent at once: maybe a bot, maybe a person with autofill — asked to
  // check and send again, with what was typed kept; nothing saved yet.
  const quick = { ...asForm(values()), ...CONFIRMED }
  const fast = (await postForm(trip.slug, quick, 0)).replaceAll('\u00A0', ' ')
  assert.match(fast, /<p role="alert"[^>]*>Sprawdź jeszcze raz swoje dane/)
  assert.ok(fast.includes(`value="${quick.email}"`), 'the typed values were lost')
  // A forged stamp.
  const forged = await postForm(
    trip.slug,
    { ...asForm(values()), ...CONFIRMED, formStamp: `${Date.now() - 60_000}.forged` },
    0,
  )
  assert.match(forged, /<div role="status"/)

  assert.equal((await bookingsOf(trip.id)).length, 0, 'a bot booking was saved')
})

/** Makes the next sends fail the way Brevo does at its daily limit. */
function brevoAtLimit(): () => void {
  const real = payload.sendEmail
  payload.sendEmail = (async () => {
    throw new Error('Brevo refused the email: 402 {"message":"not enough credits"}')
  }) as typeof payload.sendEmail
  return () => {
    payload.sendEmail = real
  }
}

test('bookings: an email that did not go out is noted, counted, and sent again from the panel', async () => {
  const trip = await makeTrip()
  dropBookingsOf(trip.id)
  const result = await book(trip.id)
  assert.equal(result.kind, 'created')
  if (result.kind !== 'created') return

  const owner = email('owner-limit')
  const before = process.env.ADMIN_NOTIFY_EMAIL
  process.env.ADMIN_NOTIFY_EMAIL = owner
  const restore = brevoAtLimit()
  try {
    await sendBookingEmails(payload, result.booking, result.trip)
  } finally {
    restore()
    process.env.ADMIN_NOTIFY_EMAIL = before
  }

  let saved = await payload.findByID({
    collection: 'bookings',
    id: result.booking.id,
    overrideAccess: true,
  })
  assert.match(saved.emailIssue ?? '', /Potwierdzenie zapisu do uczestnika: .*dzienny limit/)
  assert.match(
    saved.emailIssue ?? '',
    /Powiadomienie o zapisie do Ciebie/,
    'both failures must show',
  )
  assert.equal(saved.emailIssueHandled, false)
  assert.ok(saved.emailIssueAt)

  // The panel's count above the list finds it (the notice's own query).
  const admin = await makeAdmin()
  const open = await http(
    `/api/bookings?where[and][0][emailIssue][exists]=true&where[and][1][emailIssueHandled][not_equals]=true&where[and][2][id][equals]=${saved.id}&limit=0`,
    { token: admin.token },
  )
  assert.equal(((await open.json()) as { totalDocs: number }).totalDocs, 1)

  // Nobody outside the panel can trigger a send.
  const anonymous = await http(`/api/bookings/${saved.id}/resend-confirmation`, { method: 'POST' })
  assert.equal(anonymous.status, 403)

  // Next day: "Wyślij potwierdzenie ponownie".
  const sent = outbox.length
  const resend = await http(`/api/bookings/${saved.id}/resend-confirmation`, {
    method: 'POST',
    token: admin.token,
  })
  assert.equal(resend.status, 200, await resend.clone().text())
  saved = await payload.findByID({ collection: 'bookings', id: saved.id, overrideAccess: true })
  assert.equal(saved.emailIssueHandled, true)
  assert.match(saved.emailIssue ?? '', /potwierdzenie wysłane ponownie$/)
  // The endpoint runs in the server process: its email is not in this outbox.
  assert.equal(outbox.length, sent)
})

test('bookings: a person asked to send again (too fast) is booked on the second click', async () => {
  const trip = await makeTrip()
  dropBookingsOf(trip.id)
  const person = { ...asForm(values()), ...CONFIRMED }
  const first = await postForm(trip.slug, person, 0)
  assert.match(first.replaceAll('\u00A0', ' '), /<p role="alert"[^>]*>Sprawdź jeszcze raz/)
  // The second click sends the form the answer rendered, a moment later.
  await new Promise((resolve) => setTimeout(resolve, MIN_FILL_MS + 200))
  const form = new FormData()
  for (const [name, value] of hiddenInputs(first)) form.append(name, value)
  for (const [name, value] of Object.entries(person)) form.set(name, value)
  const second = await (
    await http(`/wyjazdy/${trip.slug}/zapis`, { method: 'POST', body: form })
  ).text()
  assert.match(second, /<div role="status"/, 'no thank-you on the second click')
  const saved = await bookingsOf(trip.id)
  assert.equal(saved.length, 1)
  assert.equal(saved[0]!.email, person.email)
})

test('bookings: the places run out while the form is open — told first, then the waiting list', async () => {
  const trip = await makeTrip(true, { places: 1 })
  dropBookingsOf(trip.id)
  const fields = { ...asForm(values()), ...CONFIRMED }
  const refused = await postForm(trip.slug, fields, MIN_FILL_MS + 200, () => book(trip.id))
  assert.match(refused, /role="alert"[^>]*>Miejsca właśnie się skończyły\./)
  assert.match(refused, new RegExp(`value="${fields.email}"`), 'the form forgot what was typed')
  assert.equal((await bookingsOf(trip.id)).length, 1, 'on the waiting list without a word')

  assert.match(await postForm(trip.slug, fields, MIN_FILL_MS + 200), /<div role="status"/)
  assert.deepEqual(
    (await bookingsOf(trip.id)).map(({ status }) => status),
    ['new', 'waitlist'],
  )
})

test('bookings: a trip never carries its bookings outside the panel', async () => {
  const trip = await makeTrip()
  dropBookingsOf(trip.id)
  const result = await book(trip.id)
  assert.equal(result.kind, 'created')
  const secret = result.kind === 'created' ? result.booking.email! : ''

  const pages = [
    `/wyjazdy/${trip.slug}`,
    `/wyjazdy/${trip.slug}/zapis`,
    '/wyjazdy',
    '/',
    `/api/trips?where[slug][equals]=${trip.slug}`,
    `/api/trips/${trip.id}`,
  ]
  for (const path of pages) {
    const body = await (await http(path)).text()
    assert.ok(!body.includes(secret), `${path} shows a participant's email`)
  }
  // At the source: the site's own queries. A trip from the Local API carries
  // the panel's join (every booking, in full) unless the query turns it off,
  // and one future client component given `trip` would put it in the page.
  const content = await import('@/lib/content')
  const one = await content.getTripBySlug('pl', trip.slug)
  const listed = (await content.getUpcomingTrips('pl')).find((t) => t.id === trip.id)
  // The day after next it is a finished trip.
  const after = new Date(Date.parse(trip.endDate) + 2 * 86_400_000)
  const past = (await content.getPastTrips('pl', after)).find((t) => t.id === trip.id)
  assert.ok(one && listed && past, 'the trip was not found')
  for (const [name, found] of [
    ['getTripBySlug', one],
    ['getUpcomingTrips', listed],
    ['getPastTrips', past],
  ] as const) {
    assert.ok(!JSON.stringify(found).includes(secret), `${name} carries the trip's bookings`)
  }
})

test('bookings: the trip list for Excel — panel only, places first, nothing runs as a formula', async () => {
  const trip = await makeTrip(true, { places: 1 })
  dropBookingsOf(trip.id)
  const first = await book(trip.id, {
    firstName: 'Żaneta',
    lastName: '=HYPERLINK("x")',
    source: 'returning',
  })
  assert.equal(first.kind, 'created')
  // An image consent given and then withdrawn: the sheet says so, with the day.
  if (first.kind === 'created') {
    await payload.update({
      collection: 'bookings',
      id: first.booking.id,
      data: {
        imageConsentText: '[test] wizerunek',
        imageConsentDate: new Date().toISOString(),
        imageConsentWithdrawnAt: new Date().toISOString(),
      },
      overrideAccess: true,
    })
  }
  // Booked BEFORE the waiting list, then cancelled: listed last all the same.
  const gone = await book(trip.id, { firstName: 'Zrezygnowała' })
  assert.equal(gone.kind, 'created')
  if (gone.kind === 'created') {
    await payload.update({
      collection: 'bookings',
      id: gone.booking.id,
      data: { status: 'cancelled' },
      overrideAccess: true,
    })
  }
  const second = await book(trip.id, { firstName: 'Rezerwowa' })
  assert.equal(second.kind === 'created' && second.status, 'waitlist')

  const anonymous = await http(`/api/trips/${trip.id}/export`)
  assert.equal(anonymous.status, 403)
  const admin = await makeAdmin()
  const response = await http(`/api/trips/${trip.id}/export`, { token: admin.token })
  assert.equal(response.status, 200)
  assert.match(response.headers.get('content-type') ?? '', /^text\/csv; charset=utf-8/)
  assert.match(
    response.headers.get('content-disposition') ?? '',
    new RegExp(`attachment; filename="zapisy-${trip.slug}-\\d{4}-\\d{2}-\\d{2}\\.csv"`),
  )
  const bytes = new Uint8Array(await response.arrayBuffer())
  assert.deepEqual([...bytes.slice(0, 3)], [0xef, 0xbb, 0xbf], 'no byte-order mark')
  const lines = new TextDecoder().decode(bytes.slice(3)).trimEnd().split('\r\n')
  assert.match(lines[0]!, /^Lp\.;Imię;Nazwisko;Data urodzenia;Telefon;E-mail;/)
  assert.equal(lines.length, 4)
  assert.match(lines[1]!, /^1;Żaneta;"'=HYPERLINK\(""x""\)";01\.03\.1990;="/)
  assert.match(lines[1]!, /;zgłoszony;/)
  assert.match(lines[0]!, /;Z kim jedzie;Skąd o nas wie;Status;/)
  // The second version's columns are appended, so an old sheet keeps its place.
  assert.match(
    lines[0]!,
    /;Data zapisu;Kontakt alarmowy;Telefon alarmowy;Faktura: nazwa;Faktura: adres;Faktura: NIP;Kod rabatowy;Zgoda na wizerunek;Dodatki;Dodatki razem \(zł\)$/,
  )
  assert.match(lines[1]!, /;Długa 5\/2;00-001;/, 'the street line: street, house, flat')
  assert.match(lines[1]!, /;Jan Bliski;="\+48 600 200 300";;;;;wycofana \d{2}\.\d{2}\.\d{4};;$/)
  assert.match(lines[1]!, /;już z nami jechał\(a\);zgłoszony;/)
  assert.match(lines[2]!, /^2;Rezerwowa;.*;lista rezerwowa;/)
  assert.match(lines[3]!, /^3;Zrezygnowała;.*;rezygnacja;/)

  // A trip that does not exist, and a bad id.
  assert.equal((await http('/api/trips/999999999/export', { token: admin.token })).status, 404)
  assert.equal((await http('/api/trips/abc/export', { token: admin.token })).status, 404)
})

/** One paragraph in the editor's own shape (Lexical JSON). */
const paragraphOf = (words: string) => ({
  root: {
    type: 'root',
    direction: 'ltr' as const,
    format: '' as const,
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

test('bookings: once the Standard Information Form is published, a booking must confirm it — and keeps which version', async () => {
  const trip = await makeTrip()
  dropBookingsOf(trip.id)
  const before = await payload.findGlobal({
    slug: 'standard-information-form',
    locale: 'pl',
    fallbackLocale: false,
    depth: 0,
  })
  // Every box but the one under test — this test is about the Standard Information Form's.
  const good = { ...asForm(values()), consent: 'on', terms: 'on' }
  try {
    // Not published in Polish — whatever was there before — so no box.
    await payload.updateGlobal({
      slug: 'standard-information-form',
      locale: 'pl',
      data: { content: null },
      overrideAccess: true,
    })
    const unpublished = await (await http(`/wyjazdy/${trip.slug}/zapis`)).text()
    assert.ok(!unpublished.includes('name="sfi"'), 'a box for a document nobody wrote')

    await payload.updateGlobal({
      slug: 'standard-information-form',
      locale: 'pl',
      data: { effectiveFrom: '2027-01-01T12:00:00.000Z', content: paragraphOf(`Treść ${tag}`) },
      overrideAccess: true,
    })
    const page = await (await http(`/wyjazdy/${trip.slug}/zapis`)).text()
    assert.match(page, /<input[^>]*name="sfi"[^>]*>/, 'no box once the form is published')
    assert.ok(
      page.includes('href="/standardowy-formularz-informacyjny"'),
      'the box does not link to the document',
    )

    // The English form has its own text to confirm: published only in Polish, no box there.
    // (A trip exists in a language once it has a title there — without one the page is a 404
    // and the check would pass for nothing, so the form itself must be on the page.)
    await payload.update({
      collection: 'trips',
      id: trip.id,
      locale: 'en',
      data: { title: `Test trip ${tag}` },
      overrideAccess: true,
    })
    const english = await (await http(`/en/trips/${trip.slug}/book`)).text()
    assert.ok(english.includes('name="formStamp"'), 'the English booking form did not render')
    assert.ok(!english.includes('name="sfi"'), 'the English form asks for a Polish-only document')

    // Without the box: refused, nothing saved, the message shown.
    const refused = (await postForm(trip.slug, good, MIN_FILL_MS + 200)).replaceAll('\u00A0', ' ')
    assert.match(refused, /<p id="sfi-error"[^>]*>Zapis wymaga potwierdzenia, że znasz Standardowy/)
    assert.equal((await bookingsOf(trip.id)).length, 0, 'booked without confirming the form')

    // With it: saved, and the booking says which version was confirmed.
    const answer = await postForm(trip.slug, { ...good, sfi: 'on' }, MIN_FILL_MS + 200)
    assert.match(answer.replaceAll('<!-- -->', ''), /<div role="status"/)
    const [saved] = await bookingsOf(trip.id)
    assert.ok(saved, 'nothing saved')
    assert.match(
      saved.sfiVersion ?? '',
      /^wersja \d+ z \d{4}-\d{2}-\d{2}, obowiązuje od .*, język pl$/,
    )

    // Its page is public, in both languages' own addresses.
    assert.equal((await http('/standardowy-formularz-informacyjny')).status, 200)
    assert.equal((await http('/en/standard-information-form')).status, 200)
    assert.equal((await http('/standard-information-form')).status, 404)
  } finally {
    // Put back what was there: the shared database is not this test's to change.
    await payload.updateGlobal({
      slug: 'standard-information-form',
      locale: 'pl',
      data: { effectiveFrom: before.effectiveFrom ?? null, content: before.content ?? null },
      overrideAccess: true,
    })
  }
})

test('bookings: the second form — new fields saved, the voluntary boxes, the newsletter sign-up', async () => {
  const trip = await makeTrip()
  dropBookingsOf(trip.id)
  const page = (await http(`/wyjazdy/${trip.slug}/zapis`).then((r) => r.text())).replaceAll(
    '\u00A0',
    ' ',
  )
  // The new inputs are there; the two voluntary boxes are not required.
  for (const name of [
    'phonePrefix',
    'houseNumber',
    'emergencyName',
    'emergencyPhone',
    'invoiceName',
    'discountCode',
  ]) {
    assert.ok(page.includes(`name="${name}"`), `no input ${name}`)
  }
  assert.match(page, /<input[^>]*type="checkbox"[^>]*name="image"(?![^>]*required)[^>]*>/)
  assert.match(page, /<input[^>]*type="checkbox"[^>]*name="marketing"(?![^>]*required)[^>]*>/)
  assert.match(page, /<h2[^>]*id="summary-title"[^>]*>Podsumowanie/)
  assert.ok(page.includes('<details'), 'the invoice block is not in the HTML')

  // A started invoice without its address: refused, the block named.
  const half = asForm(values({ invoiceName: 'Firma bez adresu' }))
  const refused = await postForm(trip.slug, { ...half, ...CONFIRMED }, MIN_FILL_MS + 200)
  assert.match(refused, /<p id="invoiceStreet-error"/)
  assert.equal((await bookingsOf(trip.id)).length, 0)

  // Everything given, both boxes ticked.
  const marketing = email('newsletter-from-booking')
  cleanup(() =>
    payload.delete({
      collection: 'newsletter',
      where: { email: { equals: marketing } },
      overrideAccess: true,
    }),
  )
  const full = asForm(
    values({
      email: marketing,
      phonePrefix: '+49',
      phone: '30 1234567',
      discountCode: 'lato25',
      invoiceName: 'Firma Testowa',
      invoiceStreet: 'Biznesowa 1',
      invoicePostalCode: '00-002',
      invoiceCity: 'Kraków',
      invoiceNip: '123-456-32-18',
      image: true,
      marketing: true,
    }),
  )
  const answer = await postForm(trip.slug, { ...full, ...CONFIRMED }, MIN_FILL_MS + 200)
  assert.match(answer, /<div role="status"/)
  const [saved] = await bookingsOf(trip.id)
  assert.ok(saved, 'nothing saved')
  assert.equal(saved.phone, '+49 30 1234567')
  assert.equal(saved.houseNumber, '5')
  assert.equal(saved.apartmentNumber, '2')
  assert.equal(saved.emergencyName, 'Jan Bliski')
  assert.equal(saved.emergencyPhone, '+48 600 200 300')
  assert.equal(saved.invoiceNip, '1234563218')
  assert.equal(saved.discountCode, 'LATO25')
  assert.equal(saved.price, trip.price, "a code only SAVES — the price stays the trip's")
  assert.ok(
    (saved.imageConsentText ?? '').startsWith(`[${IMAGE_CONSENT_VERSION} pl] Wyrażam zgodę`),
    saved.imageConsentText ?? '',
  )
  assert.ok(saved.imageConsentDate, 'no date of the image consent')

  // The marketing box = a newsletter sign-up, double opt-in: pending, with the
  // newsletter's own consent text, NOT subscribed until the button is clicked.
  const signups = await payload.find({
    collection: 'newsletter',
    where: { email: { equals: marketing } },
    limit: 2,
    overrideAccess: true,
  })
  assert.equal(signups.docs.length, 1, 'the box did not sign anybody up')
  assert.equal(signups.docs[0]!.status, 'pending')
  assert.ok(
    (signups.docs[0]!.consentText ?? '').startsWith(`[${NEWSLETTER_CONSENT_VERSION} pl]`),
    signups.docs[0]!.consentText ?? '',
  )

  // Nothing ticked: no image consent saved, nobody signed up.
  const plain = asForm(values({ email: email('plain-booking') }))
  await postForm(trip.slug, { ...plain, ...CONFIRMED }, MIN_FILL_MS + 200)
  const other = (await bookingsOf(trip.id)).find((b) => b.email === plain.email)
  assert.ok(other, 'the plain booking was not saved')
  assert.equal(other.imageConsentText ?? null, null)
  assert.equal(other.imageConsentDate ?? null, null)
  const none = await payload.count({
    collection: 'newsletter',
    where: { email: { equals: plain.email } },
    overrideAccess: true,
  })
  assert.equal(none.totalDocs, 0, 'a booking signed somebody up without the box')
})

/** A trip (4990 zł) offering a bike with sizes at its own price, and a room. */
async function tripWithExtras() {
  const make = async (pl: string, en: string, price: number, sizes: [string, string][]) => {
    const extra = await payload.create({
      collection: 'extras',
      locale: 'pl',
      data: { name: `${pl} ${tag}`, price, options: sizes.map(([label]) => ({ label })) },
      overrideAccess: true,
    })
    cleanup(() => payload.delete({ collection: 'extras', id: extra.id, overrideAccess: true }))
    await payload.update({
      collection: 'extras',
      id: extra.id,
      locale: 'en',
      data: {
        name: `${en} ${tag}`,
        options: extra.options?.map(({ id }, index) => ({ id, label: sizes[index]![1] })),
      },
      overrideAccess: true,
    })
    return extra
  }
  const bike = await make('Rower', 'Bike', 600, [
    ['Mały', 'Small'],
    ['Duży', 'Large'],
  ])
  const room = await make('Pokój', 'Room', 900, [])
  const elsewhere = await make('Obcy', 'Foreign', 50, [])
  const trip = await makeTrip()
  dropBookingsOf(trip.id)
  await payload.update({
    collection: 'trips',
    id: trip.id,
    data: { extras: [{ extra: bike.id, price: 750 }, { extra: room.id }], _status: 'published' },
    overrideAccess: true,
  })
  return { trip, bike, room, elsewhere, large: bike.options![1]!.id! }
}

test('extras: priced by the trip, added to the price, kept when the list changes', async () => {
  await setDeposit(30)
  const { trip, bike, room, elsewhere, large } = await tripWithExtras()
  await payload.update({
    collection: 'trips',
    id: trip.id,
    locale: 'en',
    data: { title: `Trip ${tag}` },
    overrideAccess: true,
  })
  const result = await createBooking(payload, {
    tripId: trip.id,
    values: values({
      extras: [
        { id: bike.id, option: large },
        { id: room.id, option: '' },
        // Not on this trip: a tampered form gets nothing for it.
        { id: elsewhere.id, option: '' },
      ],
    }),
    locale: 'en',
    consentText: `[test] zgoda ${tag}`,
    termsVersion: null,
    sfiVersion: null,
    imageConsentText: null,
  })
  assert.equal(result.kind, 'created')
  await payload.update({
    collection: 'extras',
    id: bike.id,
    locale: 'pl',
    data: { name: 'Inny', price: 1 },
    overrideAccess: true,
  })
  const [saved] = await bookingsOf(trip.id)
  assert.equal(saved!.price, 4990 + 750 + 900)
  assert.equal(saved!.deposit, 1992, '30% of the price with the extras')
  assert.deepEqual(
    saved!.extras!.map(({ name, option, price, label }) => [name, option, price, label]),
    [
      [`Rower ${tag}`, 'Duży', 750, `Bike ${tag}: Large`],
      [`Pokój ${tag}`, null, 900, `Room ${tag}`],
    ],
  )

  // The emails, the contract and Excel say what the price is made of.
  if (result.kind !== 'created') return
  const owner = email('extras-owner')
  const before = process.env.ADMIN_NOTIFY_EMAIL
  process.env.ADMIN_NOTIFY_EMAIL = owner
  try {
    await sendBookingEmails(payload, result.booking, result.trip)
  } finally {
    process.env.ADMIN_NOTIFY_EMAIL = before
  }
  const mail = (to: string) => outbox.findLast((m) => m.to === to)!.text.replace(/\u00A0/g, ' ')
  assert.match(
    mail(saved!.email!),
    new RegExp(
      `Bike ${tag}: Large — PLN 750\\nRoom ${tag} — PLN 900\\nPrice with extras: PLN 6,640\\nDeposit: 30% \\(PLN 1,992\\)`,
    ),
  )
  assert.match(
    mail(owner),
    new RegExp(`Rower ${tag}: Duży — 750 zł\\nPokój ${tag} — 900 zł\\nCena z dodatkami: 6 640 zł`),
  )
  const admin = await makeAdmin()
  const sheet = await http(`/api/trips/${trip.id}/export`, { token: admin.token })
  assert.match(
    (await sheet.text()).replace(/\u00A0/g, ' '),
    new RegExp(`;"Rower ${tag}: Duży — 750 zł; Pokój ${tag} — 900 zł";1650`),
  )

  // A size corrected in the panel: the next confirmation must not say the old one.
  await payload.update({
    collection: 'bookings',
    id: saved!.id,
    data: { extras: [{ ...saved!.extras![0]!, option: 'Mały' }, saved!.extras![1]!] },
    overrideAccess: true,
  })
  const [corrected] = await bookingsOf(trip.id)
  assert.deepEqual(
    corrected!.extras!.map(({ label }) => label),
    [null, `Room ${tag}`],
  )
})

test('extras: a price changed while the form was open is shown first, not booked in silence', async () => {
  const { trip, bike, room, large } = await tripWithExtras()
  const chosen = asForm(
    values({
      extras: [
        { id: bike.id, option: large },
        { id: room.id, option: '' },
      ],
    }),
  )
  const offer = (extras: object[]) =>
    payload.update({
      collection: 'trips',
      id: trip.id,
      data: { extras, _status: 'published' } as never,
      overrideAccess: true,
    })
  const refused = await postForm(
    trip.slug,
    { ...chosen, ...CONFIRMED },
    MIN_FILL_MS + 200,
    // The bike costs more now, the room is withdrawn.
    () => offer([{ extra: bike.id, price: 800 }]),
  )
  assert.match(refused, /role="alert"[^>]*>Cena, zaliczka albo dodatki zmieniły się/)
  assert.doesNotMatch(refused, new RegExp(`name="${extraField(room.id)}"`), 'still on offer')
  assert.match(refused, new RegExp(`<option value="${large}" selected="">`), 'the size was lost')
  assert.equal((await bookingsOf(trip.id)).length, 0)

  const booked = await postForm(trip.slug, { ...chosen, ...CONFIRMED }, MIN_FILL_MS + 200)
  assert.match(booked, /<div role="status"/)
  assert.equal((await bookingsOf(trip.id))[0]!.price, 4990 + 800)
})

test('extras: the form asks for the missing size, keeps the ticks, then books the sum', async () => {
  const { trip, bike, room, large } = await tripWithExtras()
  const person = { ...values({ extras: [{ id: room.id, option: '' }] }) }
  const post = (extras: BookingValues['extras']) =>
    postForm(trip.slug, { ...asForm({ ...person, extras }), ...CONFIRMED }, MIN_FILL_MS + 200)

  const refused = await post([
    { id: bike.id, option: '' },
    { id: room.id, option: '' },
  ])
  assert.match(refused, new RegExp(`id="${extraOptionField(bike.id)}-error"`))
  for (const { id } of [bike, room]) {
    const box = refused.match(new RegExp(`<input[^>]*name="${extraField(id)}"[^>]*>`))?.[0] ?? ''
    assert.match(box, /checked=""/, 'a tick was lost with the refusal')
  }
  assert.equal((await bookingsOf(trip.id)).length, 0)

  const booked = await post([{ id: bike.id, option: large }])
  assert.match(booked, /<div role="status"/)
  assert.equal((await bookingsOf(trip.id))[0]!.price, 4990 + 750)
})

test('extras: a booking added in the panel counts them, unless a price is typed', async () => {
  await setDeposit(30)
  const { trip } = await tripWithExtras()
  const add = (data: object) =>
    payload.create({
      collection: 'bookings',
      data: {
        trip: trip.id,
        firstName: 'Panel',
        lastName: tag,
        email: email(`panel-${Math.random()}`),
        extras: [{ name: 'Rower', price: 600 }],
        ...data,
      } as never,
      overrideAccess: true,
    })
  const amounts = async (data: object) => {
    const { price, deposit, depositPercent } = await add(data)
    return [price, deposit, depositPercent ?? null]
  }
  assert.deepEqual(await amounts({}), [5590, 1677, 30])
  assert.deepEqual(await amounts({ price: 5000 }), [5000, 1500, 30], 'of the price typed')
  assert.deepEqual(await amounts({ price: 5000, deposit: 700 }), [5000, 700, null], 'typed by hand')
  assert.deepEqual(await amounts({ deposit: 0 }), [5590, 0, null], 'none, on purpose')
})

test('deposit: a percent on the trip, the amount in the form’s summary; 0 says nothing', async () => {
  const trip = await makeTrip()
  const read = async (path: string) =>
    (await (await http(path)).text()).replaceAll('<!-- -->', '').replaceAll('\u00A0', ' ')
  const pages = async () => {
    const [page, form] = await Promise.all([
      read(`/wyjazdy/${trip.slug}`),
      read(`/wyjazdy/${trip.slug}/zapis`),
    ])
    const main = page.slice(page.indexOf('<main'), page.indexOf('</main>'))
    return {
      main,
      summary: /<section aria-labelledby="summary-title"[\s\S]*?<\/section>/.exec(form)![0],
    }
  }
  await setDeposit(25)
  const quarter = await pages()
  assert.match(quarter.main, /<dt[^>]*>Zaliczka<\/dt><dd[^>]*>25%<\/dd><dd[^>]*>przy zapisie</)
  assert.match(quarter.main, /<p[^>]*>Zaliczka 25% przy zapisie</)
  // 4990 × 25% = 1247.50.
  assert.match(quarter.summary, /<dt[^>]*>Zaliczka<\/dt><dd[^>]*>25% \(1 248 zł\)</)
  await setDeposit(0)
  const none = await pages()
  assert.doesNotMatch(none.main, /Zaliczka/)
  assert.doesNotMatch(none.summary, /aliczk/)
})

test('deposit: changed while the form was open, it is shown first, not booked in silence', async () => {
  await setDeposit(30)
  const trip = await makeTrip()
  dropBookingsOf(trip.id)
  const fields = { ...asForm(values()), ...CONFIRMED }
  const refused = await postForm(trip.slug, fields, MIN_FILL_MS + 200, () => setDeposit(40))
  assert.match(refused, /role="alert"[^>]*>Cena, zaliczka albo dodatki zmieniły się/)
  assert.equal((await bookingsOf(trip.id)).length, 0)
  assert.match(await postForm(trip.slug, fields, MIN_FILL_MS + 200), /<div role="status"/)
  assert.equal((await bookingsOf(trip.id))[0]!.deposit, 1996)
})
