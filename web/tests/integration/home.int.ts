import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

import sharp from 'sharp'

import {
  cleanup,
  dropVersionsSince,
  http,
  makeAdmin,
  makeTrip,
  payload,
  tag,
  test,
} from './harness'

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
  dropVersionsSince(SLUG, started)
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
    // The accent words in sky — and no hand-drawn underline on the home page.
    new RegExp(
      `<h1[^>]*>Szkic ${tag} <span class="[^"]*text-accent-light[^"]*">koniec ${tag}</span></h1>`,
    ),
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

// Agata, 27.12.2026: the logo in its gradient on a white bar, on the home page too.
test('home: the photo begins under the white bar and fills the rest of the window', async () => {
  const home = await previewHtml('pl')
  assert.match(home, /<header class="[^"]*\bbg-white\b/)
  assert.match(home, /<section[^>]*min-h-\[calc\(100svh-var\(--header-height\)-1px\)\]/)
})

test('home: the coming trips below the photo are the published ones only', async () => {
  // Under way for longest, so among the three shown whatever trips other tests made.
  const dates = {
    startDate: new Date(Date.now() - 60 * DAY).toISOString(),
    endDate: new Date(Date.now() + 8 * DAY).toISOString(),
  }
  const [soon, hidden] = [await makeTrip(true, dates), await makeTrip(false, dates)]
  const html = await previewHtml('pl')
  const at = html.indexOf('id="home-upcoming"')
  assert.notEqual(at, -1, 'no coming trips')
  assert.ok(
    html.slice(at).includes(`href="/wyjazdy/${soon.slug}"`),
    'the published trip is missing',
  )
  assert.ok(!html.includes(hidden.slug), 'a draft trip reached the home page')
})

// Agata, 25.12.2026: the dates and "Dlaczego z nami?" on the photo repeated the
// cards right below it and the menu above it.
test('home: one action on the photo, no dates; the reasons come before the people', async () => {
  const soon = await makeTrip(true, {
    startDate: new Date(Date.now() + 1 * DAY).toISOString(),
    endDate: new Date(Date.now() + 8 * DAY).toISOString(),
  })
  const html = await previewHtml('pl')
  const first = html.slice(html.indexOf('data-road="dark"'), html.indexOf('</section>'))
  assert.deepEqual(
    [...first.matchAll(/<a [^>]*href="([^"]*)"/g)].map((match) => match[1]),
    ['/wyjazdy'],
  )
  assert.ok(!first.includes(soon.title!), 'a trip is back on the photo')
  const page = readFileSync(
    new URL('../../src/components/pages/HomePage.tsx', import.meta.url),
    'utf8',
  )
  assert.ok(
    page.indexOf('<WhyUsTeaser') < page.indexOf('<AboutTeaser'),
    'the order of the sections',
  )
})

test('brand: every page has the logo, the favicon and the link preview — subpages too (rule 27)', async () => {
  for (const path of ['/', '/faq', '/en/trips', '/polityka-prywatnosci']) {
    const html = await (await http(path)).text()
    const head = html.slice(0, html.indexOf('</head>'))
    assert.match(
      head,
      /<meta property="og:image" content="https?:\/\/[^"]+\/logo\/gradient-link\.png"/,
      path,
    )
    assert.match(head, /<link rel="icon" href="\/icon\.png[^"]*"/, path)
    assert.match(head, /<link rel="apple-touch-icon" href="\/apple-icon\.png[^"]*"/, path)
    assert.match(head, /<meta name="theme-color" content="#00aeef"/, path)
    assert.match(html, /<img alt="Enjoy the Ride"[^>]*src="\/logo\/gradient\.svg"/, path)
    // The keyboard's focus ring is navy by default: on the navy footer nobody saw it.
    assert.match(html, /<footer class="[^"]*\[--focus:var\(--color-on-ink\)\]/, path)
  }
  // A subpage's title is in the logo's gradient and its face (Agata, 28.12.2026).
  const faq = await (await http('/en/faq')).text()
  assert.match(faq, /<h1[^>]*>(<span[^>]*>)*<span class="logo-gradient title-face"/)
  // The font is licensed, so CI has no file: then a 404, never a page.
  const font = await http('/title-font.woff2')
  assert.ok(font.status === 404 || font.headers.get('content-type') === 'font/woff2')
  const logo = await http('/logo/gradient.svg')
  assert.equal(logo.status, 200)
  assert.match(logo.headers.get('content-type') ?? '', /image\/svg\+xml/)
  const manifest = await (await http('/manifest.webmanifest')).json()
  assert.equal(manifest.icons[0].src, '/logo/gradient-icon-196.png')
  assert.equal((await http(manifest.icons[0].src)).status, 200)
})

