import assert from 'node:assert/strict'

import { http, makeAdmin, makeTrip, payload, tag, test } from './harness'

/**
 * The panel's draft preview of a trip (`admin.preview` in Trips.ts →
 * `/api/draft-preview` → the trip page with `isPreviewRequest()`).
 * The point of every test here: a draft reaches a panel account and NOBODY else.
 */

const BYPASS = '__prerender_bypass'

/** The draft-mode cookie from a response, as `name=value` for the next request. */
function bypassCookie(response: Response): string | null {
  for (const line of response.headers.getSetCookie()) {
    const pair = line.split(';')[0]!
    if (pair.startsWith(`${BYPASS}=`) && pair.length > BYPASS.length + 1) return pair
  }
  return null
}

async function startPreview(token: string, slug: string, locale = 'pl') {
  const response = await http(`/api/draft-preview?slug=${slug}&locale=${locale}`, {
    headers: { cookie: `payload-token=${token}` },
  })
  return { response, bypass: bypassCookie(response) }
}

test('preview: refused without a panel session, and no draft-mode cookie is set', async () => {
  const trip = await makeTrip(false)
  const response = await http(`/api/draft-preview?slug=${trip.slug}&locale=pl`)
  assert.equal(response.status, 401)
  assert.equal(bypassCookie(response), null, 'draft mode turned on for a stranger')
})

test('preview: a bad slug or language is refused', async () => {
  const admin = await makeAdmin()
  for (const query of ['slug=..%2Fadmin&locale=pl', `slug=${tag}-x&locale=de`, 'locale=pl']) {
    const response = await http(`/api/draft-preview?${query}`, {
      headers: { cookie: `payload-token=${admin.token}` },
    })
    assert.equal(response.status, 400, query)
  }
})

test('preview: a panel account sees a draft trip, marked and not indexed', async () => {
  const admin = await makeAdmin()
  const trip = await makeTrip(false)
  const { response, bypass } = await startPreview(admin.token, trip.slug)
  assert.equal(response.status, 307)
  assert.equal(response.headers.get('location'), `/wyjazdy/${trip.slug}`)
  assert.ok(bypass, 'no draft-mode cookie')

  const page = await http(`/wyjazdy/${trip.slug}`, {
    headers: { cookie: `${bypass}; payload-token=${admin.token}` },
  })
  assert.equal(page.status, 200)
  const html = await page.text()
  assert.ok(html.includes(trip.title), 'draft title missing')
  assert.ok(html.includes('Podgląd wersji roboczej'), 'preview banner missing')
  assert.match(html, /<meta name="robots" content="noindex, nofollow"/)
  // A draft has no booking form: the header's "Zapisz się" must not lead to a 404.
  assert.doesNotMatch(html, /<main[^>]*data-bookable/)
})

test('preview: the draft-mode cookie alone (no panel session) shows nothing', async () => {
  const admin = await makeAdmin()
  const trip = await makeTrip(false)
  const { bypass } = await startPreview(admin.token, trip.slug)
  assert.ok(bypass)
  const page = await http(`/wyjazdy/${trip.slug}`, { headers: { cookie: bypass } })
  assert.equal(page.status, 404)
  assert.ok(!(await page.text()).includes(trip.title), 'draft leaked without a session')
})

test('preview: a published trip with a newer draft — visitors keep the published text', async () => {
  const admin = await makeAdmin()
  const trip = await makeTrip(true)
  const draftTitle = `${trip.title} — szkic`
  await payload.update({
    collection: 'trips',
    id: trip.id,
    data: { title: draftTitle },
    draft: true,
    overrideAccess: true,
  })

  const visitor = await (await http(`/wyjazdy/${trip.slug}`)).text()
  assert.ok(!visitor.includes(draftTitle), 'draft shown to a visitor')
  assert.ok(visitor.includes(trip.title), 'published title missing')

  const { bypass } = await startPreview(admin.token, trip.slug, 'en')
  // English has no title yet: the trip has no English page, even in preview.
  const english = await http(`/en/trips/${trip.slug}`, {
    headers: { cookie: `${bypass}; payload-token=${admin.token}` },
  })
  assert.equal(english.status, 404)
  const polish = await http(`/wyjazdy/${trip.slug}`, {
    headers: { cookie: `${bypass}; payload-token=${admin.token}` },
  })
  assert.ok((await polish.text()).includes(draftTitle), 'preview shows the old version')
})

test('preview: the exit ends draft mode and returns only to a path on this site', async () => {
  const exit = await http('/api/draft-preview/exit?to=%2Fwyjazdy')
  assert.equal(exit.status, 307)
  assert.equal(exit.headers.get('location'), '/wyjazdy')
  assert.ok(
    exit.headers.getSetCookie().some((line) => line.startsWith(`${BYPASS}=;`)),
    'draft-mode cookie not cleared',
  )
  for (const to of [
    '%2F%2Fevil.example',
    '%2F%09%2Fevil.example',
    '%2F%5Cevil.example',
    '%2Fa%00b',
    '%2F%C4%85',
  ]) {
    const away = await http(`/api/draft-preview/exit?to=${to}`)
    assert.equal(away.headers.get('location'), '/', to)
  }
})
