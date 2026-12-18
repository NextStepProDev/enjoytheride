import {
  APIError,
  commitTransaction,
  createLocalReq,
  initTransaction,
  killTransaction,
  type Payload,
  type PayloadHandler,
  type PayloadRequest,
  type Where,
} from 'payload'
import { sql } from '@payloadcms/db-postgres'

import { localePath, type Locale } from '@/i18n/config'
import { isAdmin } from '@/lib/access'
import { ACTIVE_STATUSES } from '@/lib/bookings'
import { txOf } from '@/lib/bookingService'
import {
  dedupeRecipients,
  hasEnglishVersion,
  MAX_ATTEMPTS,
  PAUSE_MINUTES,
  queueFailure,
  RETRY_MINUTES,
  versionFor,
  type Recipient,
} from '@/lib/broadcasts'
import { publicUrl, SERVICE_EMAILS_UNSUBSCRIBE_PATH } from '@/lib/email/links'
import { renderRichText } from '@/lib/email/richText'
import { newToken, oneClickUnsubscribeUrl, unsubscribeUrl } from '@/lib/newsletter'
import { broadcastEmail, type BroadcastReason } from '@/lib/email/templates'
import { startOfPolishDay } from '@/lib/polishDay'
import { formatDateRange } from '@/lib/tripFormat'
import type { Broadcast, BroadcastDelivery, Newsletter } from '@/payload-types'

/**
 * Broadcasts ("Wysyłki", stage 6) — who gets one, putting it in the queue,
 * and the queue itself. From abcwspinania (`lib/broadcastSender.ts`; its
 * reasons in `.claude/rules/broadcasts-and-emails.md`).
 *
 * HOW A BROADCAST GOES OUT
 *  1. "Wyślij" (`queueBroadcast`) takes the recipient list ONCE, in a locked
 *     transaction, and stores one `broadcast-deliveries` row per address.
 *     From then on the list is fixed: someone booking a minute later does not
 *     get a message written before they booked, and a double click cannot
 *     queue it twice (the lock, then the status check under it).
 *  2. A timer in the server process (`scheduleBroadcastWorker`, from
 *     `instrumentation.ts`) sends the queued rows in small batches. Each row
 *     is marked sent the moment Brevo accepts it.
 *  3. Failures (`queueFailure`, `broadcasts.ts`): Brevo's daily limit PAUSES
 *     the whole broadcast for an hour, then it tries again — every hour until
 *     the limit resets and the rest goes out, with nobody clicking anything;
 *     a refused address fails alone; a network error is retried later.
 *
 * Accepted risk: a crash between Brevo accepting an email and the row being
 * marked sent sends that ONE email again after the restart. Never the other
 * way round — nothing is marked sent before it was.
 */

/** `pg_advisory_xact_lock(int, int)` namespaces — any fixed numbers (bookings use 7401). */
const LOCK_BROADCAST = 7402
/** One queue tick at a time, across processes (`processBroadcasts`). */
export const LOCK_QUEUE = 7403
/** Emails per broadcast per tick — with the tick below, about 60 a minute. */
const BATCH = 20
const TICK_MS = 20_000

type Req = Partial<PayloadRequest>

function idOf(value: unknown): number | null {
  if (typeof value === 'number') return value
  if (value && typeof value === 'object' && 'id' in value) return (value as { id: number }).id
  return null
}

function owner(): string | undefined {
  return process.env.ADMIN_NOTIFY_EMAIL?.trim() || undefined
}

// --- who gets it -------------------------------------------------------------

/**
 * The recipients of a broadcast as it is saved now, in the language of
 * their booking. By default people with a place; the waiting list when
 * ticked. An anonymised booking has no address and drops out by itself.
 */