test('road: the page says where it goes, the server draws nothing (works without JS)', async () => {
  await makeTrip(true, {
    startDate: new Date(Date.now() + 2 * DAY).toISOString(),
    endDate: new Date(Date.now() + 9 * DAY).toISOString(),
  })
  const html = await previewHtml('pl')
  const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'))
  assert.match(main, /<section[^>]*data-road="dark"/, 'the first screen')
  assert.match(main, /<section[^>]*home-upcoming[^>]*data-road="past"/, 'the trips below it')
  // Still (24.12.2026): the rider and the line drawing itself are a trip's page only.
  assert.match(main, /<div aria-hidden="true" class="road" data-still="true"><\/div>/)
})

test('reveal on scroll: the server HTML marks cards but hides nothing (works without JS)', async () => {
  await makeTrip(true, {
    startDate: new Date(Date.now() + 2 * DAY).toISOString(),
    endDate: new Date(Date.now() + 9 * DAY).toISOString(),
  })
  const html = await previewHtml('pl')
  assert.match(html, /<li[^>]*data-reveal=""/, 'no card is marked to reveal')
  // Only the script may switch hiding on, after it has shown the first screen.
  const htmlTag = html.match(/<html[^>]*>/)?.[0] ?? ''
  assert.ok(!htmlTag.includes('reveal-ready'), `hidden before any script ran: ${htmlTag}`)
  assert.ok(!/data-revealed/.test(html), 'the server cannot know what is on screen')
})

// Agata, 30.12.2026. Between the gallery and the footer, only when there is one.
test('home: the partners’ logos — the panel’s order, a link only when given, nothing when empty', async () => {
  const original = await payload.findGlobal({ slug: 'partner-list', depth: 0 })
  const save = (partners: NonNullable<typeof original.partners>) =>
    payload.updateGlobal({ slug: 'partner-list', data: { partners }, overrideAccess: true })
  cleanup(async () => {
    await save(original.partners ?? [])
  })
  const png = await sharp({
    create: { width: 600, height: 150, channels: 3, background: '#123456' },
  })
    .png()
    .toBuffer()
  const logos = []
  for (const name of ['a', 'b']) {
    const logo = await payload.create({
      collection: 'media',
      data: {},
      file: { data: png, mimetype: 'image/png', name: `${tag}-${name}.png`, size: png.length },
      overrideAccess: true,
    })
    cleanup(async () => {
      await payload.delete({
        collection: 'media',
        where: { id: { equals: logo.id } },
        overrideAccess: true,
      })
    })
    logos.push(logo)
  }

  await save([])
  assert.doesNotMatch(await previewHtml('pl'), /home-partners/)

  await save([
    { name: `Linked ${tag}`, logo: logos[0]!.id, url: 'https://example.com/partner' },
    { name: `Plain ${tag}`, logo: logos[1]!.id },
  ])
  for (const [locale, heading, tab] of [
    ['pl', 'Nasi partnerzy', 'otwiera się w nowej karcie'],
    ['en', 'Our partners', 'opens in a new tab'],
  ] as const) {
    const html = (await previewHtml(locale)).replaceAll('\u00a0', ' ')
    const at = html.indexOf('<section aria-labelledby="home-partners"')
    assert.notEqual(at, -1, `no partners in ${locale}`)
    const section = html.slice(at, html.indexOf('</section>', at))
    assert.ok(section.includes(heading), heading)
    // The road goes around it (`road.test.ts`).
    assert.match(section, /data-road="past"/)
    assert.deepEqual(
      [...section.matchAll(/<img [^>]*alt="([^"]*)"/g)].map((match) => match[1]),
      [`Linked ${tag}`, `Plain ${tag}`],
    )
    assert.equal(section.match(/<a /g)?.length, 1, 'only the first is a link')
    assert.match(section, /<a href="https:\/\/example\.com\/partner" target="_blank"/)
    assert.ok(section.includes(`aria-label="Linked ${tag} (${tab})"`), tab)
  }

  // A file deleted from Media takes its partner off the page, not the page down.
  await payload.delete({ collection: 'media', id: logos[0]!.id, overrideAccess: true })
  const html = await previewHtml('pl')
  assert.ok(html.includes(`Plain ${tag}`) && !html.includes(`Linked ${tag}`))

  await assert.rejects(save([{ name: 'No logo' }]), /Logo/)
  await assert.rejects(
    save([{ name: 'Bad address', logo: logos[1]!.id, url: 'example.com' }]),
    /Strona partnera/,
  )
})
