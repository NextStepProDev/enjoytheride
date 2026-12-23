import assert from 'node:assert/strict'

import { publicUrl } from '@/lib/email/links'

import { email, http, makeAdmin, outbox, payload, test } from './harness'

/**
 * The owner of a panel account hears about every change of its password or
 * address (src/collections/Users.ts). Through the Local API, so the emails land
 * in this process's outbox.
 */

function sentTo(address: string) {
  return outbox.filter((m) => m.to === address)
}

test('panel: a password change emails the owner, naming who changed it', async () => {
  const owner = await makeAdmin()
  const other = await makeAdmin()
  const actor = await payload.findByID({ collection: 'users', id: other.id })
  await payload.update({
    collection: 'users',
    id: owner.id,
    data: { password: 'a-new-integration-password' },
    user: { ...actor, collection: 'users' },
    overrideAccess: false,
  })
  const mails = sentTo(owner.email)
  assert.equal(mails.length, 1, `expected one email, got ${mails.length}`)
  assert.match(mails[0].subject, /Zmieniono hasło do panelu/)
  assert.ok(mails[0].text.includes(`Zmienione z konta: ${other.email}`), 'actor not named')
})

test("panel: a change of one's own password does not name an actor", async () => {
  const owner = await makeAdmin()
  const self = await payload.findByID({ collection: 'users', id: owner.id })
  await payload.update({
    collection: 'users',
    id: owner.id,
    data: { password: 'a-new-integration-password' },
    user: { ...self, collection: 'users' },
    overrideAccess: false,
  })
  const mails = sentTo(owner.email)
  assert.equal(mails.length, 1, `expected one email, got ${mails.length}`)
  assert.ok(!mails[0].text.includes('Zmienione z konta'), 'own change named as someone else')
})

test('panel: an address change emails the OLD and the new address', async () => {
  const owner = await makeAdmin()
  const newAddress = email('moved')
  await payload.update({
    collection: 'users',
    id: owner.id,
    data: { email: newAddress },
    overrideAccess: true,
  })
  assert.equal(sentTo(owner.email).length, 1, 'old address not told')
  assert.equal(sentTo(newAddress).length, 1, 'new address not told')
  assert.match(sentTo(owner.email)[0].text, /poszedłby na nowy adres/)
})

test('panel: a change of the name alone sends nothing', async () => {
  const owner = await makeAdmin()
  await payload.update({
    collection: 'users',
    id: owner.id,
    data: { name: 'Ktoś Inny' },
    overrideAccess: true,
  })
  assert.equal(sentTo(owner.email).length, 0)
})

test('panel: the menu leads back to the dashboard ("Pulpit")', async () => {
  // src/components/admin/DashboardNavLink.tsx, registered in payload.config.ts
  // and in the generated importMap.js — a missing entry renders nothing.
  const admin = await makeAdmin()
  const response = await http('/admin/collections/trips', {
    headers: { cookie: `payload-token=${admin.token}` },
  })
  assert.equal(response.status, 200)
  const html = await response.text()
  assert.match(html, /id="nav-dashboard"/)
  assert.match(html, />Pulpit</)
})

test('panel: a password shorter than 12 characters is refused', async () => {
  const owner = await makeAdmin()
  await assert.rejects(
    payload.update({
      collection: 'users',
      id: owner.id,
      data: { password: 'short-pass' },
      overrideAccess: true,
    }),
    (error: Error & { data?: { errors?: { message: string }[] } }) =>
      error.data?.errors?.[0]?.message.includes('co najmniej 12') === true,
  )
})

/** The emailed link is a second way to set a password, and Payload runs other hooks on it. */
test('panel: the reset link refuses a password shorter than 12 characters too', async () => {
  const owner = await makeAdmin()
  const reset = async (password: string) => {
    const token = await payload.forgotPassword({
      collection: 'users',
      data: { email: owner.email },
      disableEmail: true,
    })
    return payload.resetPassword({
      collection: 'users',
      data: { token: token!, password },
      overrideAccess: true,
    })
  }
  await assert.rejects(
    reset('elevenchars'),
    (error: Error & { data?: { errors?: { message: string }[] } }) =>
      error.data?.errors?.[0]?.message.includes('co najmniej 12') === true,
  )
  assert.ok((await reset('twelve-chars')).user, 'a long enough password was refused')
})

test('panel: the reset email links to the full address of the site', async () => {
  const owner = await makeAdmin()
  // Payload sends this one through the adapter itself, past the harness's outbox.
  const adapter = payload.email.sendEmail
  let html = ''
  payload.email.sendEmail = async (message) => {
    html = String(message.html ?? '')
  }
  try {
    await payload.forgotPassword({ collection: 'users', data: { email: owner.email } })
  } finally {
    payload.email.sendEmail = adapter
  }
  assert.ok(html, 'no reset email')
  assert.ok(html.includes(`href="${publicUrl()}/admin/reset/`), `no address in the link: ${html}`)
})
