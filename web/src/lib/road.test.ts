import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import { generator } from '@/lib/handStroke'
import {
  CLEARANCE,
  cut,
  homeRoad,
  LANE,
  pace,
  paceAt,
  PACE_STEP,
  pass,
  positionAt,
  programmeRoad,
  rideAlong,
  type Point,
  type RoadPage,
} from '@/lib/road'

/** A home page component's own code: its marks and classes are what is tested. */
const source = (file: string) =>
  readFileSync(new URL(`../components/pages/${file}`, import.meta.url), 'utf8')

/** The home page `width` px wide — the window without its scrollbar —, `sections` long. */
function page(
  width: number,
  sections = 4,
  start: number | null = 760,
  gap = width >= 640 ? 260 : 220,
): RoadPage {
  const margin = width >= 1280 ? Math.max(48, (width - 1184) / 2) : width >= 640 ? 32 : 20
  const [tall, first] = [width >= 640 ? 560 : 900, margin >= LANE ? 80 : 140]
  const blocks = Array.from({ length: sections }, (_, i) => {
    const top = 900 + first + i * (tall + gap)
    return { top, bottom: top + tall }
  })
  const bottom = blocks.length > 0 ? blocks[blocks.length - 1]!.bottom : 900
  // The third section is the dark band; its edges cut the gaps around it.
  const band = blocks[2] ? [blocks[2].top - 180, blocks[2].bottom + 80] : []
  return {
    width,
    left: margin,
    right: width - margin,
    start,
    hero: 900,
    blocks,
    edges: [900, ...band],
    finish: bottom + 80,
  }
}

const WIDTHS = [320, 360, 390, 768, 1024, 1209, 1280, 1343, 1344, 1366, 1440, 1512, 1920, 2560]
const all = (pieces: Point[][]) => pieces.flat()

test('road: the same page always gets the same road', () => {
  assert.deepEqual(homeRoad(page(1440)), homeRoad(page(1440)))
})

test('road: never closer to a section than its clearance, at any width and length', () => {
  for (const width of WIDTHS) {
    for (const sections of [1, 2, 3, 4]) {
      for (const seed of [21, 1, 2, 3, 4, 5, 6, 7, 561, 656]) {
        const layout = page(width, sections)
        for (const [x, y] of all(homeRoad(layout, seed))) {
          for (const { top, bottom } of layout.blocks) {
            const dx = Math.max(layout.left - x, 0, x - layout.right)
            const dy = Math.max(top - y, 0, y - bottom)
            const gap = Math.hypot(dx, dy)
            assert.ok(gap >= CLEARANCE, `${width}px, seed ${seed}: ${gap} px at ${x},${y}`)
          }
        }
      }
    }
  }
})

test('road: starts on the rule above the dates and ends on the rule above the footer', () => {
  for (const width of WIDTHS) {
    const layout = page(width)
    const points = all(homeRoad(layout))
    assert.deepEqual(points[0], [layout.left, layout.start])
    const end = points[points.length - 1]!
    assert.ok(Math.abs(end[1] - layout.finish) < 1, `${width}: ends at ${end[1]}`)
    assert.ok(end[0] > layout.left && end[0] < layout.right, `${width}: ends off the page`)
  }
})

// Mateusz's screenshot, 23.12.2026: the road bent some 20 px before the end of
// the rule, whose last bit stuck out beside it. The road is 2.4 px thick and
// the rule 1 px: up to 0.7 px off its middle the road still covers it.
test('road: covers the rule above the dates to its very end, and bends only there', () => {
  for (const width of WIDTHS) {
    const layout = page(width)
    const points = all(homeRoad(layout))
    const [x] = points.find(([, y]) => Math.abs(y - layout.start!) > 0.7)!
    assert.ok(x >= layout.right, `${width}: off the rule ${Math.round(layout.right - x)} px early`)
    assert.ok(x < layout.right + 30, `${width}: ${Math.round(x - layout.right)} px past its end`)
  }
})

test('road: a road, not a wave: it turns back many times between two sections', () => {
  for (const width of WIDTHS) {
    const layout = page(width)
    const [above, below] = [layout.blocks[0]!, layout.blocks[1]!]
    const gap = all(homeRoad(layout)).filter(([, y]) => y > above.bottom && y < below.top)
    let turns = 0
    let way = 0
    for (let i = 4; i < gap.length; i += 4) {
      const step = Math.sign(Math.round(gap[i]![0] - gap[i - 4]![0]))
      if (step !== 0 && way !== 0 && step !== way) turns += 1
      if (step !== 0) way = step
    }
    assert.ok(turns >= 4, `${width}: only ${turns} hairpins`)
  }
})

/** The least distance between two stretches of a line that are over 40 px apart along it. */
function closest(points: readonly Point[]): number {
  const { at } = rideAlong([points])
  let least = Infinity
  for (let i = 0; i < points.length; i += 1) {
    for (let j = i + 1; j < points.length; j += 1) {
      if (at[j]! - at[i]! < 40) continue
      const gap = Math.hypot(points[i]![0] - points[j]![0], points[i]![1] - points[j]![1])
      if (gap < least) least = gap
      // The next points are at most a step (about 3 px) away each.
      else if (gap > 40) j += Math.floor((gap - 40) / 3.2)
    }
  }
  return least
}

