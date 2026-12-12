import { notFound } from 'next/navigation'

/**
 * Catches every address no page matches, so it gets the site's 404 (inside
 * the [lang] layout) instead of Next's bare English one. With no `app/layout`
 * (the panel has its own root layout) a nested `not-found.tsx` only renders
 * for `notFound()` calls — never for unmatched URLs — hence this route.
 */
export default function UnknownPage() {
  notFound()
}
