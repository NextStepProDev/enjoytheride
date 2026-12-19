/**
 * Access rules — one place, so every collection says the same thing the same way.
 *
 * ⚠️ Payload's DEFAULT for an operation a collection does not declare is
 * "anyone logged in" (`payload/dist/auth/defaultAccess.js`), and an undeclared
 * `readVersions` falls back to the same. Lesson from abcwspinania (01.10.2026):
 * the day a second `auth` collection appears, that default lets its members
 * edit content through the REST API. Hence two rules here from day one:
 *
 *   1. never `Boolean(req.user)` — "logged in" is not "the owner";
 *   2. every collection declares create / read / update / delete (and
 *      `readVersions` when it has versions), every global read / update.
 *      `src/lib/access.test.ts` fails the build when one is missing.
 *
 * Pure functions with no Payload import, so the test runs under `node --test`.
 */

/** The panel accounts collection — `admin.user` in `payload.config.ts`. */
export const ADMIN_COLLECTION = 'users'

interface AccessArgs {
  req: { user?: { collection?: string; id?: number | string } | null }
}

/** A panel account — not merely someone logged in. */
export function isAdmin({ req }: AccessArgs): boolean {
  return req.user?.collection === ADMIN_COLLECTION
}

/** Public content. */
export function anyone(): boolean {
  return true
}

/**
 * Collections with drafts: the panel sees everything, everyone else only the
 * published version. With a plain `read: () => true` the REST API hands any
 * draft to anyone who asks.
 *
 * This governs the REST API only. The site reads through the Local API, which
 * skips access rules — what the site shows is decided in `lib/content.ts`.
 */
export function publishedOrAdmin(args: AccessArgs) {
  return isAdmin(args) ? true : { _status: { equals: 'published' } }
}

/**
 * Nobody through the REST API or the panel — a collection written only by
 * the site's own server code (the contact form's messages), which passes
 * `overrideAccess: true` after doing its own checks.
 */
export function nobody(): boolean {
  return false
}
