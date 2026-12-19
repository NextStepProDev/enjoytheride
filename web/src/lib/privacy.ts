/**
 * The numbers the privacy policy promises (`components/pages/PrivacyPolicyPage.tsx`),
 * in one place so the page and the code that keeps them cannot drift apart.
 * Pure — tested under `node --test`.
 *
 * ⚠️ The policy describes what the SITE DOES (abcwspinania's rule): add a
 * service that sees personal data, collect a new field, change a period
 * here or in `deploy/` (backups: `RESTORE.md`, logs: `x-logging` in the
 * compose file) — change the page AND `PRIVACY_POLICY_VERSION`. Tests cannot
 * see a mismatch; the data protection authority reads what is written.
 */

/** The date of the text in force — shown on the page. */
export const PRIVACY_POLICY_VERSION = '2026-12-19'

/**
 * A booking with a payment (deposit, paid) or ended by cancellation: kept
 * until the claims under the package travel contract expire — three years
 * (the Polish package travel act) from the end of the trip, to 31 December
 * of the year they run out (art. 118 KC).
 * Enforced by `lib/retention.ts`.
 */
export const CONTRACT_RETENTION_YEARS = 3

/** Payment records: five years from the end of the year the tax was due (tax law). */
export const ACCOUNTING_RETENTION_YEARS = 5

/** A booking with no payment ("zgłoszony", the waiting list): months after the trip ends. */
export const UNREALISED_BOOKING_MONTHS = 12

/**
 * The newsletter: an unconfirmed sign-up is deleted after this many days
 * (`lib/retention.ts`, the nightly sweep).
 */
export const PENDING_NEWSLETTER_DAYS = 7

/**
 * After unsubscribing, the address with its consent and withdrawal dates
 * stays this many years — proof that we sent with consent and stopped when
 * asked — then the nightly sweep deletes it.
 */
export const NEWSLETTER_PROOF_YEARS = 3

/**
 * A message from the contact form: deleted this many months after it was
 * sent (`lib/retention.ts`, the nightly sweep) — enough to come back to a
 * conversation, as abcwspinania keeps them. A question that became a
 * booking lives on in the booking, under its own period.
 */
export const CONTACT_MESSAGE_MONTHS = 12

/** Encrypted database copies — `deploy/RESTORE.md` (40 days remote, 7 locally). */
export const BACKUP_RETENTION_DAYS = 40

/** "2026-12-18" → "18.12.2026". */
export function policyDate(version: string): string {
  return version.split('-').reverse().join('.')
}