export async function recipientsOf(
  payload: Payload,
  broadcast: Pick<Broadcast, 'audience' | 'trip' | 'includeWaitlist'>,
  req?: Req,
): Promise<Recipient[]> {
  if (broadcast.audience === 'newsletter') {
    // Confirmed sign-ups only: `pending` never clicked, `unsubscribed` left.
    const { docs } = await payload.find({
      collection: 'newsletter',
      where: { status: { equals: 'subscribed' } },
      sort: 'createdAt',
      pagination: false,
      depth: 0,
      select: { email: true, locale: true },
      req,
      overrideAccess: true,
    })
    return dedupeRecipients(
      docs.map((d) => ({ email: d.email, language: d.locale ?? 'pl', newsletterId: d.id })),
    )
  }
  const statuses: string[] = [...ACTIVE_STATUSES]
  if (broadcast.includeWaitlist) statuses.push('waitlist')
  const where: Where =
    broadcast.audience === 'trip'
      ? {
          and: [{ trip: { equals: idOf(broadcast.trip) ?? -1 } }, { status: { in: statuses } }],
        }
      : {
          and: [
            { status: { in: statuses } },
            // Upcoming = not over yet: a trip under way still counts (rule 25).
            { 'trip.endDate': { greater_than_equal: startOfPolishDay(new Date()).toISOString() } },
          ],
        }
  const { docs } = await payload.find({
    collection: 'bookings',
    where,
    sort: 'createdAt',
    pagination: false,
    depth: 0,
    select: { email: true, locale: true },
    req,
    overrideAccess: true,
  })
  return dedupeRecipients(docs.map((b) => ({ email: b.email ?? '', language: b.locale ?? 'pl' })))
}

/** "Istria, 3–10 maja 2027" for the note under a one-trip broadcast. */
async function tripLabel(payload: Payload, tripId: number | null, lang: Locale): Promise<string> {
  if (!tripId) return ''
  const read = (locale: Locale) =>
    payload
      .findByID({
        collection: 'trips',
        id: tripId,
        depth: 0,
        locale,
        fallbackLocale: false,
        joins: false,
        overrideAccess: true,
        disableErrors: true,
      })
      .catch(() => null)
  const trip = await read(lang)
  if (!trip) return ''
  // No English title: the Polish one, rather than an empty label.
  const title = trip.title || (lang === 'en' ? (await read('pl'))?.title : '') || ''
  return title ? `${title}, ${formatDateRange(lang, trip.startDate, trip.endDate)}` : ''
}

/**
 * The newsletter's sender: its own address on the domain (`NEWSLETTER_FROM`,
 * default `newsletter@` + the domain of `EMAIL_FROM`), so "spam" clicks on a
 * promotion do not weigh on the address booking emails come from. Brevo
 * accepts any address on the authenticated domain. Without `EMAIL_FROM`
 * (local, CI) the adapter's default.
 */
export function newsletterSender(): { address: string; name: string } | undefined {
  const explicit = process.env.NEWSLETTER_FROM?.trim()
  const domain = process.env.EMAIL_FROM?.split('@')[1]?.trim()
  const address = explicit || (domain ? `newsletter@${domain}` : '')
  if (!address) return undefined
  return { address, name: process.env.EMAIL_FROM_NAME?.trim() || 'Enjoy the Ride' }
}

/**
 * The token of a confirmed sign-up. Every one gets one at sign-up; a row
 * added by hand in the panel has none — the first newsletter draws it.
 */
async function tokenOf(payload: Payload, entry: Pick<Newsletter, 'id' | 'token'>) {
  if (entry.token) return entry.token
  const token = newToken()
  await payload.update({
    collection: 'newsletter',
    id: entry.id,
    data: { token },
    overrideAccess: true,
  })
  return token
}

async function reasonFor(
  payload: Payload,
  broadcast: Broadcast,
  lang: Locale,
  token?: string,
): Promise<BroadcastReason> {
  if (broadcast.audience === 'newsletter') {
    // A test send has no sign-up: the link opens the page's "link expired".
    return { kind: 'newsletter', unsubscribeUrl: unsubscribeUrl(lang, token ?? 'test') }
  }
  if (broadcast.audience === 'trip') {
    const label = await tripLabel(payload, idOf(broadcast.trip), lang)
    // The trip deleted after "Wyślij": the general note, not "booked on: ."
    if (label) return { kind: 'trip', label }
  }
  return { kind: 'upcoming' }
}

