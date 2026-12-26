import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

import {
  AT_HEADING,
  FULL_GROUND,
  groundFor,
  INK,
  inkFor,
  LIGHT_GROUND,
  PLACE,
  type Raster,
} from './heroInk'

const css = readFileSync(join(process.cwd(), 'src/app/(frontend)/globals.css'), 'utf8')
type Colour = [number, number, number]
const token = (name: string): Colour => {
  const hex = new RegExp(`--color-${name}:\\s*#([0-9a-f]{6})`, 'i').exec(css)![1]!
  return [0, 2, 4].map((at) => parseInt(hex.slice(at, at + 2), 16)) as Colour
}

const luminance = (colour: Colour) => {
  const [r, g, b] = colour.map((value) => {
    const c = value / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }) as Colour
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
/** The first screen's small text on a colour of the photo, with the ink over it. */
const reads = (photo: Colour, ink: number) => {
  const behind = photo.map(
    (value, i) => value * (1 - ink) + [INK.r, INK.g, INK.b][i]! * ink,
  ) as Colour
  return (luminance(token('on-ink')) + 0.05) / (luminance(behind) + 0.05)
}

const picture = (width: number, height: number, at: (x: number, y: number) => Colour): Raster => ({
  width,
  height,
  data: Uint8Array.from(
    Array.from({ length: width * height }, (_, i) => at(i % width, Math.floor(i / width))).flat(),
  ),
})
const plain = (grey: number) => picture(40, 40, () => [grey, grey, grey])
const shares = (photo: Raster) => Array.from(inkFor(photo).data, (byte) => byte / 255)

// Agata, 25.12.2026: with the site's navy `ink` her photo turned blue.
test('ink: it is `shade`, with no hue of its own', () => {
  assert.deepEqual([INK.r, INK.g, INK.b], token('shade'))
  assert.ok(INK.r === INK.g && INK.g === INK.b)
})

test('ink: a white photo gets the most, a dark one hardly any', () => {
  const [white, road, wood] = [255, 125, 60].map((grey) => Math.max(...shares(plain(grey))))
  assert.ok(white! > 0.6 && white! < 0.72, `white: ${white}`)
  assert.ok(road! < 0.3 && road! >= wood!, `a road: ${road}`)
  assert.ok(wood! > 0.05 && wood! < 0.15, `a wood: ${wood}`)
})

test('ink: text reads in every place of any photo', () => {
  // A small generator, so a failure repeats itself.
  let seed = 11
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const any = (): Colour => [random() * 255, random() * 255, random() * 255]
  const photos = [
    picture(90, 60, any), // noise: a bright pixel beside a dark one
    picture(90, 61, (x) => (x % 23 ? [30, 40, 30] : [255, 255, 255])), // thin white lines
    picture(61, 90, (x, y) => [x * 4, y * 2.8, 255 - x * 4]), // clear colours
    picture(90, 60, (x, y) => (((x >> 3) + (y >> 3)) % 2 ? [250, 250, 240] : [10, 10, 10])),
    picture(3, 2, () => [255, 220, 0]), // smaller than one place
  ]
  for (const [which, photo] of photos.entries()) {
    const ink = inkFor(photo)
    assert.equal(ink.data.length, ink.width * ink.height)
    for (let y = 0; y < photo.height; y += 1) {
      for (let x = 0; x < photo.width; x += 1) {
        const at = (y * photo.width + x) * 3
        const colour = Array.from(photo.data.slice(at, at + 3)) as Colour
        const place = Math.floor(y / PLACE) * ink.width + Math.floor(x / PLACE)
        const ratio = reads(colour, ink.data[place]! / 255)
        assert.ok(ratio >= 4.5, `photo ${which}, ${x}×${y}, ${colour}: ${ratio.toFixed(2)}:1`)
      }
    }
  }
})

test('ink: a bright sky does not darken the wood under it', () => {
  // One ink for the whole photo did, and made it look like dusk.
  const photo = picture(120, 120, (_, y) => (y < 60 ? [225, 235, 245] : [60, 70, 50]))
  const { width, height, data } = inkFor(photo)
  const row = (at: number) => data[at * width + Math.floor(width / 2)]! / 255
  assert.ok(row(2) > 0.55, `the sky: ${row(2)}`)
  assert.ok(row(height - 3) < 0.25, `the wood: ${row(height - 3)}`)
})

test('ground: as light as the photo lets it be, the full one on white', () => {
  assert.equal(groundFor(plain(255)), FULL_GROUND)
  for (const grey of [0, 60, 125, 175]) assert.equal(groundFor(plain(grey)), LIGHT_GROUND)
  const [pale, paler] = [groundFor(plain(220)), groundFor(plain(235))]
  assert.ok(LIGHT_GROUND < pale && pale < paler && paler < FULL_GROUND, `${pale}, ${paler}`)
  assert.equal(groundFor(picture(3, 2, () => [255, 255, 255])), FULL_GROUND, 'a tiny photo')
})

test('ground: the sky words and the small text hold on a plain photo of any grey', () => {
  const [sky, small] = [luminance(token('accent-light')), luminance(token('on-ink'))]
  for (let grey = 0; grey <= 255; grey += 1) {
    const ink = (groundFor(plain(grey)) / 100) * AT_HEADING
    const behind = luminance([0, 1, 2].map(() => grey * (1 - ink) + INK.r * ink) as Colour) + 0.05
    assert.ok((sky + 0.05) / behind >= 3, `sky words on ${grey}`)
    assert.ok((small + 0.05) / behind >= 4.5, `small text on ${grey}`)
  }
})

test('ground: a bright sky or a line on the road does not count, a white patch does', () => {
  const on = (white: (x: number, y: number) => boolean) =>
    groundFor(picture(180, 120, (x, y) => (white(x, y) ? [255, 255, 255] : [70, 70, 70])))
  assert.equal(
    on((_, y) => y < 28),
    LIGHT_GROUND,
  ) // the sky, above the text
  assert.equal(
    on((_, y) => y === 90),
    LIGHT_GROUND,
  )
  assert.equal(
    on((x, y) => x < 80 && y > 75 && y < 105),
    FULL_GROUND,
  )
})

test('ground: a tall photo framed at its top puts the text on the sky', () => {
  // A wide window then shows only the upper part: the words stand above its third.
  const photo = picture(90, 120, (_, y) => (y < 40 ? [255, 255, 255] : [70, 70, 70]))
  assert.equal(groundFor(photo, 0), FULL_GROUND)
  assert.equal(groundFor(photo, 100), LIGHT_GROUND)
})

test('ground: a few pale stones do not make a light patch', () => {
  // One place in six white: counted like the ink, by the lightest, it was a white wall.
  const stones = picture(180, 120, (x, y) =>
    x % 12 < 4 && y % 8 < 4 ? [255, 255, 255] : [110, 110, 110],
  )
  assert.equal(groundFor(stones), LIGHT_GROUND)
})
