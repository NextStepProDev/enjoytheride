import { hasText, webUrl } from '@/lib/pageContent'

/**
 * The profile name shown beside a social link (`components/SocialLinks.tsx`):
 * read from the address Agata pasted in "Ustawienia serwisu", so she types
 * nothing twice. Pure — tested under `node --test`.
 */

/**
 * A profile's address in the panel. The site shows a link only when it is a web
 * address (`webUrl`): "facebook.com/name" was saved without a word, and the icon
 * never came.
 */
export function validateProfileUrl(value: unknown): true | string {
  if (!hasText(value) || webUrl(value)) return true
  return 'Wklej pełny adres profilu, razem z „https://”, np. „https://www.facebook.com/nazwa”.'
}

/** First path segments that are a section of the site, never a profile. */
const NOT_A_PROFILE = new Set([
  'p',
  'reel',
  'reels',
  'stories',
  'explore',
  'profile.php',
  'people',
  'pages',
  'groups',
  'share',
  'events',
  'watch',
])

/**
 * Letters, digits, dots and underscores: Instagram's usernames (up to 30);
 * Facebook's are a subset (no underscore, up to 50) — one check covers both.
 */
const USERNAME = /^[A-Za-z0-9._]{1,50}$/

/**
 * `@name` from `https://www.instagram.com/name/?utm_source=…`, or null when
 * the link has no plain username (Facebook's `profile.php?id=`, a post) —
 * the link then shows the network's name alone.
 */
export function profileHandle(url: string): string | null {
  let segment: string | undefined
  try {
    segment = new URL(url).pathname.split('/').find(Boolean)
  } catch {
    return null
  }
  if (!segment || NOT_A_PROFILE.has(segment.toLowerCase()) || !USERNAME.test(segment)) return null
  return `@${segment}`
}
