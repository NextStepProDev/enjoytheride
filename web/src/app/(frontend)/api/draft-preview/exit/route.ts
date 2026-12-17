import { draftMode } from 'next/headers'

import { safeReturnPath } from '@/lib/previewPaths'

/**
 * "Zakończ podgląd" on a previewed page: turns draft mode off and goes back
 * to the same address — now the published version (or the 404 a draft-only
 * trip has). Only paths on this site (`safeReturnPath`). Reached through a
 * plain `<a>`, never `<Link>`: a prefetch would end the preview on its own.
 */
export async function GET(request: Request) {
  ;(await draftMode()).disable()
  const to = safeReturnPath(new URL(request.url).searchParams.get('to'))
  return new Response(null, {
    status: 307,
    headers: { Location: to, 'Cache-Control': 'no-store' },
  })
}
