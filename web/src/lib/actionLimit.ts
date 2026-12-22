import { headers } from 'next/headers'

import { limitKey, takeToken, type Bucket } from '@/lib/rateLimit'

/**
 * A limit on the site's form actions that send email (the booking form from
 * stage 2), inside the application — behind the nginx limit, not instead of
 * it. From abcwspinania (`lib/actionLimit.ts`, audit 25.10.2026).
 *
 * ⚠️ Why nginx is not enough: Next runs a server action posted to ANY page,
 * not only the one whose form holds it. nginx tells actions apart by the
 * address, and `/admin` is exempt from `site_actions` (Payload's own actions
 * there would hit 10 a minute while Agata types). So the booking action,
 * posted to `/admin`, would go through with no limit at all — free email to
 * any address from our domain, and Brevo's daily 300 gone for the day.
 * Measured in abcwspinania on the standalone build.
 *
 * ⚠️ EVERY server action that sends email calls `actionAllowed()` first and,
 * on false, answers with the dictionary's `forms.tooManyAttempts`.
 *
 * One budget per address for all such actions together. Larger than the
 * nginx zone (11 at once — burst 10 plus one — then 10 a minute), so a
 * visitor using the form normally meets nginx first.
 *
 * The address is `X-Real-IP`, which nginx sets from the real visitor address
 * (Cloudflare's resolved by `set_real_ip_from`). The application port is not
 * published (deploy/docker-compose.prod.yml), so the header cannot come from
 * anyone else. Without it (`npm run dev`) or outside a request (the
 * integration tests) there is no nginx in front and no limit.
 *
 * In process memory, on `globalThis`: Next bundles each page's actions
 * separately, so a module variable would give every page a budget of its
 * own. One instance today — with several, each would count separately.
 */
const LIMIT = { capacity: 20, perMinute: 10 }

const store = globalThis as typeof globalThis & { __actionBuckets?: Map<string, Bucket> }

/** False when this visitor has used up the budget. */
export async function actionAllowed(): Promise<boolean> {
  // Outside a request `headers()` throws: no visitor, nothing to count.
  let ip: string | undefined
  try {
    ip = (await headers()).get('x-real-ip')?.trim()
  } catch {
    return true
  }
  if (!ip) return true
  store.__actionBuckets ??= new Map()
  return takeToken(store.__actionBuckets, limitKey(ip), LIMIT, Date.now())
}

/**
 * A second, stricter budget for BOOKINGS only: 6 per address, one back every
 * 10 minutes (6 an hour). A family books from one address — four is
 * normal, dozens is a bot that got past the traps (`lib/formGuard.ts`),
 * and every booking sends an email. Counted for a form that passed the
 * checks, i.e. for real attempts.
 */
const BOOKING_LIMIT = { capacity: 6, perMinute: 0.1 }

const bookingStore = globalThis as typeof globalThis & { __bookingBuckets?: Map<string, Bucket> }

export async function bookingAllowed(): Promise<boolean> {
  let ip: string | undefined
  try {
    ip = (await headers()).get('x-real-ip')?.trim()
  } catch {
    return true
  }
  if (!ip) return true
  bookingStore.__bookingBuckets ??= new Map()
  return takeToken(bookingStore.__bookingBuckets, limitKey(ip), BOOKING_LIMIT, Date.now())
}

/**
 * A budget for CONTACT MESSAGES only: 5 per address, one back every 10
 * minutes. Each sends Agata an email (Brevo's daily 300, shared) and fills
 * her panel; a person writes once or twice. Counted for a form that passed
 * the checks, i.e. for real attempts.
 */
const CONTACT_LIMIT = { capacity: 5, perMinute: 0.1 }

const contactStore = globalThis as typeof globalThis & { __contactBuckets?: Map<string, Bucket> }

export async function contactAllowed(): Promise<boolean> {
  let ip: string | undefined
  try {
    ip = (await headers()).get('x-real-ip')?.trim()
  } catch {
    return true
  }
  if (!ip) return true
  contactStore.__contactBuckets ??= new Map()
  return takeToken(contactStore.__contactBuckets, limitKey(ip), CONTACT_LIMIT, Date.now())
}

/**
 * The newsletter's own sign-up budget: 3 per address, one back every 10
 * minutes. Each sign-up sends an email, so the shared action budget (20 at
 * once) is too generous for it (audit, 22.12.2026).
 */
const SUBSCRIBE_LIMIT = { capacity: 3, perMinute: 0.1 }

const subscribeStore = globalThis as typeof globalThis & {
  __subscribeBuckets?: Map<string, Bucket>
}

export async function subscribeAllowed(): Promise<boolean> {
  let ip: string | undefined
  try {
    ip = (await headers()).get('x-real-ip')?.trim()
  } catch {
    return true
  }
  if (!ip) return true
  subscribeStore.__subscribeBuckets ??= new Map()
  return takeToken(subscribeStore.__subscribeBuckets, limitKey(ip), SUBSCRIBE_LIMIT, Date.now())
}

/**
 * ONE daily budget for every email the site sends to a visitor's address
 * — newsletter confirmations and contact messages. Brevo's free plan gives
 * 300 a day to the whole site; without a shared cap a script rotating
 * addresses could spend all of it, and the booking confirmations (which
 * must go out) would wait for tomorrow. Bookings are NOT counted here: they
 * have their own budget and must not stop for a spammer.
 *
 * 80 a day, refilled slowly (one token every 18 minutes): far above what
 * real sign-ups and messages need, far below Brevo's 300. A refused form
 * says "too many attempts" — the trade-off is that a flood can delay a real
 * message until the budget refills, which is why the limit is per day, not
 * per hour.
 */
const MAIL_LIMIT = { capacity: 80, perMinute: 80 / 1440 }

const mailStore = globalThis as typeof globalThis & { __mailBuckets?: Map<string, Bucket> }

export function visitorMailAllowed(): boolean {
  mailStore.__mailBuckets ??= new Map()
  return takeToken(mailStore.__mailBuckets, 'all', MAIL_LIMIT, Date.now())
}
