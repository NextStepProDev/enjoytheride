import assert from 'node:assert/strict'

import { getDictionary } from '@/i18n/dictionaries'

import { cleanup, http, makeTrip, payload, tag, test } from './harness'

/**
 * The privacy policy (stage 4): it names the controller from the panel
 * (`site-config`), says "being prepared" and stays out of search engines
 * until the company name and the contact email are filled in, and the
 * booking form's clause links to it. The global is shared with what the
 * developer typed locally, so its values are put back.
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

test('privacy: the policy names the controller from the panel, in both languages', async () => {
  const name = `Firma ${tag}`
  const mail = `dane-${tag}@example.invalid`
  await withController({ name }, mail)

  for (const [path, heading, version, authority] of [
    [
      '/polityka-prywatnosci',
      'Polityka prywatności',
      'Wersja z dnia',
      'Prezes Urzędu Ochrony Danych Osobowych',
    ],
    ['/en/privacy-policy', 'Privacy policy', 'Version of', 'Personal Data Protection Office'],
  ] as const) {
    const response = await http(path)
    assert.equal(response.status, 200, path)
    const html = (await response.text()).replaceAll('\u00A0', ' ')
    assert.equal(html.match(/<h1[\s>]/g)?.length, 1, `${path}: one h1`)
    assert.ok(html.includes(`>${heading}</span><svg`), `${path}: heading`)
    assert.match(html, new RegExp(`${version} \\d{2}\\.\\d{2}\\.\\d{4}`), `${path}: version`)
    assert.ok(html.includes(`<strong>${name}</strong>`), `${path}: the controller`)
    assert.ok(html.includes('ul. Testowa 1, 00-001 Warszawa'), `${path}: the address`)
    assert.ok(html.includes(NIP), `${path}: NIP`)
    assert.ok(html.includes(`href="mailto:${mail}"`), `${path}: the contact email`)
    assert.ok(html.includes(authority), `${path}: the supervisory authority`)
    assert.doesNotMatch(html, /<meta name="robots" content="noindex/, `${path}: indexed`)
  }
  // The policy names the form's optional fields by their labels.
  for (const [lang, path, open, close] of [
    ['pl', '/polityka-prywatnosci', '„', '”'],
    ['en', '/en/privacy-policy', '“', '”'],
  ] as const) {
    const html = await text(path)
    const { booking } = getDictionary(lang)
    for (const text of [booking.fields.companion, booking.fields.message, booking.source]) {
      const label = text.replace(/\s*\(.*\)$/, '')
      assert.ok(html.includes(`${open}${label}${close}`), `${path}: no ${open}${label}${close}`)
    }
  }
  // The contents beside the text: every link lands on a section heading, every
  // section is listed, every id is unique.
  for (const [path, label] of [
    ['/polityka-prywatnosci', 'Spis treści'],
    ['/en/privacy-policy', 'Contents'],
  ] as const) {
    const html = await text(path)
    const nav = html.match(new RegExp(`<nav aria-label="${label}">([\\s\\S]*?)</nav>`))?.[1]
    assert.ok(nav, `${path}: no contents`)
    const links = [...nav.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]!)
    // The page's own sections — the footer has a heading with an id too.
    const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'))
    const headings = [...main.matchAll(/<h2 id="([^"]+)"/g)].map((m) => m[1]!)
    assert.ok(links.length >= 10, `${path}: ${links.length} entries`)
    assert.deepEqual(links, headings, `${path}: contents and sections differ`)
    assert.equal(new Set(headings).size, headings.length, `${path}: a duplicate id`)
  }
  // Only in its own language.
  assert.equal((await http('/en/polityka-prywatnosci')).status, 404)
  assert.equal((await http('/privacy-policy')).status, 404)
  // The English page says which text binds.
  assert.ok((await text('/en/privacy-policy')).includes('the Polish version is binding'))
})

test('privacy: without the controller filled in, the page is "being prepared" and not indexed', async () => {
  await withController({ name: null }, `dane-${tag}@example.invalid`)
  const html = await text('/polityka-prywatnosci')
  assert.match(html, /<meta name="robots" content="noindex/)
  assert.ok(!html.includes('Administrator danych'), 'a policy with no controller')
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
