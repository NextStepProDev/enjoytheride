import assert from 'node:assert/strict'

import sharp from 'sharp'

import {
  getDifficultySteps,
  getPastTrips,
  getPublishedTripSlugs,
  getTripBySlug,
  getUpcomingTrips,
} from '@/lib/content'
import { startOfPolishDay } from '@/lib/polishDay'

import { cleanup, http, makeTrip, payload, tag, test } from './harness'

/**
 * The trip model (stage 1): what the site lists, and what the panel refuses.
 * The site reads through `lib/content.ts`, so that is what is called here.
 */

const DAY = 86_400_000

test('trips: the list holds published trips that have not ended, by the Polish day', async () => {
  const upcoming = await makeTrip(true)
  const draft = await makeTrip(false)
  const todayStart = startOfPolishDay(new Date()).getTime()
  // Ends today (noon UTC of the Polish day, as the dayOnly picker stores it): still listed.
  const endsToday = await makeTrip(true, {
    startDate: new Date(todayStart - 5 * DAY).toISOString(),
    endDate: new Date(todayStart + 12 * 3_600_000).toISOString(),
  })
  // Ended yesterday: gone, even though it is less than 24 hours ago.
  const endedYesterday = await makeTrip(true, {
    startDate: new Date(todayStart - 6 * DAY).toISOString(),
    endDate: new Date(todayStart - 3_600_000).toISOString(),
  })

  const ids = (await getUpcomingTrips('pl')).map((trip) => trip.id)
  assert.ok(ids.includes(upcoming.id), 'upcoming trip missing')
  assert.ok(ids.includes(endsToday.id), 'a trip on its last day dropped off')
  assert.ok(!ids.includes(draft.id), 'draft listed')
  assert.ok(!ids.includes(endedYesterday.id), 'finished trip listed')

  // "Za nami" is the other half: finished and published only, the latest first.
  const long = await makeTrip(true, {
    startDate: new Date(todayStart - 60 * DAY).toISOString(),
    endDate: new Date(todayStart - 53 * DAY).toISOString(),
  })
  const pastDraft = await makeTrip(false, {
    startDate: new Date(todayStart - 60 * DAY).toISOString(),
    endDate: new Date(todayStart - 53 * DAY).toISOString(),
  })
  // Only this test's trips: the others make finished ones too.
  const mine = [upcoming, draft, endsToday, long, pastDraft, endedYesterday].map(({ id }) => id)
  const past = (await getPastTrips('pl')).map((trip) => trip.id).filter((id) => mine.includes(id))
  assert.deepEqual(past, [endedYesterday.id, long.id])
})

test('trips: one trip by slug — published only, past ones too', async () => {
  const draft = await makeTrip(false)
  const past = await makeTrip(true, {
    startDate: new Date(Date.now() - 40 * DAY).toISOString(),
    endDate: new Date(Date.now() - 33 * DAY).toISOString(),
  })
  assert.equal(await getTripBySlug('pl', draft.slug), null)
  assert.equal((await getTripBySlug('pl', past.slug))?.id, past.id)
  assert.equal(await getTripBySlug('pl', `${tag}-no-such-trip`), null)
})

test('trips: no silent Polish fallback on /en', async () => {
  const trip = await makeTrip(true)
  const english = await getTripBySlug('en', trip.slug)
  assert.equal(english?.id, trip.id)
  assert.equal(english?.title ?? null, null, 'English title should be empty, not the Polish one')
})

test('trips: the panel refuses a minimum above the places and a fractional price', async () => {
  const trip = await makeTrip(true)
  await assert.rejects(
    payload.update({
      collection: 'trips',
      id: trip.id,
      data: { minParticipants: 13 },
      overrideAccess: true,
    }),
    /Minimalna liczba uczestników/,
  )
  await assert.rejects(
    payload.update({
      collection: 'trips',
      id: trip.id,
      data: { price: 4990.5 },
      overrideAccess: true,
    }),
    /Cena \(zł\)/,
  )
  await assert.rejects(
    payload.update({ collection: 'trips', id: trip.id, data: { places: 0 }, overrideAccess: true }),
    /Liczba miejsc/,
  )
})

