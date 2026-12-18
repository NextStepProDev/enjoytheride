import type { Locale } from '@/i18n/config'
import { classifySendError } from '@/lib/email/failure'
import { hasText, type RichTextValue } from '@/lib/email/richText'

/**
 * Broadcasts ("Wysyłki", stage 6) — the pure part: who counts as a
 * recipient, which language version they get, what a failed send means for
 * the queue. No Payload imports, tested under `node --test`; the queries and
 * the sending live in `broadcastSender.ts`. From abcwspinania
 * (`lib/broadcasts.ts`). The newsletter (18.12.2026) is one more audience:
 * only confirmed sign-ups, each with a way out in the email.
 */

export const BROADCAST_AUDIENCES = ['trip', 'upcoming', 'newsletter'] as const
export type BroadcastAudience = (typeof BROADCAST_AUDIENCES)[number]

export const BROADCAST_AUDIENCE_OPTIONS = [
  { label: 'zapisani na jeden wyjazd', value: 'trip' },
  { label: 'wszyscy z nadchodzącymi wyjazdami', value: 'upcoming' },
  { label: 'newsletter (potwierdzone adresy)', value: 'newsletter' },
] satisfies { label: string; value: BroadcastAudience }[]

export const BROADCAST_STATUSES = ['draft', 'sending', 'sent'] as const
export type BroadcastStatus = (typeof BROADCAST_STATUSES)[number]

export const BROADCAST_STATUS_OPTIONS = [
  { label: 'szkic', value: 'draft' },
  { label: 'w trakcie wysyłki', value: 'sending' },
  { label: 'wysłana', value: 'sent' },
] satisfies { label: string; value: BroadcastStatus }[]

export const DELIVERY_STATUSES = ['pending', 'sent', 'failed', 'skipped'] as const
export type DeliveryStatus = (typeof DELIVERY_STATUSES)[number]

export const DELIVERY_STATUS_OPTIONS = [
  { label: 'czeka', value: 'pending' },
  { label: 'wysłany', value: 'sent' },
  { label: 'nie doszedł', value: 'failed' },
  // A newsletter address unsubscribed between "Wyślij" and its turn.
  { label: 'pominięty (wypisał się)', value: 'skipped' },
] satisfies { label: string; value: DeliveryStatus }[]

export interface Recipient {
  email: string
  language: Locale
  /** The newsletter only: the sign-up, for its unsubscribe link and a last check. */
  newsletterId?: number
}

/**
 * One email per address. Someone booked on two upcoming trips gets the
 * message once. The FIRST entry wins — callers pass recipients in the order
 * whose language should be kept.
 */
export function dedupeRecipients(recipients: Recipient[]): Recipient[] {
  const seen = new Set<string>()
  const result: Recipient[] = []
  for (const recipient of recipients) {
    const email = recipient.email.trim().toLowerCase()
    if (!email || seen.has(email)) continue
    seen.add(email)
    result.push({ ...recipient, email })
  }
  return result
}

export interface BroadcastContent {
  subject?: string | null
  content?: RichTextValue | null
  subjectEn?: string | null
  contentEn?: RichTextValue | null
}

/** The English version is used only when BOTH its subject and its text are written. */
export function hasEnglishVersion(broadcast: BroadcastContent): boolean {
  return Boolean(broadcast.subjectEn?.trim()) && hasText(broadcast.contentEn)
}

/** What a person with this language receives: English if written, otherwise Polish. */
export function versionFor(
  lang: Locale,
  broadcast: BroadcastContent,
): { lang: Locale; subject: string; content: RichTextValue | null | undefined } {
  if (lang === 'en' && hasEnglishVersion(broadcast)) {
    return { lang: 'en', subject: broadcast.subjectEn!.trim(), content: broadcast.contentEn }
  }
  return { lang: 'pl', subject: (broadcast.subject ?? '').trim(), content: broadcast.content }
}

/**
 * What a failed send means for the queue (`email/failure.ts` reads the error):
 *  - `pause` — nothing goes out right now, for ANYONE: Brevo's daily limit
 *    (300 on the free plan, shared with every other email of the site) or a
 *    refused key. The whole broadcast waits `PAUSE_MINUTES` and tries again,
 *    hour after hour, until the limit resets — nobody has to click anything.
 *  - `recipient` — Brevo refused THIS address: failed for good, the rest goes on.
 *  - `retry` — the network or Brevo itself failed: this address again in
 *    `RETRY_MINUTES`, up to `MAX_ATTEMPTS`.
 */
export type QueueFailure = 'pause' | 'recipient' | 'retry'

export function queueFailure(error: unknown): QueueFailure {
  switch (classifySendError(error)) {
    case 'limit':
      return 'pause'
    case 'recipient':
      return 'recipient'
    default:
      return 'retry'
  }
}

/** Attempts per address before a transient failure counts as final. */
export const MAX_ATTEMPTS = 5
/** How long the whole broadcast waits after a `pause` failure. */
export const PAUSE_MINUTES = 60
/** How long one address waits after a `retry` failure. */
export const RETRY_MINUTES = 10
