import crypto from 'node:crypto'

import type { Payload, PayloadHandler } from 'payload'

import { localePath, type Locale } from '@/i18n/config'
import { newsletterConsentForStorage, type Controller } from '@/lib/consent'
import { publicUrl } from '@/lib/email/links'
import { newsletterSender } from '@/lib/email/senders'
import { newsletterConfirmEmail } from '@/lib/email/templates'
import { NEWSLETTER_CONFIRM, NEWSLETTER_UNSUBSCRIBE } from '@/lib/seo'
import type { Newsletter } from '@/payload-types'

/**
 * The newsletter: sign-up with double opt-in, confirmation, unsubscribing
 * (stage 6, 18.12.2026; from abcwspinania's `lib/newsletter.ts`).
 *
 * Every lookup reads with `overrideAccess: true` — the visitor is anonymous
 * and the collection is the panel's only. Each touches exactly the row of an
 * address the visitor just typed or a token they hold, and no answer differs
 * by what was found: nothing here tells anyone who is on the list.
 */

/** No second confirmation email to the same address within this time. */
export const CONFIRMATION_RESEND_MINUTES = 10

export function newToken(): string {
  return crypto.randomBytes(32).toString('hex')
}

const TOKEN = /^[0-9a-f]{64}$/

function pageUrl(path: string, lang: Locale, token: string): string {
  return `${publicUrl()}${localePath(lang, path)}?token=${encodeURIComponent(token)}`
}

export function confirmUrl(lang: Locale, token: string): string {
  return pageUrl(NEWSLETTER_CONFIRM[lang], lang, token)
}

export function unsubscribeUrl(lang: Locale, token: string): string {
  return pageUrl(NEWSLETTER_UNSUBSCRIBE[lang], lang, token)
}

/** Where the inbox's own "Unsubscribe" button POSTs (the collection's endpoint). */
export function oneClickUnsubscribeUrl(token: string): string {
  return `${publicUrl()}/api/newsletter/unsubscribe?token=${encodeURIComponent(token)}`
}

async function findByEmail(payload: Payload, email: string): Promise<Newsletter | null> {
  const { docs } = await payload.find({
    collection: 'newsletter',
    where: { email: { equals: email } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  return docs[0] ?? null
}

export async function findByToken(payload: Payload, token: string): Promise<Newsletter | null> {
  if (!TOKEN.test(token)) return null
  const { docs } = await payload.find({
    collection: 'newsletter',
    where: { token: { equals: token } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  return docs[0] ?? null
}

/**
 * The footer form. Every outcome looks the same to the visitor ("check your
 * inbox"); only whether an email goes out differs:
 *  - a new address, or one that unsubscribed → `pending`, a fresh token, a
 *    new consent, the confirmation email (coming back needs a new click);
 *  - already `pending` → the same token again, unless one went out within
 *    `CONFIRMATION_RESEND_MINUTES` (ten clicks are one email);
 *  - already `subscribed` → nothing.
 * `email` comes normalised (lower case, trimmed) from the action.
 */
export async function subscribe(
  payload: Payload,
  email: string,
  lang: Locale,
  company: Controller | null | undefined,
): Promise<void> {
  const existing = await findByEmail(payload, email)
  if (existing?.status === 'subscribed') return

  let id: number
  let token: string
  if (existing?.status === 'pending' && existing.token) {
    const sent = existing.confirmationSentAt ? Date.parse(existing.confirmationSentAt) : NaN
    if (Date.now() - sent < CONFIRMATION_RESEND_MINUTES * 60_000) return
    id = existing.id
    token = existing.token
    await payload.update({
      collection: 'newsletter',
      id,
      data: { locale: lang },
      overrideAccess: true,
    })
  } else {
    token = newToken()
    const data = {
      status: 'pending' as const,
      token,
      locale: lang,
      consentText: newsletterConsentForStorage(lang, company),
      consentDate: new Date().toISOString(),
      confirmationSentAt: null,
    }
    const saved = existing
      ? await payload.update({
          collection: 'newsletter',
          id: existing.id,
          data,
          overrideAccess: true,
        })
      : await payload.create({
          collection: 'newsletter',
          data: { email, ...data },
          overrideAccess: true,
        })
    id = saved.id
  }

  // Marked as sent only AFTER the email went out: a failed send shows the
  // visitor an error, and their retry must not be swallowed by the pause above.
  const message = newsletterConfirmEmail(lang, { url: confirmUrl(lang, token) })
  // From `newsletter@`, like the newsletter itself (`lib/email/senders.ts`):
  // the sign-up confirmation is the newsletter's first email, and it left
  // from the bookings address (seen 20.12.2026).
  const sender = newsletterSender()
  // The sender has no mailbox: a reply goes to the owner (CLAUDE.md, "Emails").
  const replyTo = process.env.ADMIN_NOTIFY_EMAIL?.trim()
  await payload.sendEmail({
    to: email,
    ...(sender ? { from: { address: sender.address, name: sender.name } } : {}),
    ...(replyTo ? { replyTo } : {}),
    subject: message.subject,
    html: message.html,
    text: message.text,
  })
  await payload.update({
    collection: 'newsletter',
    id,
    data: { confirmationSentAt: new Date().toISOString() },
    overrideAccess: true,
  })
}

export type ConfirmOutcome = 'confirmed' | 'invalid'

/** The button on the confirmation page. Confirming twice is still "confirmed". */
export async function confirmSubscription(
  payload: Payload,
  token: string,
): Promise<ConfirmOutcome> {
  const entry = await findByToken(payload, token)
  if (!entry || entry.status === 'unsubscribed') return 'invalid'
  if (entry.status === 'subscribed') return 'confirmed'
  await payload.update({
    collection: 'newsletter',
    id: entry.id,
    data: { status: 'subscribed', confirmedAt: new Date().toISOString() },
    overrideAccess: true,
  })
  return 'confirmed'
}

/**
 * The button on the unsubscribe page and the one-click endpoint. The row
 * stays, `unsubscribed` — proof of when the consent was withdrawn. Twice,
 * or from `pending`, is fine.
 */
export async function unsubscribeByToken(payload: Payload, token: string): Promise<boolean> {
  const entry = await findByToken(payload, token)
  if (!entry) return false
  if (entry.status !== 'unsubscribed') {
    await payload.update({
      collection: 'newsletter',
      id: entry.id,
      data: { status: 'unsubscribed', unsubscribedAt: new Date().toISOString() },
      overrideAccess: true,
    })
  }
  return true
}

/**
 * `POST /api/newsletter/unsubscribe?token=…` — the inbox's own button
 * (RFC 8058). 200 whatever the token: the client shows nothing anyway, and a
 * different answer would only tell which tokens exist.
 */
export const unsubscribeHandler: PayloadHandler = async (req) => {
  const token = req.searchParams.get('token') ?? ''
  try {
    await unsubscribeByToken(req.payload, token)
  } catch (error) {
    req.payload.logger.error({ err: error }, 'One-click newsletter unsubscribe failed')
  }
  return Response.json({ ok: true })
}