async function sendOne(
  payload: Payload,
  broadcast: Broadcast,
  to: { email: string; language: Locale; token?: string },
  subjectPrefix = '',
): Promise<void> {
  const version = versionFor(to.language, broadcast)
  const newsletter = broadcast.audience === 'newsletter'
  const email = broadcastEmail(version.lang, {
    subject: subjectPrefix + version.subject,
    body: renderRichText(version.content),
    reason: await reasonFor(payload, broadcast, version.lang, to.token),
  })
  const replyTo = owner()
  const sender = newsletter ? newsletterSender() : undefined
  await payload.sendEmail({
    to: to.email,
    ...(sender ? { from: { address: sender.address, name: sender.name } } : {}),
    // The note says replies come to us; the sender address has no mailbox.
    ...(replyTo ? { replyTo } : {}),
    subject: email.subject,
    html: email.html,
    text: email.text,
    ...(newsletter
      ? {
          // A real way out (RFC 8058): the inbox's own "Unsubscribe" button
          // POSTs to our endpoint, which unsubscribes at once.
          headers: {
            'List-Unsubscribe': `<${oneClickUnsubscribeUrl(to.token ?? 'test')}>`,
            'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
          },
        }
      : version.lang === 'en'
        ? {
            // Service mail, not marketing: the unsubscribe header leads to the
            // page explaining these emails (CLAUDE.md "Emails"), in English.
            headers: {
              'List-Unsubscribe': `<${publicUrl()}${localePath('en', SERVICE_EMAILS_UNSUBSCRIBE_PATH)}>`,
            },
          }
        : {}),
  })
}

// --- panel endpoints -----------------------------------------------------------

function forbidden(): Response {
  return Response.json({ error: 'Tylko dla konta w panelu.' }, { status: 403 })
}

/**
 * Without a Brevo key Payload "sends" by printing to the log — fine locally,
 * but on the server a broadcast would report every email as sent while
 * nobody got one. There the buttons refuse instead.
 */
function emailMissing(): Response | null {
  if (process.env.NODE_ENV !== 'production' || process.env.BREVO_API_KEY) return null
  return Response.json(
    { error: 'Maile nie są skonfigurowane na serwerze (brak klucza Brevo) — nic nie wysłano.' },
    { status: 503 },
  )
}

async function loadBroadcast(payload: Payload, id: unknown): Promise<Broadcast | null> {
  const n = Number(id)
  if (!Number.isInteger(n)) return null
  return payload
    .findByID({
      collection: 'broadcasts',
      id: n,
      depth: 0,
      joins: false,
      overrideAccess: true,
      disableErrors: true,
    })
    .catch(() => null)
}

async function countDeliveries(payload: Payload, broadcastId: number, status: string) {
  const where: Where = {
    and: [{ broadcast: { equals: broadcastId } }, { status: { equals: status } }],
  }
  return (await payload.count({ collection: 'broadcast-deliveries', where, overrideAccess: true }))
    .totalDocs
}

/**
 * GET /api/broadcasts/:id/summary — what the panel shows next to the
 * buttons. For a draft: who WOULD get it now; once sent: the queue's state.
 */
export const summaryHandler: PayloadHandler = async (req) => {
  if (!isAdmin({ req })) return forbidden()
  const broadcast = await loadBroadcast(req.payload, req.routeParams?.id)
  if (!broadcast) return Response.json({ error: 'Nie ma takiej wysyłki.' }, { status: 404 })

  if (broadcast.status === 'draft') {
    const recipients = await recipientsOf(req.payload, broadcast)
    return Response.json({
      status: broadcast.status,
      recipients: recipients.length,
      english: recipients.filter((r) => r.language === 'en').length,
      hasEnglish: hasEnglishVersion(broadcast),
      unreviewedCopy: Boolean(broadcast.copyUnreviewed),
    })
  }
  const [sent, failed, pending, skipped] = await Promise.all(
    ['sent', 'failed', 'pending', 'skipped'].map((s) =>
      countDeliveries(req.payload, broadcast.id, s),
    ),
  )
  return Response.json({
    status: broadcast.status,
    recipients: broadcast.recipientsCount ?? sent + failed + pending + skipped,
    sent,
    failed,
    pending,
    skipped,
    pausedUntil: broadcast.pausedUntil ?? null,
    paused: Boolean(broadcast.pausedUntil && Date.parse(broadcast.pausedUntil) > Date.now()),
  })
}

