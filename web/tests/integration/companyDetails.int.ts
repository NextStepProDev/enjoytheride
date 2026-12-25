import assert from 'node:assert/strict'

import { cleanup, http, payload, tag, test } from './harness'

/**
 * The organiser's details in `site-config`: the panel normalises and checks
 * the numbers, and the footer shows what is filled in. The global is shared
 * with whatever the developer typed locally, so its previous value is put back.
 */

// Made up for the test, with valid check digits.
const NIP = '1234563218'
const REGON = '123456785'

test('company details: dashes are dropped, a wrong check digit or postal code is refused', async () => {
  const before = (await payload.findGlobal({ slug: 'site-config', depth: 0 })).company
  // Every field written out: an update MERGES, so `company: {}` would keep the test values.
  cleanup(() =>
    payload.updateGlobal({
      slug: 'site-config',
      data: {
        company: {
          name: before?.name ?? null,
          street: before?.street ?? null,
          postalCode: before?.postalCode ?? null,
          city: before?.city ?? null,
          nip: before?.nip ?? null,
          regon: before?.regon ?? null,
          tourismRegister: before?.tourismRegister ?? null,
        },
      },
      overrideAccess: true,
    }),
  )

  const saved = await payload.updateGlobal({
    slug: 'site-config',
    data: {
      company: {
        name: `Test ${tag}`,
        street: 'ul. Testowa 1',
        postalCode: '00-001',
        city: 'Warszawa',
        nip: '123-456-32-18',
        regon: '123 456 785',
        // Explicit: an update merges, and a register number typed locally would stay.
        tourismRegister: null,
      },
    },
    overrideAccess: true,
  })
  assert.equal(saved.company?.nip, NIP)
  assert.equal(saved.company?.regon, REGON)

  await assert.rejects(
    payload.updateGlobal({
      slug: 'site-config',
      data: { company: { ...saved.company, nip: '1234563219' } },
      overrideAccess: true,
    }),
    /Dane firmy > NIP/,
  )
  await assert.rejects(
    payload.updateGlobal({
      slug: 'site-config',
      data: { company: { ...saved.company, postalCode: '00001' } },
      overrideAccess: true,
    }),
    /Dane firmy > Kod pocztowy/,
  )

  // The footer, in both languages, with only the filled-in lines. Read from a
  // 404 under `[...rest]`, which renders on every request: the other pages are
  // ISR (`revalidate = 300` in the layout) and show the details baked before
  // this test until they refresh — on the standalone server in CI, not in dev.
  for (const [path, nipLabel] of [
    [`/${tag}-no-such-page`, 'NIP: '],
    [`/en/${tag}-no-such-page`, 'Tax ID (NIP): '],
  ]) {
    const response = await http(path)
    assert.equal(response.status, 404, `${path}: expected the 404 page`)
    const html = await response.text()
    assert.ok(html.includes(`Test ${tag}`), `${path}: company name missing`)
    assert.ok(html.includes(`ul. Testowa 1, 00-001 Warszawa`), `${path}: address missing`)
    assert.ok(html.includes(`${nipLabel}${NIP}`), `${path}: NIP missing`)
    assert.ok(!html.includes('rejestru organizatorów'), `${path}: empty register line shown`)
    assert.ok(!html.includes('register no.'), `${path}: empty register line shown`)
  }
})

test('site settings: a profile link without https:// is refused, not hidden in silence', async () => {
  for (const field of ['instagram', 'facebook']) {
    await assert.rejects(
      payload.updateGlobal({
        slug: 'site-config',
        data: { [field]: 'facebook.com/etr' },
        overrideAccess: true,
      }),
      /pełny adres/,
      field,
    )
  }
})
