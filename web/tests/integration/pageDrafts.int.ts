import assert from 'node:assert/strict'

import { getPageContent } from '@/lib/content'

import { cleanup, http, makeAdmin, payload, tag, test } from './harness'

/**
 * Drafts on the content pages (`globals/draftablePage.ts`): a draft stays off
 * the site and out of the REST API until it is published, and reaches only a
 * panel account through the preview (`/api/draft-preview?page=…`).
 *
 * The public page itself is ISR (`revalidate = 300`), so what visitors get is
 * asserted through `getPageContent` — the call the page makes — not its HTML.
 * The preview skips every cache, so its HTML is asserted directly.
 *
 * A global cannot be deleted: the test saves the original, restores it, and
 * removes the versions it made.
 */

const SLUG = 'about-page'
const BYPASS = '__prerender_bypass'
/** Every field of the page a visitor sees — restored, and checked, after the test. */
const RESTORED = ['heading', 'intro', 'photo', 'secondPhoto', 'content', 'metaDescription'] as const

async function withPublishedHeading(heading: string) {
  const started = new Date().toISOString()
  const original = await payload.findGlobal({ slug: SLUG, locale: 'pl', depth: 0 })
  cleanup(async () => {
    await payload.updateGlobal({
      slug: SLUG,
      locale: 'pl',
      // EVERY field, not just the heading: a publish fills what it is not
      // given from the latest draft — about.int.ts's photos and intro, once.
      data: {
        ...Object.fromEntries(RESTORED.map((field) => [field, original[field] ?? null])),
        _status: 'published',
      },
      overrideAccess: true,
    })
    await payload.db.deleteVersions({
      globalSlug: SLUG,
      where: { createdAt: { greater_than_equal: started } },
    })
    // The published page must be what it was — a publish takes the fields it
    // is not given from the latest DRAFT (another test's, too).
    const after = await payload.findGlobal({ slug: SLUG, locale: 'pl', depth: 0 })
    // `?? null`: a field never set reads `undefined`, and the restore writes
    // it back as `null` — the same "empty" (red in CI's empty database).
    for (const field of RESTORED) {
      assert.deepEqual(
        after[field] ?? null,
        original[field] ?? null,
        `about-page ${field} not restored`,
      )
    }
  })
  await payload.updateGlobal({
    slug: SLUG,
    locale: 'pl',
    data: { heading, _status: 'published' },
    overrideAccess: true,
  })
}

async function saveDraftHeading(heading: string) {
  await payload.updateGlobal({
    slug: SLUG,
    locale: 'pl',
    data: { heading },
    draft: true,
    overrideAccess: true,
  })
}

function bypassCookie(response: Response): string | null {
  for (const line of response.headers.getSetCookie()) {
    const pair = line.split(';')[0]!
    if (pair.startsWith(`${BYPASS}=`) && pair.length > BYPASS.length + 1) return pair
  }
  return null
}

test('page drafts: a saved draft leaves the published text on the site and in the API', async () => {
  const published = `Opublikowane ${tag}`
  const draft = `Szkic ${tag}`
  await withPublishedHeading(published)
  await saveDraftHeading(draft)

  assert.equal((await getPageContent(SLUG, 'pl'))?.heading, published, 'the site reads the draft')

  // With drafts on, `?draft=true` returns the latest draft to whoever passes
  // `read` — hence `publishedOrAdmin`, not `anyone`.
  for (const query of ['', '&draft=true']) {
    const body = await (await http(`/api/globals/${SLUG}?locale=pl${query}`)).text()
    assert.ok(!body.includes(draft), `anonymous REST${query} returned the draft`)
    assert.ok(body.includes(published), `anonymous REST${query} lost the published text`)
  }
})

test('page drafts: an unpublished page leaves the site, its text kept in the panel', async () => {
  const published = `Cofnięte ${tag}`
  await withPublishedHeading(published)
  // The panel's "Unpublish": the global's own row gets `_status: draft`, the
  // text stays in it — so the site must look at the status, not only the row.
  await payload.updateGlobal({
    slug: SLUG,
    locale: 'pl',
    data: { _status: 'draft' },
    overrideAccess: true,
  })
  const page = await getPageContent(SLUG, 'pl')
  assert.notEqual(page?.heading, published, 'an unpublished page is still on the site')
  const panel = await payload.findGlobal({ slug: SLUG, locale: 'pl', overrideAccess: true })
  assert.equal(panel.heading, published, 'the text was lost')
})

test('page drafts: the preview shows the draft to a panel account only', async () => {
  const admin = await makeAdmin()
  const published = `Opublikowane ${tag} p`
  const draft = `Szkic ${tag} p`
  await withPublishedHeading(published)
  await saveDraftHeading(draft)

  const start = await http(`/api/draft-preview?page=${SLUG}&locale=pl`, {
    headers: { cookie: `payload-token=${admin.token}` },
  })
  assert.equal(start.status, 307)
  assert.equal(start.headers.get('location'), '/o-nas')
  const bypass = bypassCookie(start)
  assert.ok(bypass, 'no draft-mode cookie')

  const preview = await (
    await http('/o-nas', { headers: { cookie: `${bypass}; payload-token=${admin.token}` } })
  ).text()
  assert.ok(preview.includes(draft), 'preview does not show the draft')
  assert.ok(preview.includes('Podgląd wersji roboczej'), 'preview banner missing')
  assert.match(preview, /<meta name="robots" content="noindex, nofollow"/)

  // The draft-mode cookie alone: the published page, no banner.
  const cookieOnly = await (await http('/o-nas', { headers: { cookie: bypass } })).text()
  assert.ok(!cookieOnly.includes(draft), 'draft shown without a panel session')
  assert.ok(!cookieOnly.includes('Podgląd wersji roboczej'), 'banner without a panel session')
})

test('page drafts: only pages with drafts can be previewed', async () => {
  const admin = await makeAdmin()
  for (const query of [
    'page=terms-of-service&locale=pl', // a document: its history is the record, no drafts
    'page=site-config&locale=pl',
    `page=${SLUG}&slug=${tag}&locale=pl`, // both at once
    `page=${SLUG}&locale=de`,
  ]) {
    const response = await http(`/api/draft-preview?${query}`, {
      headers: { cookie: `payload-token=${admin.token}` },
    })
    assert.equal(response.status, 400, query)
  }
})
