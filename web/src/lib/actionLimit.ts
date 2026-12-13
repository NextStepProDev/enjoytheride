import { headers } from 'next/headers'

import { takeToken, type Bucket } from '@/lib/rateLimit'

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
  return takeToken(store.__actionBuckets, ip, LIMIT, Date.now())
}
