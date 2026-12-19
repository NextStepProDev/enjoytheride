import test from 'node:test'
import assert from 'node:assert/strict'

import type { CollectionConfig, GlobalConfig } from 'payload'

import { collections } from '@/collections/index'
import { globals } from '@/globals/index'
import { Users } from '@/collections/Users'
import { ADMIN_COLLECTION, isAdmin, publishedOrAdmin } from '@/lib/access'

// Hand-made requests. "stranger" is a logged-in account from any OTHER auth
// collection — none exists today, and this is what keeps it harmless when one does.
const anonymous = { req: { user: null } }
const stranger = { req: { user: { collection: 'someone-else', id: 7 } } }
const admin = { req: { user: { collection: ADMIN_COLLECTION, id: 1 } } }

type Rule = (args: unknown) => unknown
const rule = (r: unknown) => r as Rule

/** Collections whose entries are personal data — nobody but the owner reads them. */
const PRIVATE = new Set([
  'users',
  'bookings',
  'messages',
  'broadcasts',
  'broadcast-deliveries',
  'private-files',
])

/**
 * Collections a visitor may legitimately CREATE entries in: public forms.
 * Empty today; the booking form (stage 2) goes here BY NAME — together with
 * `PRIVATE`, since a booking is personal data — so no other public write can
 * slip in unnoticed.
 */
const PUBLIC_FORMS = new Set<string>()

const name = (c: CollectionConfig | GlobalConfig) => c.slug

test('only a panel account counts as the owner', () => {
  assert.equal(isAdmin(admin), true)
  assert.equal(isAdmin(stranger), false)
  assert.equal(isAdmin(anonymous), false)
  assert.equal(isAdmin({ req: {} }), false)
})

test('the admin collection named in access rules is the panel one', () => {
  assert.equal(Users.slug, ADMIN_COLLECTION)
})

test('drafts are visible to the panel and only published entries to others', () => {
  assert.equal(publishedOrAdmin(admin), true)
  assert.deepEqual(publishedOrAdmin(stranger), { _status: { equals: 'published' } })
  assert.deepEqual(publishedOrAdmin(anonymous), { _status: { equals: 'published' } })
})

test('every collection declares all four operations — no Payload default', () => {
  for (const c of collections) {
    for (const op of ['create', 'read', 'update', 'delete'] as const) {
      assert.equal(typeof c.access?.[op], 'function', `${name(c)}.access.${op} is not declared`)
    }
    if (c.versions) {
      assert.equal(
        typeof c.access?.readVersions,
        'function',
        `${name(c)} has versions but no access.readVersions`,
      )
    }
  }
})

test('every global declares read and update — no Payload default', () => {
  for (const g of globals) {
    assert.equal(typeof g.access?.read, 'function', `${name(g)}.access.read is not declared`)
    assert.equal(typeof g.access?.update, 'function', `${name(g)}.access.update is not declared`)
    if (g.versions) {
      assert.equal(typeof g.access?.readVersions, 'function', `${name(g)}.access.readVersions`)
    }
  }
})

test('no one but the panel changes anything', () => {
  for (const c of collections) {
    for (const op of ['create', 'update', 'delete'] as const) {
      if (op === 'create' && PUBLIC_FORMS.has(c.slug)) continue
      assert.ok(!rule(c.access?.[op])(stranger), `stranger may ${op} ${name(c)}`)
      assert.ok(!rule(c.access?.[op])(anonymous), `anyone may ${op} ${name(c)}`)
    }
    if (c.versions) {
      assert.ok(!rule(c.access?.readVersions)(anonymous), `anyone may read ${name(c)} versions`)
    }
  }
  for (const g of globals) {
    assert.ok(!rule(g.access?.update)(stranger), `stranger may update ${name(g)}`)
    if (g.versions) {
      assert.ok(!rule(g.access?.readVersions)(anonymous), `anyone may read ${name(g)} versions`)
    }
  }
})

test('contact messages: nobody creates them through REST or the panel — only the form', () => {
  const messages = collections.find((c) => c.slug === 'messages')
  assert.ok(messages, 'messages is registered')
  for (const who of [admin, stranger, anonymous]) {
    assert.equal(rule(messages.access?.create)(who), false, 'messages.create is open')
  }
})

test('personal data is readable by the panel only', () => {
  for (const c of collections.filter((c) => PRIVATE.has(c.slug))) {
    assert.ok(!rule(c.access?.read)(stranger), `stranger may read ${name(c)}`)
    assert.ok(!rule(c.access?.read)(anonymous), `anyone may read ${name(c)}`)
  }
})

test('the contract settings (the signature) are read by the panel only', () => {
  const contract = globals.find((g) => g.slug === 'contract-config')
  assert.ok(contract, 'contract-config is registered')
  assert.ok(!rule(contract.access?.read)(anonymous), 'anyone may read the signature setting')
  assert.ok(!rule(contract.access?.read)(stranger), 'stranger may read the signature setting')
})

test('nothing public hands drafts to visitors', () => {
  for (const c of collections) {
    const versioned = typeof c.versions === 'object' && c.versions?.drafts
    if (!versioned) continue
    assert.notEqual(rule(c.access?.read)(anonymous), true, `anyone may read ${name(c)} drafts`)
  }
})

/**
 * Collections only the site's own code may ADD to — the panel reads, edits
 * and deletes them, but its "Utwórz nowy" is off on purpose:
 * - `messages` — a message "from" Agata would email Agata and store a
 *   clause nobody ticked (rule 44).
 */
const SERVER_CREATES_ONLY = new Set(['messages'])

test('the panel keeps full access everywhere', () => {
  for (const c of collections) {
    for (const op of ['create', 'read', 'update', 'delete'] as const) {
      if (op === 'create' && SERVER_CREATES_ONLY.has(c.slug)) continue
      assert.equal(rule(c.access?.[op])(admin), true, `admin denied ${op} on ${name(c)}`)
    }
  }
  for (const g of globals) {
    assert.equal(rule(g.access?.update)(admin), true, `admin denied update on ${name(g)}`)
  }
})
