import assert from 'node:assert/strict'

import { CONTACT_CONSENT_VERSION } from '@/lib/consent'
import { checkContact } from '@/lib/contactForm'
import { notifyOwnerOfMessage, saveContactMessage } from '@/lib/contactService'
import { sweepOldMessages } from '@/lib/dailySweep'
import { MIN_FILL_MS } from '@/lib/formGuard'
import type { Message } from '@/payload-types'

import { cleanup, email, http, makeAdmin, makeTrip, outbox, payload, tag, test } from './harness'

/**
 * The contact form (rule 44): the page, one message sent through the real
 * form the way a browser without JavaScript sends it, the bot traps, the
 * closed REST, Agata's email (sent from THIS process through the service —
 * the server's own emails are out of the tests' reach), and the retention.
 */

const DAY = 86_400_000

/** Every message a test leaves behind goes, by its tagged address. */
cleanup(() =>
  payload.delete({
    collection: 'messages',
    where: { email: { contains: tag } },
    overrideAccess: true,
  }),
)

async function messagesFrom(address: string): Promise<Message[]> {
  const { docs } = await payload.find({
    collection: 'messages',
    where: { email: { equals: address } },
    depth: 0,
    limit: 10,
    overrideAccess: true,
  })
  return docs
}

/** The contact form's hidden inputs, from ITS form — never the footer's newsletter one. */
function hiddenInputs(page: string): [string, string][] {
  const html =
    [...page.matchAll(/<form[^>]*>[\s\S]*?<\/form>/g)].find((m) =>
      m[0].includes('formStamp'),
    )?.[0] ?? ''
  return [...html.matchAll(/<input type="hidden" name="([^"]+)"(?: value="([^"]*)")?/g)].map(
    (m) => [m[1]!, (m[2] ?? '').replaceAll('&quot;', '"').replaceAll('&amp;', '&')],
  )
}

/** Opens `path`, waits `waitMs`, posts its contact form with `fields`; the answer's HTML. */
async function postContact(path: string, fields: Record<string, string>, waitMs: number) {
  const page = await (await http(path)).text()
  await new Promise((resolve) => setTimeout(resolve, waitMs))
  const form = new FormData()
  for (const [name, value] of hiddenInputs(page)) form.append(name, value)
  for (const [name, value] of Object.entries(fields)) form.set(name, value)
  const answer = await (await http(path, { method: 'POST', body: form })).text()
  // `fixOrphans` binds one-letter words with a no-break space; React splits text with comments.
  return answer.replaceAll('\u00A0', ' ').replaceAll('<!-- -->', '')
}

function message(address: string, changes: Record<string, string> = {}): Record<string, string> {
  return {
    name: 'Anna Testowa',
    email: address,
    phone: '',
    topic: 'other',
    trip: '',
    message: 'Czy można dołączyć do wyjazdu z własnym rowerem?',
    consent: 'on',
    ...changes,
  }
}

test('contact: the page has the form, its clause, and the upcoming trips to choose from', async () => {
  const trip = await makeTrip()
  const page = (await (await http('/kontakt')).text()).replaceAll('<!-- -->', '')
  assert.match(page, /<form[^>]*>[\s\S]*name="formStamp"/, 'no form with a time stamp')
  assert.match(page, /<input[^>]*name="website"/, 'no honeypot')
  assert.match(page, /<label for="contact-message"[^>]*>Wiadomość<\/label>/)
  assert.ok(page.includes('żeby odpowiedzieć na tę wiadomość'), 'no clause under the form')
  assert.match(page, new RegExp(`<option value="${trip.id}">Wyjazd testowy ${tag}`))
  // Rendered per request (the stamp must be fresh): no ISR copy.
  const cache = (await http('/kontakt')).headers.get('cache-control') ?? ''
  assert.ok(!/s-maxage/.test(cache), `the contact page is cached: ${cache}`)
})

test('contact: a trip page asks with its trip already chosen — in both languages', async () => {
  const trip = await makeTrip()
  const tripPage = await (await http(`/wyjazdy/${trip.slug}`)).text()
  assert.ok(tripPage.includes(`href="/kontakt?wyjazd=${trip.slug}"`), 'no ask link with the trip')

  const pl = await (await http(`/kontakt?wyjazd=${trip.slug}`)).text()
  assert.match(pl, /<option value="trip" selected="">/, 'the topic is not "trip"')
  assert.match(pl, new RegExp(`<option value="${trip.id}" selected="">`), 'the trip is not chosen')

  await payload.update({
    collection: 'trips',
    id: trip.id,
    locale: 'en',
    data: { title: `Test trip ${tag}` },
    overrideAccess: true,
  })
  const en = await (await http(`/en/contact?trip=${trip.slug}`)).text()
  assert.match(en, new RegExp(`<option value="${trip.id}" selected="">Test trip ${tag}`))
  // The Polish name of the query on the English page chooses nothing.
  const mixed = await (await http(`/en/contact?wyjazd=${trip.slug}`)).text()
  assert.ok(!mixed.includes(`<option value="${trip.id}" selected="">`))
})