// One percent for every trip since 0.38.0: the amount each trip once had is gone, and
// the public API must not hand out a second figure beside the percent.
test('trips: the old deposit amount is gone from the public API', async () => {
  const trip = await makeTrip(true)
  const { docs } = await (await http(`/api/trips?where[slug][equals]=${trip.slug}`)).json()
  assert.equal(docs[0]?.price, 4990)
  assert.ok(!('deposit' in docs[0]))
})

test('trips: the sitemap lists a trip only in the languages it is translated into', async () => {
  const polishOnly = await makeTrip(true)
  const draft = await makeTrip(false)
  const both = await makeTrip(true)
  await payload.update({
    collection: 'trips',
    id: both.id,
    locale: 'en',
    data: { title: `Trip ${tag}` },
    overrideAccess: true,
  })
  const slugs = async (locale: 'pl' | 'en') =>
    (await getPublishedTripSlugs(locale)).map((trip) => trip.slug)
  const [pl, en] = await Promise.all([slugs('pl'), slugs('en')])
  assert.ok(pl.includes(polishOnly.slug) && pl.includes(both.slug), 'Polish list incomplete')
  assert.ok(en.includes(both.slug), 'translated trip missing in English')
  assert.ok(!en.includes(polishOnly.slug), 'untranslated trip listed in English')
  assert.ok(!pl.includes(draft.slug), 'draft listed')
})

// The pages. A trip's page is dynamic (see TripNotFound), so it shows a trip
// made a moment ago; the LIST is ISR and is not asserted on for that reason.

test("trips: a trip's page answers in its language, with one h1 and its facts", async () => {
  const trip = await makeTrip(true)
  const response = await http(`/wyjazdy/${trip.slug}`)
  assert.equal(response.status, 200)
  const html = await response.text()
  assert.equal(html.match(/<h1[\s>]/g)?.length, 1, 'not exactly one <h1>')
  assert.ok(html.includes(trip.title), 'title missing')
  assert.match(html, /4\s990\szł/, 'price missing')
  // The places are the panel's (the limit); the page tells from how many people it goes.
  const facts = /<section aria-label="Najważniejsze informacje"[\s\S]*?<\/section>/
  assert.doesNotMatch(facts.exec(html)![0], /miejsc|Uczestnicy/i, 'said with nothing filled in')
  await payload.update({
    collection: 'trips',
    id: trip.id,
    data: { minParticipants: 8 },
    overrideAccess: true,
  })
  const filled = (await (await http(`/wyjazdy/${trip.slug}`)).text()).replaceAll('<!-- -->', '')
  assert.match(facts.exec(filled)![0], /<dt[^>]*>Uczestnicy<\/dt><dd[^>]*>min\.\s8<\/dd>/)
  // Only Polish exists, so there is no hreflang pair to a 404.
  // (The <link> tags, not the header's language-switch link.)
  assert.match(html, /<link[^>]*rel="alternate"[^>]*hrefLang="pl"/i)
  assert.doesNotMatch(html, /<link[^>]*rel="alternate"[^>]*hrefLang="en"/i)
})

test("trips: the page shows the design's fields — status, kind, per-day numbers, what is included", async () => {
  const trip = await makeTrip(true)
  await payload.update({
    collection: 'trips',
    id: trip.id,
    locale: 'pl',
    data: {
      kind: 'gravel',
      region: 'Toskania',
      bookingStatus: 'last_places',
      included: '7 noclegów\n\n- Bus techniczny',
      days: [{ title: 'Pętla po Chianti', distanceKm: 72, elevationGainM: 1500 }],
    },
    overrideAccess: true,
  })
  const html = await (await http(`/wyjazdy/${trip.slug}`)).text()
  assert.ok(html.includes('Ostatnie miejsca'), 'booking status missing')
  assert.ok(html.includes('Gravel · Toskania'), 'kind · region missing')
  assert.match(html, /72\skm · 1\s500\sm/, "a day's numbers missing")
  // The programme stands open beside its road, which counts the metres up.
  assert.match(html, /<li data-climb="1500"[^>]*>.*?Pętla po Chianti<\/h3>/, 'the day is not open')
  assert.match(html, /<div aria-hidden="true" class="road"><span class="road-rider"/, 'no rider')
  assert.match(html, /<li[^>]*>.*?7 noclegów<\/li>/, 'included item missing')
  assert.match(html, /<li[^>]*>.*?Bus techniczny<\/li>/, 'pasted bullet not stripped')
})

