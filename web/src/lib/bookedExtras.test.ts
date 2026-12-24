import test from 'node:test'
import assert from 'node:assert/strict'

import { participantExtras, polishExtras, withCurrentLabels } from '@/lib/bookedExtras'

const plain = (lines: string[]) => lines.map((line) => line.replace(/\u00A0/g, ' '))
const bike = { id: 'a', name: 'Rower', option: 'Duży', price: 600, label: 'Bike: Large' }
const pickUp = { id: 'b', name: 'Odbiór', option: null, price: 0, label: null }

test('Agata reads the extras in Polish, the participant in their language', () => {
  assert.deepEqual(plain(polishExtras([bike, pickUp])), [
    'Rower: Duży — 600 zł',
    'Odbiór — bez dopłaty',
  ])
  assert.deepEqual(plain(participantExtras('en', [bike, pickUp])), [
    'Bike: Large — PLN 600',
    // Added in the panel: only its Polish name is known.
    'Odbiór — no extra charge',
  ])
  assert.deepEqual(polishExtras(null), [])
})

test('an extra changed in the panel loses the words the participant once read', () => {
  const labels = (rows: (typeof bike)[]) => withCurrentLabels(rows, [bike]).map((r) => r.label)
  assert.deepEqual(labels([bike]), ['Bike: Large'])
  assert.deepEqual(labels([{ ...bike, price: 500 }]), ['Bike: Large'], 'the price is not in it')
  assert.deepEqual(labels([{ ...bike, option: 'Mały' }]), [null])
  assert.deepEqual(labels([{ ...bike, name: 'E-bike' }]), [null])
  assert.deepEqual(labels([{ ...bike, id: 'copy' }]), [null], 'a duplicated row')
})