test('contact: the real form, posted without JavaScript, refuses, keeps, then sends', async () => {
  const trip = await makeTrip()
  const address = email('contact-form')

  const refused = await postContact(
    '/kontakt',
    message(address, { name: '', message: 'hej', topic: 'trip', trip: String(trip.id) }),
    MIN_FILL_MS + 200,
  )
  assert.match(refused, /<p id="contact-name-error"[^>]*>To pole jest wymagane\./)
  assert.match(refused, /<p id="contact-message-error"[^>]*>Napisz trochę więcej/)
  // What `useRevealOnError` takes the visitor to: the summary can take focus
  // (a live form with a navy, unmoving error read as "nothing happened") and
  // the field to blame is marked.
  const summary = refused.match(/<p[^>]*role="alert"[^>]*>/)?.[0] ?? ''
  assert.ok(summary.includes('tabindex="-1"'), `the summary cannot take focus: ${summary}`)
  assert.match(refused, /<textarea[^>]*aria-invalid="true"/, 'the invalid field is not marked')
  assert.ok(refused.includes(`value="${address}"`), 'the form forgot the address')
  // Attribute order is React's, not ours: find the box, then look inside it.
  const box = refused.match(/<input type="checkbox"[^>]*name="consent"[^>]*>/)?.[0] ?? ''
  assert.ok(box.includes('checked=""'), `the box was unticked: ${box}`)
  assert.match(refused, new RegExp(`<option value="${trip.id}" selected="">`), 'the trip was lost')
  assert.ok(!refused.includes('role="status"'), 'a thank-you for a refused message')
  assert.equal((await messagesFrom(address)).length, 0)

  const sent = await postContact(
    '/kontakt',
    message(address, { phone: '600 100 200', topic: 'trip', trip: String(trip.id) }),
    MIN_FILL_MS + 200,
  )
  assert.match(sent, /<div role="status"[^>]*><h2[^>]*>Dziękujemy — wiadomość dotarła!<\/h2>/)
  assert.ok(sent.includes(`Odpowiemy na adres ${address}`))
  const [saved] = await messagesFrom(address)
  assert.ok(saved, 'nothing saved')
  assert.equal(saved.name, 'Anna Testowa')
  assert.equal(saved.phone, '600 100 200')
  assert.equal(saved.topic, 'trip')
  assert.equal(saved.trip, trip.id)
  assert.equal(saved.status, 'new')
  assert.equal(saved.locale, 'pl')
  assert.ok(
    saved.consentText.startsWith(
      `[${CONTACT_CONSENT_VERSION} pl] Zapoznałem(-am) się z polityką prywatności.`,
    ),
    saved.consentText,
  )
})

test('contact: a bot gets the thank-you and nothing is saved; a quick person is asked again', async () => {
  const address = email('contact-bot')
  const trapped = await postContact(
    '/kontakt',
    message(address, { website: 'https://spam.example' }),
    MIN_FILL_MS + 200,
  )
  assert.match(trapped, /<div role="status"/, 'a bot must see the same thank-you')
  const forged = await postContact(
    '/kontakt',
    message(address, { formStamp: `${Date.now() - 60_000}.forged` }),
    0,
  )
  assert.match(forged, /<div role="status"/)
  const quick = await postContact('/kontakt', message(address), 0)
  assert.match(quick, /<p role="alert"[^>]*>Sprawdź jeszcze raz wiadomość/)
  assert.ok(quick.includes('Czy można dołączyć do wyjazdu'), 'the typed message was lost')
  assert.equal((await messagesFrom(address)).length, 0, 'a bot message was saved')
})

test('contact: nobody creates messages through REST, and only the panel reads them', async () => {
  const body = JSON.stringify({
    name: 'Rest',
    email: email('contact-rest'),
    message: 'Wiadomość prosto do API.',
    consentText: 'nic',
    consentDate: new Date().toISOString(),
  })
  assert.equal((await http('/api/messages', { method: 'POST', body })).status, 403)
  const admin = await makeAdmin()
  assert.equal(
    (await http('/api/messages', { method: 'POST', body, token: admin.token })).status,
    403,
    'the panel can create a message',
  )
  assert.equal((await http('/api/messages')).status, 403, 'anyone reads the messages')
  assert.equal((await http('/api/messages', { token: admin.token })).status, 200)
})

const formRead = (fields: Record<string, string>) => (name: string) => fields[name]

/**
 * Runs `fn` with these variables, then puts back exactly what was there —
 * `delete` for an unset one: `process.env.X = undefined` stores the STRING
 * "undefined", and every later suite would email an address of that name.
 */
