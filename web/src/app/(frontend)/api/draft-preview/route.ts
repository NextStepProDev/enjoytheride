import { draftMode } from 'next/headers'

import { isPanelUser } from '@/lib/preview'
import { previewTarget } from '@/lib/previewPaths'

/**
 * The panel's "Podgląd" button on a trip (`admin.preview` in
 * `collections/Trips.ts`) or on a content page (`globals/`): turns on draft
 * mode and goes to the page, which then shows the latest draft — to a panel
 * account only (`lib/preview.ts` checks the session again on every page).
 *
 * The Location is a PATH, never built from `request.url`: behind nginx the
 * request's own address is the container's (`app:3000`).
 */
export async function GET(request: Request) {
  if (!(await isPanelUser(request.headers))) {
    return new Response('Podgląd tylko dla zalogowanych w panelu.', { status: 401 })
  }
  const target = previewTarget(new URL(request.url).searchParams)
  if (!target) return new Response('Nieprawidłowy adres podglądu.', { status: 400 })
  ;(await draftMode()).enable()
  return new Response(null, {
    status: 307,
    headers: { Location: target, 'Cache-Control': 'no-store' },
  })
}
