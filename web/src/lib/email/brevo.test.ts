import test from 'node:test'
import assert from 'node:assert/strict'

import type { SendEmailOptions } from 'payload'

import { sameDomain, toBrevoAddresses, toBrevoBody } from '@/lib/email/brevo'

const sender = { email: 'zapisy@enjoytheride.example', name: 'Enjoy the Ride' }
const send = (message: Record<string, unknown>) =>
  toBrevoBody(message as SendEmailOptions, sender, 'https://enjoytheride.example/maile')

test('addresses: plain, named, quoted with a comma, and lists', () => {
  assert.deepEqual(toBrevoAddresses('a@x.pl'), [{ email: 'a@x.pl' }])
  assert.deepEqual(toBrevoAddresses('Anna <a@x.pl>'), [{ email: 'a@x.pl', name: 'Anna' }])
  assert.deepEqual(toBrevoAddresses('"Nowak, Anna" <a@x.pl>, b@x.pl'), [
    { email: 'a@x.pl', name: 'Nowak, Anna' },
    { email: 'b@x.pl' },
  ])
  assert.deepEqual(toBrevoAddresses(null), [])
})

test('a sender off the authenticated domain is replaced, its name kept', () => {
  const body = send({ to: 'a@x.pl', from: 'Payload <info@payloadcms.com>', subject: 's' })
  assert.deepEqual(body.sender, { email: sender.email, name: 'Payload' })
  assert.equal(sameDomain('biuro@enjoytheride.example', sender.email), true)
  assert.equal(sameDomain('biuro@gmail.com', sender.email), false)
})

test('every recipient is marked as not consenting to tracking', () => {
  const body = send({ to: 'a@x.pl', bcc: 'b@x.pl', subject: 's' })
  assert.equal(body.to[0].contactPixelTrackingConsent, false)
  assert.equal(body.bcc?.[0].contactPixelTrackingConsent, false)
})

test('our own List-Unsubscribe replaces the one Brevo would add', () => {
  const body = send({ to: 'a@x.pl', subject: 's' })
  assert.equal(body.headers?.['List-Unsubscribe'], '<https://enjoytheride.example/maile>')
})

test('attachments go as base64; an email without a recipient is refused', () => {
  const body = send({
    to: 'a@x.pl',
    subject: 's',
    attachments: [{ filename: 'umowa.pdf', content: Buffer.from('PDF') }],
  })
  assert.deepEqual(body.attachment, [
    { name: 'umowa.pdf', content: Buffer.from('PDF').toString('base64') },
  ])
  assert.throws(() => send({ subject: 's' }), /without a recipient/)
})

test('the newsletter: its own sender on the domain, its own unsubscribe headers kept', () => {
  const body = send({
    to: 'a@x.pl',
    from: { address: 'newsletter@enjoytheride.example', name: 'Enjoy the Ride' },
    subject: 's',
    headers: {
      'List-Unsubscribe': '<https://enjoytheride.example/api/newsletter/unsubscribe?token=t>',
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    },
  })
  assert.deepEqual(body.sender, {
    email: 'newsletter@enjoytheride.example',
    name: 'Enjoy the Ride',
  })
  // Not replaced by the service page: this one really unsubscribes.
  assert.equal(
    body.headers?.['List-Unsubscribe'],
    '<https://enjoytheride.example/api/newsletter/unsubscribe?token=t>',
  )
  assert.equal(body.headers?.['List-Unsubscribe-Post'], 'List-Unsubscribe=One-Click')
})
