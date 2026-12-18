import assert from 'node:assert/strict'

import { formatDateRangeShort } from '@/lib/tripFormat'

import { cleanup, http, makeAdmin, makeTrip, payload, tag, test } from './harness'

/**
 * The home page (`components/pages/HomePage.tsx`, the `home-page` global with
 * drafts). The public page is ISR, so its HTML is asserted through the panel's
 * preview, which renders fresh on every request — and must still list only
 * PUBLISHED trips: draft mode is for the page's own text, not the offer.
 */

const SLUG = 'home-page'
const BYPASS = '__prerender_bypass'
const DAY = 86_400_000

type HomeText = { heading?: string | null; headingAccent?: string | null; lead?: string | null }

/** Sets the global's text per language and restores it afterwards. */
async function withHome(texts: { pl?: HomeText; en?: HomeText }, draft = false) {
  const started = new Date().toISOString()
  for (const locale of ['pl', 'en'] as const) {
    const text = texts[locale]
    if (!text) continue
    const original = await payload.findGlobal({ slug: SLUG, locale, depth: 0 })
    cleanup(async () => {
      await payload.updateGlobal({
        slug: SLUG,
        locale,
        data: {
          heading: original.heading ?? null,
          headingAccent: original.headingAccent ?? null,
          lead: original.lead ?? null,
          _status: 'published',
        },
        overrideAccess: true,
      })
    })
    await payload.updateGlobal({
      slug: SLUG,
      locale,
      data: draft ? text : { ...text, _status: 'published' },
      draft,
      overrideAccess: true,
    })
  }
  cleanup(() =>
    payload.db.deleteVersions({
      globalSlug: SLUG,
      where: { createdAt: { greater_than_equal: started } },
    }),
  )
}

async function previewHtml(locale: 'pl' | 'en'): Promise<string> {
  const admin = await makeAdmin()
  const start = await http(`/api/draft-preview?page=${SLUG}&locale=${locale}`, {
    headers: { cookie: `payload-token=${admin.token}` },
  })
  assert.equal(start.status, 307)
  assert.equal(start.headers.get('location'), locale === 'pl' ? '/' : '/en')
  const bypass = start.headers
    .getSetCookie()
    .map((line) => line.split(';')[0]!)
    .find((pair) => pair.startsWith(`${BYPASS}=`) && pair.length > BYPASS.length + 1)
  assert.ok(bypass, 'no draft-mode cookie')
  const path = locale === 'pl' ? '/' : '/en'
  const response = await http(path, {
    headers: { cookie: `${bypass}; payload-token=${admin.token}` },
  })
  assert.equal(response.status, 200)
  return response.text()
}

test('home: the heading ends in the accent colour; one h1, preview noindex', async () => {
  await withHome({ pl: { heading: `Szkic ${tag}`, headingAccent: `koniec ${tag}` } }, true)
  // React separates adjacent text with `<!-- -->`; the visitor sees none of it.
  const html = (await previewHtml('pl')).replaceAll('<!-- -->', '')
  assert.match(
    html,
    new RegExp(`<h1[^>]*>Szkic ${tag} <span class="text-accent-light">koniec ${tag}</span></h1>`),
  )
  assert.equal(html.match(/<h1[\s>]/g)?.length, 1, 'exactly one h1')
  assert.match(html, /<meta name="robots" content="noindex, nofollow"/)
})

test('home: with nothing written in a language the site name stands in', async () => {
  await withHome({ en: { heading: null, headingAccent: null, lead: null } })
  const html = await previewHtml('en')
  assert.match(html, /<h1[^>]*>Enjoy the Ride<\/h1>/)
  assert.ok(html.includes('Cycling camps and trips across Europe.'), 'no fallback line')
})

test('home: the next dates list published trips only', async () => {
  const soon = await makeTrip(true, {
    startDate: new Date(Date.now() + 1 * DAY).toISOString(),
    endDate: new Date(Date.now() + 8 * DAY).toISOString(),
  })
  const hidden = await makeTrip(false, {
    startDate: new Date(Date.now() + 1 * DAY).toISOString(),
    endDate: new Date(Date.now() + 8 * DAY).toISOString(),
  })
  const html = await previewHtml('pl')
  const at = html.indexOf('aria-label="Najbliższe terminy"')
  assert.notEqual(at, -1, 'no strip of dates')
  const strip = html.slice(at)
  assert.ok(strip.includes(`href="/wyjazdy/${soon.slug}"`), 'the published trip is missing')
  assert.ok(
    strip.includes(formatDateRangeShort('pl', soon.startDate, soon.endDate)),
    'its dates are missing',
  )
  assert.ok(!html.includes(hidden.slug), 'a draft trip reached the home page')
})
