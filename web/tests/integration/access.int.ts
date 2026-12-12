import assert from 'node:assert/strict'

import { http, makeAdmin, makeTrip, test } from './harness'

/**
 * Who reads what over the REST API. The site reads through the Local API and
 * skips these rules; they guard `/api/*` only (src/lib/access.ts).
 */

const PRIVATE = ['users']

test('anonymous: every collection with personal data is closed', async () => {
  for (const collection of PRIVATE) {
    const response = await http(`/api/${collection}?limit=1`)
    assert.equal(response.status, 403, `${collection} answered ${response.status}`)
  }
})

test('anonymous: published trips are public, drafts are not', async () => {
  const published = await makeTrip(true)
  const draft = await makeTrip(false)
  const list = await (await http('/api/trips?limit=100&depth=0')).json()
  const ids = list.docs.map((d: { id: number }) => d.id)
  assert.ok(ids.includes(published.id), 'published trip missing')
  assert.ok(!ids.includes(draft.id), 'draft visible to anyone')
  const asDraft = await (await http('/api/trips?limit=100&depth=0&draft=true')).json()
  assert.ok(!asDraft.docs.some((d: { id: number }) => d.id === draft.id), '?draft=true leaks it')
})

test('anonymous: no writes to content', async () => {
  const write = await http('/api/trips', {
    method: 'POST',
    body: JSON.stringify({ title: 'x', slug: 'x', startDate: '2030-01-01', endDate: '2030-01-02' }),
  })
  assert.equal(write.status, 403)
  const settings = await http('/api/globals/site-config', {
    method: 'POST',
    body: JSON.stringify({ email: 'x@example.invalid' }),
  })
  assert.equal(settings.status, 403)
})

test('panel: an admin reads drafts', async () => {
  const admin = await makeAdmin()
  const draft = await makeTrip(false)
  const response = await http(`/api/trips/${draft.id}?draft=true`, { token: admin.token })
  assert.equal(response.status, 200)
})
