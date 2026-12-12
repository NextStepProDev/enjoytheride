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
