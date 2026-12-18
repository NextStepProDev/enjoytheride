import assert from 'node:assert/strict'
import { test } from 'node:test'

import { HONEYPOT_FIELD, issueFormStamp, judgeForm, STAMP_FIELD } from '@/lib/formGuard'

const SECRET = 'test-secret'
const T0 = 1_800_000_000_000

function judge(fields: Record<string, string>, now = T0 + 20_000) {
  return judgeForm((name) => fields[name], SECRET, now)
}

test('a person: an empty honeypot and a stamp at least three seconds old', () => {
  const stamp = issueFormStamp(SECRET, T0)
  assert.equal(judge({ [STAMP_FIELD]: stamp, [HONEYPOT_FIELD]: '' }), 'person')
  assert.equal(judge({ [STAMP_FIELD]: stamp }, T0 + 3_000), 'person')
})

test('bots: the honeypot filled, too fast, no stamp, a forged stamp', () => {
  const stamp = issueFormStamp(SECRET, T0)
  assert.equal(judge({ [STAMP_FIELD]: stamp, [HONEYPOT_FIELD]: 'http://spam' }), 'honeypot')
  assert.equal(judge({ [STAMP_FIELD]: stamp }, T0 + 1_500), 'tooFast')
  assert.equal(judge({}), 'badStamp')
  assert.equal(judge({ [STAMP_FIELD]: issueFormStamp('other', T0) }), 'badStamp')
  // An older time with the old signature: the signature covers the time.
  assert.equal(judge({ [STAMP_FIELD]: `${T0 - 60_000}.${stamp.split('.')[1]}` }), 'badStamp')
  // OUR signature on a future time: the server's clock stepped back, not a
  // forgery — asked to send again, never dropped in silence.
  assert.equal(judge({ [STAMP_FIELD]: issueFormStamp(SECRET, T0 + 60_000) }), 'tooFast')
})
