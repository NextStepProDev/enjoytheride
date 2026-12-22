/**
 * How long the site keeps personal data — the periods the nightly sweep
 * enforces (`lib/retention.ts`, `lib/dailySweep.ts`). Pure — tested under
 * `node --test`.
 *
 * The privacy policy is Agata's, in the panel; these numbers are described
 * for her in the technical note (CLAUDE.md, "Privacy policy"). ⚠️ Change a
 * period here or in `deploy/` (backups: `RESTORE.md`, logs: `x-logging` in the
 * compose file), add a service that sees personal data or collect a new
 * field — and TELL HER before the deploy. Tests cannot see a mismatch.
 */

/**
 * A booking with a payment (deposit, paid) or ended by cancellation: kept
 * until the claims under the package travel contract expire — three years
 * (the Polish package travel act) from the end of the trip, to 31 December
 * of the year they run out (art. 118 KC).
 * Enforced by `lib/retention.ts`.
 */
export const CONTRACT_RETENTION_YEARS = 3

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

/**
 * One row per address a broadcast went to ("Wysyłki", `broadcast-deliveries`):
 * the address stays this many months after the row was made, then the nightly
 * sweep deletes it. Until now those addresses were kept without an end
 * (audit, 22.12.2026). A row still waiting in the queue is never deleted,
 * however old. Enforced by `lib/retention.ts`.
 */
export const DELIVERY_RECORD_MONTHS = 12
