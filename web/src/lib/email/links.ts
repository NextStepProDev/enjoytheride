import { SITE_URL } from '@/lib/site'

/**
 * The address links in emails point at.
 *
 * NOT from the request's Host header: a forged Host on "forgot password" would
 * put the attacker's domain into the reset link (password-reset poisoning).
 * `PUBLIC_URL` is read at runtime from `deploy/.env`, so a temporary domain is
 * one variable, not a rebuild; empty = SITE_URL baked into the image.
 */
export function publicUrl(): string {
  return (process.env.PUBLIC_URL || SITE_URL).replace(/\/+$/, '')
}

/**
 * Where the unsubscribe header of every email leads — our route, not Brevo's
 * list (`withServiceUnsubscribe` in `email/brevo.ts`, CLAUDE.md "Emails").
 * GET redirects to the page in the request's language (`/en/o-mailach/wypisz`
 * → the English page), Gmail's one-click POST gets a 200 and changes nothing.
 * A participant's email in English should set its own `List-Unsubscribe`
 * with the `/en` form (stage 2); the adapter default is the Polish one.
 */
export const SERVICE_EMAILS_UNSUBSCRIBE_PATH = '/o-mailach/wypisz'