/**
 * POST /api/broadcasts/:id/test — the saved version to the logged-in panel
 * account's own address: Polish, plus English when written. "[PRÓBA]" in the
 * subject, so a test never passes for the real thing.
 */
export const testHandler: PayloadHandler = async (req) => {
  if (!isAdmin({ req }) || !req.user) return forbidden()
  const missing = emailMissing()
  if (missing) return missing
  const broadcast = await loadBroadcast(req.payload, req.routeParams?.id)
  if (!broadcast) return Response.json({ error: 'Nie ma takiej wysyłki.' }, { status: 404 })
  const languages: Locale[] = hasEnglishVersion(broadcast) ? ['pl', 'en'] : ['pl']
  try {
    for (const language of languages) {
      await sendOne(req.payload, broadcast, { email: req.user.email, language }, '[PRÓBA] ')
    }
  } catch (error) {
    req.payload.logger.error({ err: error }, 'Broadcast test send failed')
    return Response.json(
      { error: 'Brevo nie przyjął maila próbnego — szczegóły w logu serwera.' },
      { status: 502 },
    )
  }
  return Response.json({ sentTo: req.user.email, languages })
}

export type QueueResult =
  { ok: true; queued: number } | { ok: false; status: number; error: string }

/**
 * Takes the recipient list and queues it. Only a draft can be sent; the
 * check runs under a lock on this broadcast, so two clicks (or two tabs)
 * queue it once. Kept apart from the endpoint so the tests can call it.
 */
export async function queueBroadcast(payload: Payload, id: number): Promise<QueueResult> {
  const txReq = await createLocalReq({}, payload)
  await initTransaction(txReq)
  const refuse = async (status: number, error: string): Promise<QueueResult> => {
    await commitTransaction(txReq)
    return { ok: false, status, error }
  }
  try {
    const tx = await txOf(payload, txReq)
    await tx.execute(sql`SELECT pg_advisory_xact_lock(${LOCK_BROADCAST}, ${id})`)
    const broadcast = await payload.findByID({
      collection: 'broadcasts',
      id,
      depth: 0,
      joins: false,
      req: txReq,
      overrideAccess: true,
      disableErrors: true,
    })
    if (!broadcast) return refuse(404, 'Nie ma takiej wysyłki.')
    if (broadcast.status !== 'draft') return refuse(409, 'Ta wiadomość jest już wysłana.')
    // A copy from "Zduplikuj" goes out only after a person saved it.
    if (broadcast.copyUnreviewed) {
      return refuse(409, 'To kopia — sprawdź treść i odbiorców, kliknij „Zapisz”, potem wyślij.')
    }
    const recipients = await recipientsOf(payload, broadcast, txReq)
    if (recipients.length === 0) {
      return refuse(400, 'Nie ma do kogo wysłać — lista odbiorców jest pusta.')
    }
    for (const r of recipients) {
      await payload.create({
        collection: 'broadcast-deliveries',
        data: {
          broadcast: id,
          email: r.email,
          language: r.language,
          status: 'pending',
          ...(r.newsletterId ? { newsletter: r.newsletterId } : {}),
        },
        req: txReq,
        overrideAccess: true,
      })
    }
    await payload.update({
      collection: 'broadcasts',
      id,
      data: {
        status: 'sending',
        recipientsCount: recipients.length,
        startedAt: new Date().toISOString(),
      },
      context: { broadcastQueue: true },
      req: txReq,
      overrideAccess: true,
    })
    await commitTransaction(txReq)
    return { ok: true, queued: recipients.length }
  } catch (error) {
    await killTransaction(txReq)
    payload.logger.error({ err: error }, 'Queueing a broadcast failed')
    return { ok: false, status: 500, error: 'Nie udało się zakolejkować wysyłki.' }
  }
}