async function withEnv(env: Record<string, string>, fn: () => Promise<void>) {
  const before = Object.fromEntries(Object.keys(env).map((key) => [key, process.env[key]]))
  Object.assign(process.env, env)
  try {
    await fn()
  } finally {
    for (const [key, value] of Object.entries(before)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  }
}

test('contact: Agata gets the whole message, and the reply goes to the person who wrote', async () => {
  const trip = await makeTrip()
  const address = email('contact-notice')
  const check = checkContact(
    formRead(message(address, { topic: 'trip', trip: String(trip.id), phone: '+48 600 100 200' })),
  )
  const saved = await saveContactMessage(payload, { check, locale: 'en', consentText: 'test' })
  const owner = email('contact-owner')
  outbox.length = 0
  await withEnv(
    { ADMIN_NOTIFY_EMAIL: owner, EMAIL_FROM: 'rezerwacje@enjoy-the-ride.example' },
    () => notifyOwnerOfMessage(payload, saved),
  )
  const [sent] = outbox.filter((mail) => mail.to === owner)
  assert.ok(sent, 'no email to Agata')
  assert.equal(sent.replyTo, address, 'a reply would not reach the person')
  assert.equal(sent.from, 'kontakt@enjoy-the-ride.example', 'not from kontakt@')
  assert.match(sent.subject, new RegExp(`Anna Testowa — Wyjazd testowy ${tag}`))
  assert.ok(sent.text.includes('+48 600 100 200'))
  assert.ok(sent.text.includes('Czy można dołączyć do wyjazdu'))
  assert.ok(sent.text.includes(`/admin/collections/messages/${saved.id}`))
  assert.match(sent.text, /po angielsku/, 'an English message should say so')
})

test('contact: a failed email is noted on the message, which stays', async () => {
  const address = email('contact-limit')
  const saved = await saveContactMessage(payload, {
    check: checkContact(formRead(message(address))),
    locale: 'pl',
    consentText: 'test',
  })
  const real = payload.sendEmail
  payload.sendEmail = (async () => {
    throw new Error('Brevo refused the email: 402 {"message":"not enough credits"}')
  }) as typeof payload.sendEmail
  try {
    await withEnv({ ADMIN_NOTIFY_EMAIL: email('contact-owner2') }, () =>
      notifyOwnerOfMessage(payload, saved),
    )
  } finally {
    payload.sendEmail = real
  }
  const [after] = await messagesFrom(address)
  assert.ok(after, 'the message is gone')
  assert.match(after.emailIssue ?? '', /dzienny limit/)
})

test('contact: a trip gone from the site does not cost the message', async () => {
  const draft = await makeTrip(false)
  const address = email('contact-draft')
  const saved = await saveContactMessage(payload, {
    check: checkContact(formRead(message(address, { topic: 'trip', trip: String(draft.id) }))),
    locale: 'pl',
    consentText: 'test',
  })
  assert.equal(saved.trip ?? null, null, 'an unpublished trip was linked')
  assert.equal(saved.message, 'Czy można dołączyć do wyjazdu z własnym rowerem?')
})

test('contact: the nightly sweep deletes messages after 12 months, not before', async () => {
  const save = async (name: string) =>
    saveContactMessage(payload, {
      check: checkContact(formRead(message(email(name)))),
      locale: 'pl',
      consentText: 'test',
    })
  const old = await save('contact-old')
  const fresh = await save('contact-fresh')
  // Back-dated through the adapter: Payload sets `createdAt` itself.
  await payload.db.updateOne({
    collection: 'messages',
    id: old.id,
    data: { createdAt: new Date(Date.now() - 370 * DAY).toISOString() },
  })
  await payload.db.updateOne({
    collection: 'messages',
    id: fresh.id,
    data: { createdAt: new Date(Date.now() - 300 * DAY).toISOString() },
  })
  await sweepOldMessages(payload)
  const left = await payload.find({
    collection: 'messages',
    where: { id: { in: [old.id, fresh.id] } },
    depth: 0,
    overrideAccess: true,
  })
  assert.deepEqual(
    left.docs.map((doc) => doc.id),
    [fresh.id],
  )
})

test('contact: over the daily email cap the message is kept, only the email is left out', async () => {
  const address = email('contact-over-cap')
  const message = await saveContactMessage(payload, {
    check: checkContact(
      (name) =>
        ({ name: 'Ala', email: address, message: 'Czy są jeszcze miejsca?', consent: 'on' })[name],
    ),
    locale: 'pl',
    consentText: 'x',
  })
  const before = outbox.length
  await notifyOwnerOfMessage(payload, message, false)
  assert.equal(outbox.length, before, 'an email went out over the cap')
  assert.match((await messagesFrom(address))[0]?.emailIssue ?? '', /dzienny limit/i)
})