test('road: never touches itself, not even where a gap is too low for hairpins', () => {
  for (const width of WIDTHS) {
    for (const gap of [undefined, 160, 130, 90, 60]) {
      for (const piece of homeRoad(page(width, 4, 760, gap))) {
        const least = closest(piece)
        assert.ok(least > 8, `${width}px, gap ${gap}: ${least} px`)
      }
    }
  }
})

test('pass: always real numbers in their right order, wherever the edge falls', () => {
  for (const room of [20, 40, 60, 100, 200]) {
    for (const edge of [undefined, 1, room * 0.3, room / 2, room - 1]) {
      const knots = pass(generator(1), {
        from: 1200,
        to: 200,
        top: 0,
        bottom: room,
        spacing: 32,
        radius: 7,
        edge,
      })
      const middles = knots
        .filter((_, i) => i % 2 === 0)
        .map(([, y], i) => (y + knots[i * 2 + 1]![1]) / 2)
      assert.ok(middles.every(Number.isFinite), `room ${room}, edge ${edge}: ${middles}`)
      assert.deepEqual(
        middles,
        middles.toSorted((a, b) => a - b),
      )
      if (edge !== undefined && middles.length > 0) {
        assert.ok(
          middles.some((y) => Math.abs(y - edge) < 1e-6),
          `room ${room}: none on ${edge}`,
        )
      }
    }
  }
})

// The classes say from which WINDOW the first section has no room above it for
// the hairpins; the road counts with the PAGE, narrower by a scrollbar (17 px on
// Windows). At 1366 px, a common laptop, the two disagreed.
test('road: runs in the margin wherever the first section leaves no gap above it', () => {
  const [, value, unit] = /ROAD_FIRST_GAP =[^\n]*min-\[([\d.]+)(rem|px)\]/.exec(
    source('HomeSections.tsx'),
  )!
  const from = Number(value) * (unit === 'rem' ? 16 : 1)
  assert.ok(from <= 1366, `only from ${from} px`)
  for (const scrollbar of [0, 15, 17, 20]) {
    const road = homeRoad(page(from - scrollbar))
    assert.equal(road.length, 1, `window ${from}, scrollbar ${scrollbar}: ${road.length} pieces`)
  }
})

test('road: every section of the home page says that the road goes around it', () => {
  const sections = ['HomePage.tsx', 'HomeSections.tsx'].flatMap(
    // With the frame inside it: a dark band is one mark, the text in it another.
    (file) => source(file).match(/<section[^>]*>(\s*<div[^>]*>)?/g) ?? [],
  )
  const below = sections.filter((tag) => !tag.includes('data-under-header'))
  assert.equal(sections.length - below.length, 1, 'the first screen')
  assert.ok(below.length >= 5, `only ${below.length} sections found`)
  for (const tag of below) assert.match(tag, /data-road="(past|finish)"/, tag)
})

test('road: shorter with fewer sections, none on an empty page', () => {
  const length = (sections: number) => rideAlong(homeRoad(page(1440, sections))).total
  assert.ok(length(1) < length(2) && length(2) < length(4))
  assert.deepEqual(homeRoad(page(1440, 0)), [])
})

test('road: without the dates it comes in from the edge of the screen', () => {
  for (const width of WIDTHS) {
    const [first] = all(homeRoad(page(width, 2, null)))
    assert.ok(first![0] > width, `${width}: starts at ${first![0]}`)
  }
})

test('pace: from nothing at the top to the whole road at the bottom, never back', () => {
  for (const width of WIDTHS) {
    const layout = page(width)
    const ride = rideAlong(homeRoad(layout))
    const height = layout.finish + 900
    for (const view of [640, 844, 900, 1300]) {
      const scroll = Math.max(0, height - view)
      const table = pace(ride, { view, scroll })
      assert.equal(table[0], 0)
      assert.ok(Math.abs(table[table.length - 1]! - ride.total) < 0.01)
      table.forEach((value, i) => assert.ok(i === 0 || value >= table[i - 1]! - 1e-6))
    }
  }
})

test('pace: the rider stays in the window all the way', () => {
  for (const width of [390, 1440, 1920]) {
    const layout = page(width)
    const ride = rideAlong(homeRoad(layout))
    const view = 900
    const table = pace(ride, { view, scroll: layout.finish + 900 - view })
    for (let scroll = 0; scroll < layout.finish - view * 0.5; scroll += PACE_STEP) {
      const [x, y] = positionAt(ride, paceAt(table, scroll))
      // Off the screen beside a section, on a phone: nothing to see there.
      if (x < 0 || x > width) continue
      const at = (y - scroll) / view
      assert.ok(at > 0.1 && at < 0.98, `${width}: at ${at} of the window, scroll ${scroll}`)
    }
  }
})