test('trips: a link around a photo without alt text still has a name', async () => {
  // `alt` is optional (rule 18), so a photo or map Agata left undescribed
  // renders `alt=""` — and a link holding only that image is announced as
  // "link" with nothing else.
  const png = await sharp({
    create: { width: 40, height: 30, channels: 3, background: '#888888' },
  })
    .png()
    .toBuffer()
  const photo = await payload.create({
    collection: 'media',
    data: {},
    file: { data: png, mimetype: 'image/png', name: `${tag}-photo.png`, size: png.length },
    overrideAccess: true,
  })
  cleanup(() => payload.delete({ collection: 'media', id: photo.id, overrideAccess: true }))
  const trip = await makeTrip(true)
  await payload.update({
    collection: 'trips',
    id: trip.id,
    locale: 'pl',
    data: { gallery: [photo.id] },
    overrideAccess: true,
  })
  const html = await (await http(`/wyjazdy/${trip.slug}`)).text()
  const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'))
  const links = [...main.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)]
  assert.ok(
    links.some(([, , inner]) => inner.includes('<img')),
    'no linked image on the page',
  )
  for (const [whole, attributes, inner] of links) {
    const text = inner.replace(/<[^>]*>/g, '').trim()
    const named = text !== '' || /aria-label="[^"]+"/.test(attributes) || /alt="[^"]+"/.test(inner)
    assert.ok(named, `a link with no name: ${whole.slice(0, 120)}`)
  }
})

test('trips: untranslated, unknown, draft or foreign-named trips are a 404 in the right language', async () => {
  const trip = await makeTrip(true)
  const draft = await makeTrip(false)
  for (const [path, text] of [
    [`/en/trips/${trip.slug}`, 'Page not found'],
    [`/en/wyjazdy/${trip.slug}`, 'Page not found'],
    [`/trips/${trip.slug}`, 'Nie ma takiej strony'],
    [`/wyjazdy/${tag}-no-such-trip`, 'Nie ma takiej strony'],
    [`/wyjazdy/${draft.slug}`, 'Nie ma takiej strony'],
  ] as const) {
    const response = await http(path)
    assert.equal(response.status, 404, `${path} → ${response.status}`)
    // The text, not a rendered <h1>: every 404 of this app comes as Next's
    // `__next_error__` shell with the content in the RSC data (seen
    // 17.12.2026, dev and standalone, on main too) — a separate issue.
    assert.ok((await response.text()).includes(text), `${path}: wrong 404 language`)
  }
})

test('trips: a translated trip exists in both languages, paired', async () => {
  const trip = await makeTrip(true)
  await payload.update({
    collection: 'trips',
    id: trip.id,
    locale: 'en',
    data: { title: `Test trip ${tag}` },
    overrideAccess: true,
  })
  const response = await http(`/en/trips/${trip.slug}`)
  assert.equal(response.status, 200)
  const html = await response.text()
  assert.ok(html.includes(`Test trip ${tag}`))
  assert.match(html, new RegExp(`hrefLang="pl" href="[^"]*/wyjazdy/${trip.slug}"`, 'i'))
  assert.ok(html.includes(`href="/wyjazdy/${trip.slug}"`), 'language switch not to the same trip')
})

