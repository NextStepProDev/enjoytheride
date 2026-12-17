import { getPayload } from 'payload'
import config from '@payload-config'
import { draftMode, headers } from 'next/headers'
import { cache } from 'react'

import { isAdmin } from '@/lib/access'

/**
 * Is THIS request a draft preview? Both must hold:
 *  - Next's draft mode is on (the cookie set by `/api/draft-preview`), and
 *  - the request carries a live panel session (`payload-token`).
 *
 * The second check is deliberate: the draft-mode cookie outlives a logout and
 * is the same for every visitor of one build, so on its own it would be a key
 * to unpublished trips. `cache`: metadata and the page ask within one request.
 */
export const isPreviewRequest = cache(async (): Promise<boolean> => {
  if (!(await draftMode()).isEnabled) return false
  return isPanelUser(await headers())
})

/** A valid panel session in these headers — the route handler asks too. */
export async function isPanelUser(requestHeaders: Headers): Promise<boolean> {
  try {
    const payload = await getPayload({ config })
    const { user } = await payload.auth({ headers: requestHeaders })
    return isAdmin({ req: { user } })
  } catch {
    return false
  }
}
