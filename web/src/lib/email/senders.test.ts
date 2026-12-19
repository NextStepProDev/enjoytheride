import assert from 'node:assert/strict'
import { test } from 'node:test'

import { contactSender, newsletterSender } from '@/lib/email/senders'

function withEnv(env: Record<string, string | undefined>, check: () => void) {
  const before = Object.fromEntries(Object.keys(env).map((key) => [key, process.env[key]]))
  for (const [key, value] of Object.entries(env)) {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
  try {
    check()
  } finally {
    for (const [key, value] of Object.entries(before)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  }
}

test('senders: kontakt@ and newsletter@ on the domain of EMAIL_FROM, never the bookings address', () => {
  withEnv(
    {
      EMAIL_FROM: 'rezerwacje@enjoy-the-ride.eu',
      EMAIL_FROM_NAME: undefined,
      CONTACT_FROM: undefined,
      NEWSLETTER_FROM: undefined,
    },
    () => {
      assert.deepEqual(contactSender(), {
        address: 'kontakt@enjoy-the-ride.eu',
        name: 'Enjoy the Ride',
      })
      assert.equal(newsletterSender()?.address, 'newsletter@enjoy-the-ride.eu')
    },
  )
})

test('senders: an explicit address wins; without EMAIL_FROM the adapter decides', () => {
  withEnv({ EMAIL_FROM: 'a@b.eu', CONTACT_FROM: ' pytania@b.eu ', NEWSLETTER_FROM: '' }, () => {
    assert.equal(contactSender()?.address, 'pytania@b.eu')
    assert.equal(newsletterSender()?.address, 'newsletter@b.eu')
  })
  withEnv({ EMAIL_FROM: undefined, CONTACT_FROM: undefined, NEWSLETTER_FROM: undefined }, () => {
    assert.equal(contactSender(), undefined)
    assert.equal(newsletterSender(), undefined)
  })
})