/** POST /api/broadcasts/:id/send — queue it, then start at once rather than at the next tick. */
export const sendHandler: PayloadHandler = async (req) => {
  if (!isAdmin({ req })) return forbidden()
  const missing = emailMissing()
  if (missing) return missing
  const id = Number(req.routeParams?.id)
  if (!Number.isInteger(id)) {
    return Response.json({ error: 'Nie ma takiej wysyłki.' }, { status: 404 })
  }
  const result = await queueBroadcast(req.payload, id)
  if (!result.ok) return Response.json({ error: result.error }, { status: result.status })
  void processBroadcasts(req.payload)
  return Response.json({ queued: result.queued })
}

// --- the queue ----------------------------------------------------------------

/**
 * "A tick is running" — on `globalThis`, not in a module variable: the timer
 * (from `instrumentation.ts`) and the kick after "Wyślij" (an API route) are
 * bundled separately by Next, each with its own copy of this module. Two
 * copies of a plain flag let a tick and a kick take the same rows at once and
 * send them twice (measured in abcwspinania: 20 emails to 10 addresses).
 */
const queue = globalThis as typeof globalThis & { __broadcastQueueRunning?: boolean }

async function sendDelivery(
  payload: Payload,
  broadcast: Broadcast,
  delivery: BroadcastDelivery,
): Promise<'ok' | 'pause'> {
  const done = (data: Partial<BroadcastDelivery>) =>
    payload.update({
      collection: 'broadcast-deliveries',
      id: delivery.id,
      data,
      overrideAccess: true,
    })
  let token: string | undefined
  if (broadcast.audience === 'newsletter') {
    // Unsubscribed (or deleted) between "Wyślij" and this row's turn: skipped.
    const entryId = idOf(delivery.newsletter)
    const entry = entryId
      ? await payload
          .findByID({ collection: 'newsletter', id: entryId, depth: 0, overrideAccess: true })
          .catch(() => null)
      : null
    if (!entry || entry.status !== 'subscribed') {
      await done({ status: 'skipped' })
      return 'ok'
    }
    token = await tokenOf(payload, entry)
  }
  try {
    await sendOne(payload, broadcast, {
      email: delivery.email,
      language: delivery.language ?? 'pl',
      token,
    })
    await done({ status: 'sent', sentAt: new Date().toISOString(), error: null })
    return 'ok'
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    const kind = queueFailure(error)
    if (kind === 'pause') {
      await payload.update({
        collection: 'broadcasts',
        id: broadcast.id,
        data: {
          pausedUntil: new Date(Date.now() + PAUSE_MINUTES * 60_000).toISOString(),
          lastError: message.slice(0, 500),
        },
        context: { broadcastQueue: true },
        overrideAccess: true,
      })
      return 'pause'
    }
    const attempts = (delivery.attempts ?? 0) + 1
    if (kind === 'recipient' || attempts >= MAX_ATTEMPTS) {
      await done({ status: 'failed', attempts, error: message.slice(0, 500) })
    } else {
      await done({
        attempts,
        error: message.slice(0, 500),
        nextAttemptAt: new Date(Date.now() + RETRY_MINUTES * 60_000).toISOString(),
      })
    }
    return 'ok'
  }
}

