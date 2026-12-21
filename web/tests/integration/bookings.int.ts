import assert from 'node:assert/strict'

import { sendBookingEmails } from '@/lib/bookingEmails'
import type { BookingValues } from '@/lib/bookingForm'
import { createBooking } from '@/lib/bookingService'
import { BOOKING_CONSENT_VERSION } from '@/lib/consent'
import { MIN_FILL_MS } from '@/lib/formGuard'
import type { Booking } from '@/payload-types'

import { cleanup, email, http, makeAdmin, makeTrip, outbox, payload, tag, test } from './harness'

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
    phone: '+48 600 100 200',
    birthDate: '1990-03-01',
    street: 'ul. Długa 5',
    postalCode: '00-001',
    city: 'Warszawa',
    country: 'Polska',
    companion: '',
    message: '',
    source: '',
    ...changes,
  }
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
  assert.equal(saved.deposit, 1000)

  // A later price change does not touch what this person agreed to pay.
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
})

test('bookings: the same address twice is one booking', async () => {
  const trip = await makeTrip()
  dropBookingsOf(trip.id)
  const first = values()
  assert.equal((await book(trip.id, first)).kind, 'created')
  const second = await book(trip.id, { ...first, email: first.email.toUpperCase() })
  assert.equal(second.kind, 'duplicate')
  assert.equal((await bookingsOf(trip.id)).length, 1)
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

  // A cancellation gives the place back.
  const [taken] = await bookingsOf(trip.id)
  await payload.update({
    collection: 'bookings',
    id: taken!.id,
    data: { status: 'cancelled' },
    overrideAccess: true,
  })
  const third = await book(trip.id)
  assert.equal(third.kind === 'created' && third.status, 'new')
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
  const result = await book(trip.id, { source: 'friend' }, 'en' as 'pl')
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
  assert.match(notice.text, /ul\. Długa 5, 00-001 Warszawa, Polska/)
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
  assert.ok(plHtml.includes('Wyrażam zgodę na przetwarzanie moich danych osobowych'))
  assert.ok(plHtml.includes('name="birthDate"'))

  const en = await http(`/en/trips/${trip.slug}/book`)
  assert.equal(en.status, 200)
  assert.ok((await en.text()).includes('I consent to the processing of my personal data'))
  assert.equal((await http(`/en/trips/${trip.slug}/zapis`)).status, 404)

  const draft = await makeTrip(false)
  assert.equal((await http(`/wyjazdy/${draft.slug}/zapis`)).status, 404)

  const started = await makeTrip(true, {
    startDate: new Date(Date.now() - 2 * DAY).toISOString(),
    endDate: new Date(Date.now() + 5 * DAY).toISOString(),
  })
  const closed = await (await http(`/wyjazdy/${started.slug}/zapis`)).text()
  assert.ok(closed.includes('Zapisy na ten wyjazd są zamknięte.'))
  assert.ok(!closed.includes('name="birthDate"'), 'a form on a started trip')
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
  const wrong = { ...values({ birthDate: '2015-01-01', source: 'facebook' }) } as Record<
    string,
    string
  >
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
    /<input[^>]*id="birthDate"[^>]*aria-invalid="true"|<input[^>]*aria-invalid="true"[^>]*id="birthDate"/,
  )
  assert.match(refused, /<p id="consent-error"[^>]*>Bez tej zgody nie możemy przyjąć zapisu\./)
  assert.match(refused, /value="2015-01-01"/, 'the form forgot what was typed')
  assert.match(refused, /<option value="facebook" selected=""/, 'the form forgot the answer')
  assert.ok(!refused.includes('role="status"'), 'a thank-you for a refused booking')
  assert.equal((await bookingsOf(trip.id)).length, 0)

  const good = { ...values(), ...CONFIRMED, source: 'instagram' } as Record<string, string>
  const answer = (await (await send(good)).text()).replaceAll('<!-- -->', '')
  assert.match(answer, /<div role="status"[^>]*><h2[^>]*>Dziękujemy — zapis przyjęty!<\/h2>/)
  assert.ok(!answer.includes('id="firstName"'), 'the form is still there')
  const [saved] = await bookingsOf(trip.id)
  assert.ok(saved, 'nothing saved')
  assert.equal(saved.email, good.email)
  assert.equal(saved.source, 'instagram', '"Skąd o nas wiesz?" not saved')
  assert.ok(
    (saved.consentText ?? '').startsWith(
      `[${BOOKING_CONSENT_VERSION} pl] Wyrażam zgodę na przetwarzanie moich danych osobowych`,
    ),
    saved.consentText ?? '',
  )
  assert.equal(saved.locale, 'pl')
})

/** Posts the real form of `slug` with `fields`, after `waitMs`. */
async function postForm(slug: string, fields: Record<string, string>, waitMs: number) {
  const page = await (await http(`/wyjazdy/${slug}/zapis`)).text()
  await new Promise((resolve) => setTimeout(resolve, waitMs))
  const form = new FormData()
  for (const [name, value] of hiddenInputs(page)) form.append(name, value)
  for (const [name, value] of Object.entries(fields)) form.set(name, value)
  return await (await http(`/wyjazdy/${slug}/zapis`, { method: 'POST', body: form })).text()
}

test('bookings: a bot gets the thank-you and nothing is saved or sent', async () => {
  const trip = await makeTrip()
  dropBookingsOf(trip.id)
  const good = { ...values(), ...CONFIRMED } as Record<string, string>

  // The honeypot filled, after a human-like wait.
  const trapped = await postForm(
    trip.slug,
    { ...good, website: 'https://spam.example' },
    MIN_FILL_MS + 200,
  )
  assert.match(trapped, /<div role="status"/, 'a bot must see the same thank-you')
  // Sent at once: maybe a bot, maybe a person with autofill — asked to
  // check and send again, with what was typed kept; nothing saved yet.
  const quick = { ...values(), ...CONFIRMED } as Record<string, string>
  const fast = (await postForm(trip.slug, quick, 0)).replaceAll('\u00A0', ' ')
  assert.match(fast, /<p role="alert"[^>]*>Sprawdź jeszcze raz swoje dane/)
  assert.ok(fast.includes(`value="${quick.email}"`), 'the typed values were lost')
  // A forged stamp.
  const forged = await postForm(
    trip.slug,
    { ...values(), ...CONFIRMED, formStamp: `${Date.now() - 60_000}.forged` } as Record<
      string,
      string
    >,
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
  const person = { ...values(), ...CONFIRMED } as Record<string, string>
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
  assert.ok(one && listed, 'the trip was not found')
  for (const [name, found] of [
    ['getTripBySlug', one],
    ['getUpcomingTrips', listed],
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
  const good = { ...values(), consent: 'on', terms: 'on' } as Record<string, string>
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
