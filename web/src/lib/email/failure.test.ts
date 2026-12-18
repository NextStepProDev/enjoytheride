import assert from 'node:assert/strict'
import { test } from 'node:test'

import { classifySendError, emailFailureReason } from '@/lib/email/failure'

test('a failed send is told apart: the daily limit, a bad address, no connection', () => {
  const refused = (status: number, body = '') =>
    new Error(`Brevo refused the email: ${status} ${body}`)
  assert.equal(classifySendError(refused(402, '{"message":"not enough credits"}')), 'limit')
  assert.equal(classifySendError(refused(429)), 'limit')
  assert.equal(classifySendError(refused(400, '{"message":"daily sending limit"}')), 'limit')
  assert.equal(classifySendError(refused(400, '{"message":"email is not valid"}')), 'recipient')
  assert.equal(classifySendError(refused(503)), 'connection')
  assert.equal(classifySendError(new Error('fetch failed')), 'connection')
  assert.match(emailFailureReason(refused(402)), /dzienny limit.*jutro/)
})
