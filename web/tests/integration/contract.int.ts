import assert from 'node:assert/strict'

import { cleanup, email, http, makeAdmin, makeTrip, payload, test } from './harness'

/**
 * The contract PDF of a booking (stage 3, skeleton): panel accounts only,
 * never cached, refused with a plain reason when the company details are
 * missing or the booking's data is gone. `site-config` is shared with what
 * the developer typed locally, so its values are put back.
 */

async function withCompany(company: { name: string | null; regon: string | null }) {
  const before = await payload.findGlobal({ slug: 'site-config', depth: 0 })
  cleanup(() =>
    payload.updateGlobal({
      slug: 'site-config',
      data: {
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
    }),
  )
  await payload.updateGlobal({
    slug: 'site-config',
    data: {
      company: {
        name: company.name,
        street: 'ul. Testowa 1',
        postalCode: '00-001',
        city: 'Warszawa',
        nip: '1234563218',
        regon: company.regon,
        tourismRegister: null,
      },
    },
  })
}

test('contract: the panel opens a booking as a PDF; nobody else can', async () => {
  const trip = await makeTrip()
  const booking = await payload.create({
    collection: 'bookings',
    data: {
      trip: trip.id,
      status: 'new',
      firstName: 'Umowa',
      lastName: 'Żółć',
      email: email('contract'),
      phone: '+48 600 100 200',
      birthDate: '1990-03-01T12:00:00.000Z',
      street: 'ul. Długa 5',
      postalCode: '00-001',
      city: 'Warszawa',
      country: 'Polska',
      consentText: '[test] potwierdzenie',
      locale: 'pl',
    },
    overrideAccess: true,
  })
  cleanup(() => payload.delete({ collection: 'bookings', id: booking.id, overrideAccess: true }))
  const path = `/api/bookings/${booking.id}/contract`

  assert.equal((await http(path)).status, 403, 'anonymous')
  const admin = await makeAdmin()

  // No REGON: refused with what to fill in, not a contract with a hole.
  await withCompany({ name: 'Firma Testowa', regon: null })
  const incomplete = await http(path, { token: admin.token })
  assert.equal(incomplete.status, 409)
  assert.match(await incomplete.text(), /Uzupełnij dane firmy .*REGON/)

  await withCompany({ name: 'Firma Testowa', regon: '123456785' })
  const response = await http(path, { token: admin.token })
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('content-type'), 'application/pdf')
  assert.equal(response.headers.get('cache-control'), 'private, no-store')
  assert.match(
    response.headers.get('content-disposition') ?? '',
    new RegExp(`^inline; filename="umowa-${trip.slug}-zolc-${booking.id}\\.pdf"$`),
  )
  const bytes = new Uint8Array(await response.arrayBuffer())
  assert.equal(Buffer.from(bytes.slice(0, 5)).toString(), '%PDF-')

  assert.equal((await http('/api/bookings/999999999/contract', { token: admin.token })).status, 404)

  // Data removed by the retention sweep: nothing to put in a contract.
  await payload.db.updateOne({
    collection: 'bookings',
    id: booking.id,
    data: { anonymizedAt: new Date().toISOString() },
  })
  assert.equal((await http(path, { token: admin.token })).status, 410)
})

test('contract: the signature setting and private files are closed to visitors', async () => {
  assert.equal((await http('/api/globals/contract-config')).status, 403)
  assert.equal((await http('/api/private-files')).status, 403)
})
