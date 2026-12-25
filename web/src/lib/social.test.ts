import assert from 'node:assert/strict'
import { test } from 'node:test'

import { profileHandle, validateProfileUrl } from '@/lib/social'

test('social: the panel takes a full address or nothing', () => {
  for (const ok of [null, undefined, '', '  ', 'https://www.facebook.com/etr', 'http://fb.com/x']) {
    assert.equal(validateProfileUrl(ok), true, String(ok))
  }
  for (const bad of ['facebook.com/etr', 'www.instagram.com/etr', '@etr', 'javascript:alert(1)']) {
    assert.match(String(validateProfileUrl(bad)), /https:\/\//, bad)
  }
})

test('social: the profile name comes from the link, without tracking or slashes', () => {
  assert.equal(
    profileHandle(
      'https://www.instagram.com/enjoy.the.ride.with.agi/?utm_source=ig_web_button_share_sheet',
    ),
    '@enjoy.the.ride.with.agi',
  )
  assert.equal(
    profileHandle('https://instagram.com/enjoy.the.ride.with.agi'),
    '@enjoy.the.ride.with.agi',
  )
  assert.equal(profileHandle('https://www.facebook.com/EnjoyTheRide.Agi/'), '@EnjoyTheRide.Agi')
})

test('social: a link with no plain name shows the network alone', () => {
  for (const url of [
    'https://www.facebook.com/profile.php?id=100012345678901',
    'https://www.facebook.com/people/Agata/100012345678901/',
    'https://www.instagram.com/',
    'https://www.instagram.com/p/C0deXyZ/',
    'https://www.instagram.com/reel/C0deXyZ/',
    'https://www.facebook.com/groups/rowerowe/',
    'https://www.facebook.com/share/1Abc/',
  ]) {
    assert.equal(profileHandle(url), null, url)
  }
})