// The one road that moves (24.12.2026): the home page's stands still.
test('pace: beside a programme the rider keeps to the middle of the window, never back', () => {
  const random = generator(7)
  for (let i = 0; i < 200; i += 1) {
    const [width, view] = [i % 2 ? 72 : 160, [600, 844, 900, 1300][i % 4]!]
    // Where on the page the programme starts, and how much stands below it.
    const [above, below] = [600 + random() * 2400, 500 + random() * 2600]
    let bottom = above
    const days = Array.from({ length: 1 + Math.floor(random() * 12) }, () => {
      const climb = random() < 0.25 ? 0 : random() * 4500
      const top = bottom
      bottom += 124 + Math.min(climb, 3000) / 26 + random() * (random() < 0.5 ? 1800 : 100)
      return { top, bottom, climb }
    })
    const ride = rideAlong([programmeRoad(width, days)])
    const scrolls = bottom + below - view
    const table = pace(ride, { view, scroll: Math.max(0, scrolls) })
    const which = `${width} px, window ${view}, ${days.length} days from ${Math.round(above)}`
    assert.ok(Math.abs(table[table.length - 1]! - ride.total) < 0.01, `not all of it, ${which}`)
    table.forEach((v, j) => assert.ok(j === 0 || v >= table[j - 1]! - 1e-6, `back, ${which}`))
    for (let scroll = 0; scroll <= scrolls; scroll += PACE_STEP) {
      const middle = scroll + view / 2
      if (middle < above || middle > bottom) continue
      const at = (positionAt(ride, paceAt(table, scroll))[1] - scroll) / view
      assert.ok(at > 0.3 && at < 0.85, `at ${at} of the window, scroll ${scroll}, ${which}`)
    }
  }
})

test('pace: a page too short to scroll shows the whole road', () => {
  const ride = rideAlong(homeRoad(page(1440, 1)))
  assert.equal(paceAt(pace(ride, { view: 4000, scroll: 0 }), 0), ride.total)
})

test('strips: together they are the whole road, each short enough to repaint', () => {
  const layout = page(1440)
  const ride = rideAlong(homeRoad(layout))
  const { strips } = cut(ride, { top: 0, bottom: layout.finish + 900, dark: false })
  const sum = strips.reduce((total, strip) => total + strip.length, 0)
  assert.ok(Math.abs(sum - ride.total) < 0.01)
  assert.ok(strips.every((strip) => strip.length > 0 && strip.length < 430))
})

/** The longest way down on which the road never turns to the other side. */
function longestSlant(points: readonly Point[]): number {
  let [longest, way, from] = [0, 0, points[0]![1]]
  points.slice(1).forEach(([x, y], i) => {
    const turn = Math.sign(x - points[i]![0])
    if (turn !== 0 && turn !== way) [way, from] = [turn, y]
    longest = Math.max(longest, y - from)
  })
  return longest
}

// Agata writes as much as she likes: a day of 1200 letters is over 1000 px tall
// on a phone, and its few hairpins stretched into slants of 850 px. And a row of
// short easy days: a bend drifting along with the road never turned, 360 px.
test('programme: winds, keeps apart and stays in its column, however long the days', () => {
  const random = generator(24)
  for (let i = 0; i < 400; i += 1) {
    const width = i % 3 === 0 ? 72 : i % 3 === 1 ? 160 : 60 + random() * 140
    const easy = i % 2 === 0
    let bottom = 0
    const days = Array.from({ length: 1 + Math.floor(random() * 10) }, () => {
      const climb = random() < 0.25 ? 0 : random() * (easy ? 700 : 4500)
      const text = easy ? random() * 136 : random() < 0.5 ? random() * 2000 : 0
      const top = bottom
      bottom += 124 + Math.min(climb, 3000) / 26 + text
      return { top, bottom, climb }
    })
    const points = programmeRoad(width, days)
    const which = `${Math.round(width)} px: ${days.map((day) => `${Math.round(day.bottom - day.top)}/${Math.round(day.climb)}`)}`
    assert.ok(
      points.every(([x, y]) => x >= 0 && x <= width && y >= 0 && y <= bottom),
      which,
    )
    assert.ok(closest(points) > 7.5, `touches itself, ${which}`)
    const slant = longestSlant(points)
    assert.ok(slant < 280, `${Math.round(slant)} px without a bend, ${which}`)
  }
})

test('programme: more climbing, more road; it stays in its column', () => {
  const day = (climb: number, bottom = 240) => [{ top: 0, bottom, climb }]
  for (const bottom of [240, 700, 1600]) {
    const length = (climb: number) => rideAlong([programmeRoad(160, day(climb, bottom))]).total
    assert.ok(length(0) < length(900) && length(900) < length(2100), `${bottom} px`)
  }
  for (const width of [72, 160]) {
    for (const climb of [0, 200, 600, 1500, 3100, 9000]) {
      for (const [x, y] of programmeRoad(width, day(climb))) {
        assert.ok(x >= 0 && x <= width, `${climb} m: x ${x} of ${width}`)
        assert.ok(y >= 0 && y <= 240, `${climb} m: y ${y}`)
      }
    }
  }
})
