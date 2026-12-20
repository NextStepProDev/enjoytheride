import assert from 'node:assert/strict'

import { commitTransaction, createLocalReq, initTransaction } from 'payload'
import { sql } from '@payloadcms/db-postgres'

import { txOf } from '@/lib/bookingService'
import { LOCK_QUEUE, processBroadcast, queueBroadcast } from '@/lib/broadcastSender'
import { NEWSLETTER_CONSENT_VERSION } from '@/lib/consent'
import { sweepPendingNewsletter } from '@/lib/dailySweep'
import { subscribe, unsubscribeByToken } from '@/lib/newsletter'
import type { Broadcast, Newsletter } from '@/payload-types'

import { cleanup, email, http, outbox, payload, tag, test } from './harness'

/**
 * The newsletter (stage 6): a sign-up waits for its confirmation BUTTON
 * (double opt-in — a link opened by a scanner confirms nothing), only
 * confirmed addresses get it, from its own sender, with a real way out —
 * a link in the email and the inbox's one-click button.
 */

// Every row this file makes, whoever made it (the server's action included).
cleanup(() =>
  payload.delete({
    collection: 'newsletter',
    where: { email: { like: tag } },
    overrideAccess: true,
  }),
)

const find = async (address: string): Promise<Newsletter | undefined> =>
  (
    await payload.find({
      collection: 'newsletter',
      where: { email: { equals: address } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
  ).docs[0]

async function row(address: string, data: Partial<Newsletter>): Promise<Newsletter> {
  return payload.create({
    collection: 'newsletter',
    data: {
      email: address,
      status: 'subscribed',
      locale: 'pl',
      consentText: '[test] zgoda',
      consentDate: new Date().toISOString(),
      ...data,
    } as Newsletter,
    overrideAccess: true,
  })
}

/** The page's hidden inputs (the action's reference, bound arguments, the token). */
function hiddenInputs(html: string): [string, string][] {
  return [...html.matchAll(/<input type="hidden" name="([^"]+)"(?: value="([^"]*)")?/g)].map(
    (m) => [m[1]!, (m[2] ?? '').replaceAll('&quot;', '"').replaceAll('&amp;', '&')],
  )
}

/**
 * The page's form that contains `marker` — the token pages also carry the
 * footer's newsletter form, and mixing the two forms' hidden inputs posts
 * neither.
 */
function formWith(html: string, marker: string): string {
  const form = [...html.matchAll(/<form[^>]*>[\s\S]*?<\/form>/g)].find((m) => m[0].includes(marker))
  assert.ok(form, `no form with ${marker}`)
  return form[0]
}

async function post(
  path: string,
  page: string,
  fields: Record<string, string>,
  marker = 'name="token"',
) {
  const form = new FormData()
  for (const [name, value] of hiddenInputs(formWith(page, marker))) form.append(name, value)
  for (const [name, value] of Object.entries(fields)) form.set(name, value)
  return http(path, { method: 'POST', body: form })
}

test('newsletter: the footer form signs up — pending, its clause stored, nothing confirmed yet', async () => {
  const address = email('nl-footer')
  const page = await (await http('/faq')).text()
  assert.match(page, /id="newsletter-email"/, 'no newsletter form in the footer')

  // Without the box: refused, with the message rendered.
  const refused = await (await post('/faq', page, { email: address }, 'newsletter-email')).text()
  assert.match(refused, /<p id="newsletter-error" role="alert"[^>]*>Zaznacz zgodę/)
  assert.equal(await find(address), undefined)

  const answer = await (
    await post('/faq', page, { email: address, consent: 'on' }, 'newsletter-email')
  ).text()
  assert.match(answer, /<p role="status"[^>]*>Sprawdź skrzynkę/)
  const saved = await find(address)
  assert.equal(saved?.status, 'pending')
  assert.equal(saved?.locale, 'pl')
  assert.ok(saved?.consentText.startsWith(`[${NEWSLETTER_CONSENT_VERSION} pl] Chcę dostawać`))
  assert.ok(saved?.confirmationSentAt, 'the confirmation was not marked as sent')

  // The honeypot: the same thank-you, nothing saved.
  const bot = email('nl-bot')
  const trapped = await (
    await post(
      '/faq',
      page,
      { email: bot, consent: 'on', website: 'https://spam.example' },
      'newsletter-email',
    )
  ).text()
  assert.match(trapped, /<p role="status"/)
  assert.equal(await find(bot), undefined)
})

test('newsletter: the sign-up confirmation comes from newsletter@ too — and a reply reaches the owner', async () => {
  const before = { from: process.env.EMAIL_FROM, owner: process.env.ADMIN_NOTIFY_EMAIL }
  process.env.EMAIL_FROM = 'rezerwacje@enjoy-the-ride.test'
  process.env.ADMIN_NOTIFY_EMAIL = 'wlascicielka@enjoy-the-ride.test'
  try {
    const address = email('nl-sender')
    const sent = outbox.length
    await subscribe(payload, address, 'pl', null)
    const [confirmation] = outbox.slice(sent)
    assert.ok(confirmation, 'no confirmation email')
    assert.equal(
      confirmation.from,
      'newsletter@enjoy-the-ride.test',
      'the confirmation left from the bookings address',
    )
    // Rule: every email to a person sets replyTo (the sender has no mailbox).
    assert.equal(confirmation.replyTo, 'wlascicielka@enjoy-the-ride.test', 'a reply goes nowhere')
  } finally {
    // `delete`, not `= undefined`: process.env would keep the string "undefined".
    for (const [key, value] of [
      ['EMAIL_FROM', before.from],
      ['ADMIN_NOTIFY_EMAIL', before.owner],
    ] as const) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  }
})

test('newsletter: the email links to a BUTTON — opening the link confirms nothing', async () => {
  const address = email('nl-confirm')
  const sent = outbox.length
  await subscribe(payload, address, 'en', null)
  const [confirmation, ...more] = outbox.slice(sent)
  assert.ok(confirmation, 'no confirmation email')
  assert.equal(more.length, 0)
  assert.equal(confirmation.to, address)
  assert.match(confirmation.subject, /^Confirm your Enjoy the Ride newsletter sign-up/)
  const link = confirmation.text.match(
    /https?:\/\/\S+\/en\/newsletter\/confirm\?token=([0-9a-f]{64})/,
  )
  assert.ok(link, confirmation.text)
  const token = link[1]!

  // Asked again within ten minutes: one email is enough.
  await subscribe(payload, address, 'en', null)
  assert.equal(outbox.length, sent + 1, 'a second confirmation within 10 minutes')

  // A scanner opens the link: the page shows a button, the row stays pending.
  const page = await (await http(`/en/newsletter/confirm?token=${token}`)).text()
  assert.match(page, /I confirm/)
  assert.equal((await find(address))?.status, 'pending')
  // The Polish address of the English page does not exist, and the other way round.
  assert.equal((await http(`/newsletter/confirm?token=${token}`)).status, 404)
  assert.equal((await http(`/en/newsletter/potwierdz?token=${token}`)).status, 404)

  // The person presses it.
  const pressed = await post('/en/newsletter/confirm', page, {})
  assert.equal(pressed.status, 303)
  assert.match(
    pressed.headers.get('location') ?? '',
    /\/en\/newsletter\/confirm\?result=confirmed$/,
  )
  const confirmed = await find(address)
  assert.equal(confirmed?.status, 'subscribed')
  assert.ok(confirmed?.confirmedAt)

  // Signed up again once subscribed: nothing sent.
  await subscribe(payload, address, 'en', null)
  assert.equal(outbox.length, sent + 1)

  // A token nobody has.
  const invalid = await (await http(`/newsletter/potwierdz?token=${'0'.repeat(64)}`)).text()
  assert.match(invalid, /Link nie działa/)
})

test('newsletter: unsubscribing — the page’s button and the inbox’s one click; the row stays', async () => {
  const viaPage = await row(email('nl-out-page'), { token: 'a'.repeat(63) + '1' })
  const page = await (await http(`/newsletter/wypisz?token=${viaPage.token}`)).text()
  assert.match(page, /Wypisz mnie/)
  assert.equal((await find(viaPage.email))?.status, 'subscribed', 'opening the link unsubscribed')
  const pressed = await post('/newsletter/wypisz', page, {})
  assert.match(pressed.headers.get('location') ?? '', /\/newsletter\/wypisz\?result=done$/)
  const out = await find(viaPage.email)
  assert.equal(out?.status, 'unsubscribed')
  assert.ok(out?.unsubscribedAt, 'no date of withdrawal')

  const viaInbox = await row(email('nl-out-inbox'), { token: 'b'.repeat(63) + '2' })
  const click = await http(`/api/newsletter/unsubscribe?token=${viaInbox.token}`, {
    method: 'POST',
  })
  assert.equal(click.status, 200)
  assert.equal((await find(viaInbox.email))?.status, 'unsubscribed')
  // Any token gets the same answer: it tells nobody which exist.
  const unknown = await http('/api/newsletter/unsubscribe?token=nope', { method: 'POST' })
  assert.equal(unknown.status, 200)

  // Coming back needs a new consent and a new click.
  const sent = outbox.length
  await subscribe(payload, viaInbox.email, 'pl', null)
  const back = await find(viaInbox.email)
  assert.equal(back?.status, 'pending')
  assert.notEqual(back?.token, viaInbox.token, 'the old token must not confirm the new sign-up')
  assert.equal(outbox.length, sent + 1)
})

test('newsletter: nobody outside the panel reads the list or writes to it', async () => {
  assert.equal((await http('/api/newsletter')).status, 403)
  const forged = await http('/api/newsletter', {
    method: 'POST',
    body: JSON.stringify({
      email: email('nl-forged'),
      status: 'subscribed',
      consentText: 'x',
      consentDate: new Date().toISOString(),
    }),
  })
  assert.equal(forged.status, 403)
  assert.equal(await find(email('nl-forged')), undefined)
})

async function holdQueue(): Promise<() => Promise<void>> {
  const req = await createLocalReq({}, payload)
  await initTransaction(req)
  const tx = await txOf(payload, req)
  await tx.execute(sql`SELECT pg_advisory_xact_lock(${LOCK_QUEUE})`)
  return () => commitTransaction(req)
}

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

test('newsletter: a broadcast goes to confirmed addresses only, from newsletter@, with a way out', async () => {
  const release = await holdQueue()
  const before = process.env.EMAIL_FROM
  process.env.EMAIL_FROM = 'rezerwacje@enjoy-the-ride.test'
  try {
    const english = await row(email('nl-en'), { locale: 'en', token: 'c'.repeat(63) + '3' })
    const leaving = await row(email('nl-leaving'), { token: 'd'.repeat(63) + '4' })
    const waiting = await row(email('nl-waiting'), { status: 'pending' })

    const broadcast = await payload.create({
      collection: 'broadcasts',
      data: {
        subject: `Nowe wyjazdy ${tag}`,
        content: doc('Ruszyły zapisy na Istrię.'),
        subjectEn: `New trips ${tag}`,
        contentEn: doc('Bookings for Istria are open.'),
        audience: 'newsletter',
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

    const queued = await queueBroadcast(payload, broadcast.id)
    assert.ok(queued.ok, JSON.stringify(queued))
    const { docs: rows } = await payload.find({
      collection: 'broadcast-deliveries',
      where: { broadcast: { equals: broadcast.id } },
      limit: 1000,
      depth: 0,
      overrideAccess: true,
    })
    const addresses = rows.map((r) => r.email)
    assert.ok(addresses.includes(english.email))
    assert.ok(addresses.includes(leaving.email))
    assert.ok(!addresses.includes(waiting.email), 'an unconfirmed address was queued')

    // Unsubscribes between "Wyślij" and its turn: skipped, not sent.
    await unsubscribeByToken(payload, leaving.token!)

    const sent = outbox.length
    let current = await payload.findByID({
      collection: 'broadcasts',
      id: broadcast.id,
      depth: 0,
      joins: false,
      overrideAccess: true,
    })
    for (let i = 0; i < 100 && current.status !== 'sent'; i++) {
      await processBroadcast(payload, current)
      current = await payload.findByID({
        collection: 'broadcasts',
        id: broadcast.id,
        depth: 0,
        joins: false,
        overrideAccess: true,
      })
    }
    assert.equal(current.status, 'sent')

    const mine = outbox.slice(sent)
    assert.ok(!mine.some((m) => m.to === leaving.email), 'sent to an unsubscribed address')
    const toEnglish = mine.find((m) => m.to === english.email)
    assert.ok(toEnglish, 'nothing to the confirmed address')
    assert.equal(toEnglish.subject, `New trips ${tag}`)
    assert.equal(toEnglish.from, 'newsletter@enjoy-the-ride.test')
    assert.match(
      toEnglish.headers['List-Unsubscribe'] ?? '',
      new RegExp(`^<\\S+/api/newsletter/unsubscribe\\?token=${english.token}>$`),
    )
    assert.equal(toEnglish.headers['List-Unsubscribe-Post'], 'List-Unsubscribe=One-Click')
    assert.match(
      toEnglish.text,
      new RegExp(
        `Unsubscribe from the newsletter: \\S+/en/newsletter/unsubscribe\\?token=${english.token}`,
      ),
    )

    const skipped = (
      await payload.find({
        collection: 'broadcast-deliveries',
        where: {
          and: [{ broadcast: { equals: broadcast.id } }, { email: { equals: leaving.email } }],
        },
        limit: 1,
        depth: 0,
        overrideAccess: true,
      })
    ).docs[0]
    assert.equal(skipped?.status, 'skipped')
  } finally {
    process.env.EMAIL_FROM = before
    await release()
  }
})

test('newsletter: the nightly sweep — unconfirmed go, a returning one keeps its proof, old proof goes', async () => {
  const days = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString()
  const stale = await row(email('nl-stale'), { status: 'pending', consentDate: days(8) })
  const fresh = await row(email('nl-fresh'), { status: 'pending', consentDate: days(2) })
  const returning = await row(email('nl-returning'), {
    status: 'pending',
    consentDate: days(8),
    confirmedAt: days(400),
    unsubscribedAt: days(100),
  })
  const oldProof = await row(email('nl-old-proof'), {
    status: 'unsubscribed',
    unsubscribedAt: days(4 * 365),
  })
  const recentProof = await row(email('nl-recent-proof'), {
    status: 'unsubscribed',
    unsubscribedAt: days(2 * 365),
  })

  await sweepPendingNewsletter(payload)

  assert.equal(await find(stale.email), undefined, 'an unconfirmed sign-up stayed')
  assert.equal((await find(fresh.email))?.status, 'pending')
  assert.equal((await find(returning.email))?.status, 'unsubscribed', 'the proof was lost')
  assert.equal(await find(oldProof.email), undefined, 'proof kept past its years')
  assert.equal((await find(recentProof.email))?.status, 'unsubscribed')
})
