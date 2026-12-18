import assert from 'node:assert/strict'

import sharp from 'sharp'

import { cleanup, dropVersionsSince, http, makeAdmin, payload, tag, test } from './harness'

/**
 * "O nas" with two photos (`components/TiltedPhotos.tsx`): both stand beside
 * the text, turned and overlapping; one photo alone keeps the plain, uncropped
 * look. Asserted through the panel's preview — the public page is ISR.
 */

const SLUG = 'about-page'
const BYPASS = '__prerender_bypass'

async function makePhoto(name: string) {
  const data = await sharp({
    create: { width: 1200, height: 800, channels: 3, background: { r: 120, g: 110, b: 90 } },
  })
    .jpeg()
    .toBuffer()
  const media = await payload.create({
    collection: 'media',
    data: { alt: `${name} ${tag}` },
    file: { data, mimetype: 'image/jpeg', name: `${tag}-${name}.jpg`, size: data.length },
    overrideAccess: true,
  })
  cleanup(() => payload.delete({ collection: 'media', id: media.id, overrideAccess: true }))
  return media
}

/**
 * Saves a DRAFT with these photos; the published row is never touched (rule
 * 38), so the cleanup only drops the versions. No "restore by publishing":
 * a publish would take the latest version — this test's draft.
 */
async function draftPhotos(photo: number | null, secondPhoto: number | null) {
  const started = new Date().toISOString()
  dropVersionsSince(SLUG, started)
  // Content too, or the page shows "being prepared" instead of its photos.
  await payload.updateGlobal({
    slug: SLUG,
    locale: 'pl',
    data: { intro: `Wstęp ${tag}`, photo, secondPhoto },
    draft: true,
    overrideAccess: true,
  })
}

async function previewHtml(): Promise<string> {
  const admin = await makeAdmin()
  const start = await http(`/api/draft-preview?page=${SLUG}&locale=pl`, {
    headers: { cookie: `payload-token=${admin.token}` },
  })
  const bypass = start.headers
    .getSetCookie()
    .map((line) => line.split(';')[0]!)
    .find((pair) => pair.startsWith(`${BYPASS}=`) && pair.length > BYPASS.length + 1)
  assert.ok(bypass, 'no draft-mode cookie')
  return (
    await http('/o-nas', { headers: { cookie: `${bypass}; payload-token=${admin.token}` } })
  ).text()
}

test('about: two photos stand turned beside the text', async () => {
  const first = await makePhoto('krajobraz')
  const second = await makePhoto('rower')
  await draftPhotos(first.id, second.id)
  const html = await previewHtml()
  const at = html.indexOf('data-tilted-photos')
  assert.notEqual(at, -1, 'no tilted pair')
  const pair = html.slice(at, html.indexOf('</figure>', at))
  assert.ok(pair.includes(`alt="krajobraz ${tag}"`), 'the first photo is not in the pair')
  assert.ok(pair.includes(`alt="rower ${tag}"`), 'the second photo is not in the pair')
})

test('about: one photo alone stays whole, not turned', async () => {
  const only = await makePhoto('portret')
  await draftPhotos(only.id, null)
  const html = await previewHtml()
  assert.ok(html.includes(`alt="portret ${tag}"`), 'the photo is missing')
  assert.ok(!html.includes('data-tilted-photos'), 'one photo was turned')
})
