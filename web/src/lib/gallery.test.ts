import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  focusTrapTarget,
  formatPhotoCount,
  neighbours,
  openPhotoId,
  photoHref,
  swipeDirection,
  tileDomId,
} from '@/lib/gallery'

test('gallery: neighbours wrap round both ends', () => {
  assert.deepEqual(neighbours([1, 2, 3], 2), { previousId: 1, nextId: 3 })
  assert.deepEqual(neighbours([1, 2, 3], 1), { previousId: 3, nextId: 2 })
  assert.deepEqual(neighbours([1, 2, 3], 3), { previousId: 2, nextId: 1 })
})

test('gallery: a stale id or a single photo has no neighbours', () => {
  assert.deepEqual(neighbours([1, 2, 3], 9), { previousId: null, nextId: null })
  assert.deepEqual(neighbours([5], 5), { previousId: null, nextId: null })
  assert.deepEqual(neighbours([], 1), { previousId: null, nextId: null })
})

test('gallery: the parameter opens only a photo that is on the page', () => {
  assert.equal(openPhotoId('2', [1, 2, 3]), 2)
  assert.equal(openPhotoId('9', [1, 2, 3]), null, 'deleted since the link was saved')
  for (const raw of [undefined, '', 'abc', '2.5', '-2', '2abc', ' 2', '1e1']) {
    assert.equal(openPhotoId(raw, [1, 2, 10]), null, JSON.stringify(raw))
  }
  assert.equal(openPhotoId(['1', '2'], [1, 2]), null, 'a repeated parameter')
})

test('gallery: the address names the photo in the page language', () => {
  assert.equal(photoHref('/galeria', 'pl', 12), '/galeria?zdjecie=12')
  assert.equal(photoHref('/en/gallery', 'en', 12), '/en/gallery?photo=12')
  assert.equal(tileDomId(12), 'photo-12')
})

test('gallery: Tab stays inside the enlargement', () => {
  // Forward: only the last link wraps to the first.
  assert.equal(focusTrapTarget(false, 'last'), 'first')
  assert.equal(focusTrapTarget(false, 'first'), null)
  assert.equal(focusTrapTarget(false, 'middle'), null)
  assert.equal(focusTrapTarget(false, 'container'), null)
  // Backward: the first link AND the dialog itself wrap to the last.
  assert.equal(focusTrapTarget(true, 'first'), 'last')
  assert.equal(focusTrapTarget(true, 'container'), 'last')
  assert.equal(focusTrapTarget(true, 'middle'), null)
  assert.equal(focusTrapTarget(true, 'last'), null)
  // One link: both ways come back to it.
  assert.equal(focusTrapTarget(false, 'only'), 'first')
  assert.equal(focusTrapTarget(true, 'only'), 'first')
})

test('gallery: a sideways swipe pages, a short or vertical one does not', () => {
  assert.equal(swipeDirection(-80, 10), 'next')
  assert.equal(swipeDirection(80, -10), 'previous')
  assert.equal(swipeDirection(-30, 0), null, 'too short')
  assert.equal(swipeDirection(-80, 120), null, 'scrolling')
  assert.equal(swipeDirection(60, 60), null, 'diagonal')
})

test('gallery: the photo count in both languages', () => {
  const pl = [1, 2, 4, 5, 12, 14, 21, 22, 24, 25, 112, 122].map((n) => formatPhotoCount('pl', n))
  assert.deepEqual(pl, [
    '1 zdjęcie',
    '2 zdjęcia',
    '4 zdjęcia',
    '5 zdjęć',
    '12 zdjęć',
    '14 zdjęć',
    '21 zdjęć',
    '22 zdjęcia',
    '24 zdjęcia',
    '25 zdjęć',
    '112 zdjęć',
    '122 zdjęcia',
  ])
  assert.equal(formatPhotoCount('en', 1), '1 photo')
  assert.equal(formatPhotoCount('en', 14), '14 photos')
})
