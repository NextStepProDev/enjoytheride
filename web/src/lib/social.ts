/**
 * The profile name shown beside a social link (`components/SocialLinks.tsx`):
 * read from the address Agata pasted in "Ustawienia serwisu", so she types
 * nothing twice. Pure — tested under `node --test`.
 */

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
