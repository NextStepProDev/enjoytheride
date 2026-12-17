import { draftMode } from 'next/headers'

import { hasLocale } from '@/i18n/config'
import { isPanelUser } from '@/lib/preview'
import { isTripSlug, tripPreviewTarget } from '@/lib/previewPaths'

/**
 * The panel's "Podgląd" button on a trip (`admin.preview` in
 * `collections/Trips.ts`): turns on draft mode and goes to the trip's page,
 * which then shows the latest draft — to a panel account only
 * (`lib/preview.ts` checks the session again on every page).
 *
 * The Location is a PATH, never built from `request.url`: behind nginx the
 * request's own address is the container's (`app:3000`).
 */
export async function GET(request: Request) {
  if (!(await isPanelUser(request.headers))) {
    return new Response('Podgląd tylko dla zalogowanych w panelu.', { status: 401 })
  }
  const params = new URL(request.url).searchParams
  const slug = params.get('slug')
  const locale = params.get('locale') ?? 'pl'
  if (!isTripSlug(slug) || !hasLocale(locale)) {
    return new Response('Nieprawidłowy adres podglądu.', { status: 400 })
  }
  ;(await draftMode()).enable()
  return new Response(null, {
    status: 307,
    headers: { Location: tripPreviewTarget(slug, locale), 'Cache-Control': 'no-store' },
  })
}
