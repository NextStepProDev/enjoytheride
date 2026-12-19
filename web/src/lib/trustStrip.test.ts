import assert from 'node:assert/strict'
import { test } from 'node:test'

import { trustItems } from '@/lib/trustStrip'

const full = {
  email: 'a@example.invalid',
  phone: '+48 500 000 000',
  company: { name: 'Firma', tourismRegister: '123/2027' },
}

test('trust strip: everything filled in — all four, in order', () => {
  assert.deepEqual(trustItems(full, true), ['register', 'guarantee', 'company', 'contact'])
})

test('trust strip: without the register and the guarantee it is not shown at all', () => {
  assert.deepEqual(
    trustItems({ ...full, company: { name: 'Firma', tourismRegister: '  ' } }, false),
    [],
  )
  assert.deepEqual(trustItems({}, false), [])
})

test('trust strip: either the register or the guarantee is enough; empty items stay out', () => {
  assert.deepEqual(trustItems({ company: { tourismRegister: '1/2027' } }, false), ['register'])
  assert.deepEqual(trustItems({ phone: '+48 500' }, true), ['guarantee', 'contact'])
})