/** One batch of one broadcast; exported for the tests (they hold `LOCK_QUEUE` themselves). */
export async function processBroadcast(payload: Payload, broadcast: Broadcast): Promise<void> {
  const now = new Date().toISOString()
  if (broadcast.pausedUntil && broadcast.pausedUntil > now) return

  const { docs } = await payload.find({
    collection: 'broadcast-deliveries',
    where: {
      and: [
        { broadcast: { equals: broadcast.id } },
        { status: { equals: 'pending' } },
        { or: [{ nextAttemptAt: { exists: false } }, { nextAttemptAt: { less_than_equal: now } }] },
      ],
    },
    sort: 'id',
    limit: BATCH,
    depth: 0,
    overrideAccess: true,
  })
  for (const delivery of docs) {
    if ((await sendDelivery(payload, broadcast, delivery)) === 'pause') return
  }

  const [sent, failed, pending] = await Promise.all([
    countDeliveries(payload, broadcast.id, 'sent'),
    countDeliveries(payload, broadcast.id, 'failed'),
    countDeliveries(payload, broadcast.id, 'pending'),
  ])
  await payload.update({
    collection: 'broadcasts',
    id: broadcast.id,
    data: {
      sentCount: sent,
      failedCount: failed,
      // A batch that went through clears the last pause's reason.
      ...(docs.length ? { pausedUntil: null, lastError: null } : {}),
      ...(pending === 0 ? { status: 'sent' as const, finishedAt: new Date().toISOString() } : {}),
    },
    context: { broadcastQueue: true },
    overrideAccess: true,
  })
}

/** One tick: every broadcast in progress, oldest first, one batch each. */
export async function processBroadcasts(payload: Payload): Promise<void> {
  if (queue.__broadcastQueueRunning) return
  queue.__broadcastQueueRunning = true
  // The flag covers this process; this lock covers ALL of them — a second
  // instance, or the integration tests working on the database a server is
  // ticking over. Held by an open transaction (its own pooled connection),
  // released by the commit in `finally`; the sending writes through other
  // connections. Not taken: someone else is ticking. Inside the `try`: a
  // database failing already here must still reach `finally`, or the flag
  // stays set and this process never ticks again (abcwspinania, 05.10.2026).
  let lockReq: Awaited<ReturnType<typeof createLocalReq>> | null = null
  try {
    lockReq = await createLocalReq({}, payload)
    await initTransaction(lockReq)
    const tx = await txOf(payload, lockReq)
    const result = (await tx.execute(
      sql`SELECT pg_try_advisory_xact_lock(${LOCK_QUEUE}) AS locked`,
    )) as { rows?: { locked: boolean }[] }
    if (!result.rows?.[0]?.locked) return
    const { docs } = await payload.find({
      collection: 'broadcasts',
      where: { status: { equals: 'sending' } },
      sort: 'startedAt',
      limit: 10,
      depth: 0,
      joins: false,
      overrideAccess: true,
    })
    // Each on its own: one broadcast that cannot be processed must not hold
    // up the ones behind it, tick after tick.
    for (const broadcast of docs) {
      await processBroadcast(payload, broadcast).catch((error: unknown) =>
        payload.logger.warn(
          { err: error },
          `Broadcast ${broadcast.id} failed this tick, will retry`,
        ),
      )
    }
  } catch (error) {
    payload.logger.warn({ err: error }, 'Broadcast queue tick failed, will retry')
  } finally {
    if (lockReq) {
      const req = lockReq
      await commitTransaction(req).catch(() => killTransaction(req).catch(() => undefined))
    }
    queue.__broadcastQueueRunning = false
  }
}

/** Every `TICK_MS` from the server process (`instrumentation.ts`); `unref`'d. */
export function scheduleBroadcastWorker(getPayload: () => Promise<Payload>): void {
  const tick = () =>
    getPayload()
      .then(processBroadcasts)
      .catch((error: unknown) => console.warn('Broadcast queue could not start a tick:', error))
  setInterval(tick, TICK_MS).unref()
}

/** Thrown by the collection hook when a sent broadcast is edited. */
export function lockedError(): APIError {
  return new APIError(
    'Ta wiadomość jest już wysłana albo w trakcie wysyłki — zmian nie da się zapisać. Żeby wysłać podobną, wybierz „Zduplikuj” z menu z trzema kropkami.',
    400,
    null,
    true,
  )
}
