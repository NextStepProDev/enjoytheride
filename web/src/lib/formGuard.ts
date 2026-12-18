import { createHmac, timingSafeEqual } from 'node:crypto'

/**
 * Bot traps for the booking form (18.12.2026) — invisible to people, no
 * third-party script and no cookie (so still no cookie banner):
 *
 * 1. A HONEYPOT field (`HONEYPOT_FIELD`), hidden from people and from screen
 *    readers; simple bots fill every field they find.
 * 2. A TIME TRAP: the page signs the moment it was rendered (`issueFormStamp`,
 *    HMAC with `PAYLOAD_SECRET`). A stamp that is missing or forged is a
 *    bot. A form sent back sooner than `MIN_FILL_MS` is SUSPECT only: typing
 *    takes longer, but the browser's autofill can be that quick.
 *
 * The honeypot or a bad stamp gets the SAME "thank you" as a person, and
 * nothing is saved or sent: an error would tell a bot what to change. "Too
 * fast" asks to check and send again, the form keeping what was typed — a
 * person is never dropped in silence (`lib/bookingAction.ts`).
 *
 * Why this matters here: a bot's booking takes a real place, and its
 * confirmation goes to whatever address it typed — mail to strangers from
 * our domain, and Brevo's daily 300 gone for real bookings. Cloudflare's
 * Turnstile stays in reserve if these two are not enough. Pure — tested
 * under `node --test`.
 */

/** Looks like a field a form might have; people never see it. */
export const HONEYPOT_FIELD = 'website'
export const STAMP_FIELD = 'formStamp'
export const MIN_FILL_MS = 3_000

function sign(secret: string, at: string): string {
  return createHmac('sha256', secret).update(`booking-form:${at}`).digest('base64url')
}

export function issueFormStamp(secret: string, now: number): string {
  const at = String(now)
  return `${at}.${sign(secret, at)}`
}

export type GuardVerdict = 'person' | 'honeypot' | 'tooFast' | 'badStamp'

export function judgeForm(
  read: (name: string) => unknown,
  secret: string,
  now: number,
): GuardVerdict {
  const trap = read(HONEYPOT_FIELD)
  if (typeof trap === 'string' && trap.trim() !== '') return 'honeypot'

  const stamp = read(STAMP_FIELD)
  if (typeof stamp !== 'string') return 'badStamp'
  const [at, signature] = stamp.split('.')
  if (!at || !signature || !/^\d+$/.test(at)) return 'badStamp'
  const expected = Buffer.from(sign(secret, at))
  const given = Buffer.from(signature)
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return 'badStamp'
  // The signature holds, so WE issued it: a time in the future means the
  // server's clock stepped back, not a forgery — "too fast" (send again),
  // never a silent drop.
  const age = now - Number(at)
  return age < MIN_FILL_MS ? 'tooFast' : 'person'
}