test('trips: a past trip keeps its page and says it took place', async () => {
  const past = await makeTrip(true, {
    startDate: new Date(Date.now() - 40 * DAY).toISOString(),
    endDate: new Date(Date.now() - 33 * DAY).toISOString(),
  })
  await payload.update({
    collection: 'trips',
    id: past.id,
    data: { minParticipants: 8 },
    overrideAccess: true,
  })
  const response = await http(`/wyjazdy/${past.slug}`)
  assert.equal(response.status, 200)
  const html = await response.text()
  const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'))
  assert.match(main, /już się odbył/)
  // What only somebody booking needs goes, the price included; the way to ask stays.
  assert.doesNotMatch(main, /Cena|zł|Zaliczka|Uczestnicy/)
  assert.match(main, /Zapytaj o/)
  // With no numbers to show, no empty frame for them either.
  assert.doesNotMatch(main, /<dl/)
})

test('trips: the difficulty — its step, its words from the panel, one legend; none chosen, nothing said', async () => {
  const mainOf = async (path: string) => {
    const response = await http(path)
    assert.equal(response.status, 200, path)
    // Plain spaces: the page never leaves "z" alone at the end of a line (rule 26).
    const html = (await response.text()).replaceAll('\u00a0', ' ')
    return html.slice(html.indexOf('<main'), html.indexOf('</main>'))
  }
  const count = (html: string, part: string) => html.split(part).length - 1
  const trip = await makeTrip(true)
  const none = await mainOf(`/wyjazdy/${trip.slug}`)
  assert.doesNotMatch(none, /Trudność|difficulty-legend/)

  await payload.update({
    collection: 'trips',
    id: trip.id,
    data: { difficulty: 3 },
    overrideAccess: true,
  })
  await payload.update({
    collection: 'trips',
    id: trip.id,
    locale: 'en',
    data: { title: `Trip ${tag}` },
    overrideAccess: true,
  })
  for (const [lang, path, said] of [
    ['pl', `/wyjazdy/${trip.slug}`, '3 z 5'],
    ['en', `/en/trips/${trip.slug}`, '3 of 5'],
  ] as const) {
    const html = await mainOf(path)
    const steps = await getDifficultySteps(lang)
    for (const { name, description } of steps) {
      assert.ok(name && description, `a step without words in ${lang}`)
      assert.ok(html.includes(description), description)
    }
    // Beside the trip's own mark, then once more in the legend, where it is the current one.
    assert.equal(count(html, said), 2)
    assert.equal(count(html, `>${steps[2]!.name}</`), 2)
    assert.match(html, /aria-current="true"[^>]*><span[^>]*><span[^>]*><span[^>]*>3 /)
    // Every opener points at the one window there is.
    assert.equal(count(html, 'id="difficulty-legend"'), 1)
    assert.match(html, /<button[^>]*popoverTarget="difficulty-legend"/i)
  }

  for (const difficulty of [0, 6, 2.5]) {
    await assert.rejects(
      payload.update({
        collection: 'trips',
        id: trip.id,
        data: { difficulty },
        overrideAccess: true,
      }),
      /Stopień trudności/,
    )
  }
})

test('trips: published only with its price, places and dates — a draft may wait for them', async () => {
  const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString()
  const whole = {
    title: `Niepełny ${tag}`,
    startDate: day(30),
    endDate: day(37),
    price: 4990,
    places: 12,
    bookingStatus: 'open' as const,
  }
  let number = 0
  const save = async (data: object, _status: 'draft' | 'published') => {
    number += 1
    const trip = await payload.create({
      collection: 'trips',
      data: { ...whole, slug: `${tag}-partial-${number}`, ...data, _status } as never,
      draft: _status === 'draft',
      overrideAccess: true,
    })
    cleanup(() => payload.delete({ collection: 'trips', id: trip.id, overrideAccess: true }))
  }
  for (const field of ['price', 'places', 'endDate']) {
    await assert.rejects(
      save({ [field]: null }, 'published'),
      { name: 'ValidationError' },
      `published without ${field}`,
    )
    await save({ [field]: null }, 'draft')
  }
  await assert.rejects(
    payload.create({
      collection: 'extras',
      data: { name: `Bez ceny ${tag}` } as never,
      overrideAccess: true,
    }),
    { name: 'ValidationError' },
    'an extra without a price',
  )
})
