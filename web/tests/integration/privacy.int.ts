import assert from 'node:assert/strict'

import { cleanup, http, makeTrip, payload, tag, test } from './harness'

/**
 * The privacy policy lives in the PANEL (19.12.2026): Agata writes and
 * publishes it herself, every version kept — the site carries no text of its
 * own. Until she publishes, the page says "being prepared" and stays out of
 * search engines; the forms' clauses link to it and name the controller from
 * `site-config`. The globals are shared with what the developer typed
 * locally, so their values are put back.
 */

const NIP = '1234563218'

async function withController(company: { name: string | null }, email: string | null) {
  const before = await payload.findGlobal({ slug: 'site-config', depth: 0 })
  cleanup(() =>
    payload.updateGlobal({
      slug: 'site-config',
      data: {
        email: before.email ?? null,
        company: {
          name: before.company?.name ?? null,
          street: before.company?.street ?? null,
          postalCode: before.company?.postalCode ?? null,
          city: before.company?.city ?? null,
          nip: before.company?.nip ?? null,
          regon: before.company?.regon ?? null,
          tourismRegister: before.company?.tourismRegister ?? null,
        },
      },
      overrideAccess: true,
    }),
  )
  await payload.updateGlobal({
    slug: 'site-config',
    data: {
      email,
      company: {
        name: company.name,
        street: 'ul. Testowa 1',
        postalCode: '00-001',
        city: 'Warszawa',
        nip: NIP,
        regon: null,
        tourismRegister: null,
      },
    },
    overrideAccess: true,
  })
}

const text = async (path: string) => (await (await http(path)).text()).replaceAll('\u00A0', ' ')

const paragraphOf = (words: string) => ({
  root: {
    type: 'root',
    direction: 'ltr' as const,
    format: '' as const,
    indent: 0,
    version: 1,
    children: [
      {
        type: 'paragraph',
        version: 1,
        children: [{ type: 'text', text: words, format: 0, version: 1 }],
      },
    ],
  },
})

test('privacy: until Agata publishes, the page is "being prepared" and not indexed — in both languages', async () => {
  const before = await payload.findGlobal({ slug: 'privacy-policy', locale: 'pl', depth: 0 })
  await payload.updateGlobal({
    slug: 'privacy-policy',
    locale: 'pl',
    data: { content: null },
    overrideAccess: true,
  })
  try {
    for (const path of ['/polityka-prywatnosci', '/en/privacy-policy']) {
      const html = await text(path)
      assert.match(html, /<meta name="robots" content="noindex/, `${path} is indexed while empty`)
      assert.ok(!html.includes('Administrator danych'), `${path}: a text nobody wrote`)
    }
  } finally {
    await payload.updateGlobal({
      slug: 'privacy-policy',
      locale: 'pl',
      data: { content: before.content ?? null },
      overrideAccess: true,
    })
  }
})

test('privacy: what Agata publishes in the panel is the page, at once', async () => {
  const before = await payload.findGlobal({ slug: 'privacy-policy', locale: 'pl', depth: 0 })
  try {
    await payload.updateGlobal({
      slug: 'privacy-policy',
      locale: 'pl',
      data: { content: paragraphOf(`Treść polityki ${tag}`) },
      overrideAccess: true,
    })
    const html = await text('/polityka-prywatnosci')
    assert.ok(html.includes(`Treść polityki ${tag}`), 'the published text is not on the page')
    assert.ok(!/<meta name="robots" content="noindex/.test(html), 'a published policy is hidden')
    // The English page is its own text: not written, so "being prepared".
    assert.match(await text('/en/privacy-policy'), /<meta name="robots" content="noindex/)
  } finally {
    await payload.updateGlobal({
      slug: 'privacy-policy',
      locale: 'pl',
      data: { content: before.content ?? null },
      overrideAccess: true,
    })
  }
})

test('privacy: the booking clause and the footer link to the policy', async () => {
  await withController({ name: `Firma ${tag}` }, `dane-${tag}@example.invalid`)
  const trip = await makeTrip()
  await payload.update({
    collection: 'trips',
    id: trip.id,
    locale: 'en',
    data: { title: `Test trip ${tag}` },
    overrideAccess: true,
  })
  for (const [path, policy, words] of [
    [`/wyjazdy/${trip.slug}/zapis`, '/polityka-prywatnosci', 'polityką prywatności'],
    [`/en/trips/${trip.slug}/book`, '/en/privacy-policy', 'privacy policy'],
  ] as const) {
    const html = await text(path)
    // The checkbox sits inside its <label>: from the box to the label's end.
    const label = html.match(/name="consent"[\s\S]*?<\/label>/)?.[0] ?? ''
    assert.ok(
      new RegExp(`<a [^>]*href="${policy}"[^>]*>${words}</a>`).test(label),
      `${path}: the clause has no link to the policy`,
    )
    assert.ok(label.includes(`Firma ${tag}`), `${path}: the clause names the controller`)
    assert.ok(html.includes(`href="${policy}"`), `${path}: footer link`)
  }
})
