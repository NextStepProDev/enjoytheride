/**
 * The mountain road drawn down the home page (`components/HomeRoad.tsx`) and
 * beside a trip's programme (`components/ProgrammeRoad.tsx`): pure geometry,
 * tested under `node --test`.
 *
 * It is a ROAD, not a wave. Compared with two real ones (Sa Calobra on
 * Mallorca, the road to Masca on Tenerife): the hairpins are very tight — two
 * almost parallel legs and a small round tip —, no two legs are the same
 * length, neighbouring legs bend TOGETHER because they lie on one hillside,
 * and between the series the road only wanders. Nothing repeats evenly.
 *
 * So the road is a list of corners (`Knot`), each with its own radius: calm
 * bends in the page's margins, series of hairpins where the page is empty.
 * The corners are rounded and the whole line is moved by one smooth field,
 * the hillside (`slope`). Everything uneven comes from a seeded generator:
 * the same page always gets the same road.
 */

import { generator } from '@/lib/handStroke'

export type Point = readonly [x: number, y: number]
/** A corner of the road and the radius of its bend, in px. */
export type Knot = readonly [x: number, y: number, radius: number]
type Random = () => number

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))
const distance = (a: Point | Knot, b: Point | Knot) => Math.hypot(b[0] - a[0], b[1] - a[1])

/** The corners → a dense line, every corner rounded with its own radius. */
export function roundCorners(knots: readonly Knot[], step = 2): Point[] {
  const out: Point[] = []
  const line = (a: Point, b: Point) => {
    const n = Math.max(1, Math.round(distance(a, b) / step))
    for (let i = 0; i < n; i += 1) {
      out.push([a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n])
    }
  }
  let from: Point = [knots[0]![0], knots[0]![1]]
  for (let i = 1; i < knots.length - 1; i += 1) {
    const [before, corner, after] = [knots[i - 1]!, knots[i]!, knots[i + 1]!]
    const [la, lb] = [distance(before, corner), distance(corner, after)]
    if (la < 0.01 || lb < 0.01) continue
    const ua: Point = [(before[0] - corner[0]) / la, (before[1] - corner[1]) / la]
    const ub: Point = [(after[0] - corner[0]) / lb, (after[1] - corner[1]) / lb]
    const angle = Math.acos(clamp(ua[0] * ub[0] + ua[1] * ub[1], -1, 1))
    if (Math.PI - angle < 0.02 || angle < 0.001) continue // straight on
    // Where the bend starts on each leg — never past the middle of a leg.
    const half = Math.tan(angle / 2)
    const cut = Math.min(corner[2] / half, la * 0.49, lb * 0.49)
    const radius = cut * half
    const middle: Point = [ua[0] + ub[0], ua[1] + ub[1]]
    const reach = radius / Math.sin(angle / 2) / Math.hypot(middle[0], middle[1])
    const centre: Point = [corner[0] + middle[0] * reach, corner[1] + middle[1] * reach]
    const start: Point = [corner[0] + ua[0] * cut, corner[1] + ua[1] * cut]
    line(from, start)
    const first = Math.atan2(start[1] - centre[1], start[0] - centre[0])
    const sweep = (Math.PI - angle) * (ua[0] * ub[1] - ua[1] * ub[0] > 0 ? -1 : 1)
    const n = Math.max(2, Math.round((Math.abs(sweep) * radius) / Math.min(step, radius / 2)))
    for (let k = 0; k <= n; k += 1) {
      const a = first + (sweep * k) / n
      out.push([centre[0] + Math.cos(a) * radius, centre[1] + Math.sin(a) * radius])
    }
    from = [corner[0] + ub[0] * cut, corner[1] + ub[1] * cut]
  }
  const last = knots[knots.length - 1]!
  line(from, [last[0], last[1]])
  out.push([last[0], last[1]])
  return out
}

/** The same line at an even step along its length. */
export function resample(points: readonly Point[], step: number): Point[] {
  const out: Point[] = [points[0]!]
  let need = step
  for (let i = 1; i < points.length; i += 1) {
    let a = points[i - 1]!
    const b = points[i]!
    let left = distance(a, b)
    while (left >= need) {
      const t = need / left
      a = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
      out.push(a)
      left -= need
      need = step
    }
    need -= left
  }
  const last = points[points.length - 1]!
  if (distance(out[out.length - 1]!, last) > step * 0.3) out.push(last)
  return out
}

/** Softens the change from a straight to a bend (`reach` points each way); the ends stay put. */
export function soften(points: readonly Point[], reach = 2): Point[] {
  return points.map((point, i) => {
    const r = Math.min(reach, i, points.length - 1 - i)
    if (r === 0) return point
    let [x, y, sum] = [0, 0, 0]
    for (let k = -r; k <= r; k += 1) {
      const weight = 1 - Math.abs(k) / (r + 1)
      x += points[i + k]![0] * weight
      y += points[i + k]![1] * weight
      sum += weight
    }
    return [x / sum, y / sum] as const
  })
}

/**
 * The hillside the road lies on: one smooth field that moves every point, so
 * neighbouring legs of a series bend together — unevenness put on each leg
 * by itself made them touch and read as a scribble. Never moves a point by
 * more than `amount` px along either axis, so the caller knows how much room
 * to leave.
 */
export function slope(random: Random, amount: number): (point: Point) => Point {
  const waves = Array.from({ length: 7 }, (_, i) => {
    const large = i < 4
    const length = large ? 210 + random() * 260 : 70 + random() * 70
    const direction = random() * Math.PI * 2
    return {
      kx: (Math.cos(direction) * Math.PI * 2) / length,
      ky: (Math.sin(direction) * Math.PI * 2) / length,
      shift: random() * Math.PI * 2,
      x: (random() - 0.5) * (large ? 1 : 0.24),
      y: (random() - 0.5) * (large ? 1.5 : 0.3),
    }
  })
  return ([x, y]) => {
    let [dx, dy] = [0, 0]
    for (const wave of waves) {
      const value = Math.sin(wave.kx * x + wave.ky * y + wave.shift)
      dx += value * wave.x
      dy += value * wave.y
    }
    return [x + Math.tanh(dx) * amount, y + Math.tanh(dy) * amount] as const
  }
}

/**
 * One hairpin: the road comes along one leg, turns back on a half circle and
 * leaves along the next. Two corners, not one: a single corner between two
 * almost parallel legs is cut far from its tip (`radius / tan`), so the legs
 * never reached where they were sent.
 */
export function hairpin(x: number, y: number, radius: number): Knot[] {
  return [
    [x, y - radius, radius],
    [x, y + radius, radius],
  ]
}

/**
 * The road down a slope, as on the Stelvio: long legs across, stacked close
 * together, each hairpin a little further on than the last pair, so the road
 * gets from `from` to `to` while going back and forth.
 *
 * `edge` is the height where the page's background changes, if it does here:
 * one hairpin is put exactly on it, so the road crosses the edge upright. A
 * leg lying ALONG the edge came out half navy, half sky.
 *
 * No room for even one leg: no hairpins, the road just goes across.
 */
export function pass(
  random: Random,
  {
    from,
    to,
    top,
    bottom,
    spacing,
    radius,
    edge,
  }: {
    from: number
    to: number
    top: number
    bottom: number
    /** The height from one leg to the next, about. */
    spacing: number
    radius: number
    edge?: number
  },
): Knot[] {
  if (bottom - top < spacing) return []
  const pairs = clamp(Math.round((bottom - top) / spacing / 2 + 0.5), 1, 5)
  const count = pairs * 2
  const step = (bottom - top) / (count - 1)
  const uneven = (amount: number) => (random() - 0.5) * 2 * amount
  const heights = Array.from({ length: count }, (_, i) =>
    i === 0 || i === count - 1 ? top + step * i : top + step * i + uneven(step * 0.16),
  )
  if (edge !== undefined && edge > top && edge < bottom) {
    // The nearest hairpin goes on it, the ones above and below move along.
    const near = heights.reduce(
      (best, y, i) => (Math.abs(y - edge) < Math.abs(heights[best]! - edge) ? i : best),
      0,
    )
    const was = heights[near]!
    heights.forEach((y, i) => {
      if (i < near) heights[i] = top + ((y - top) * (edge - top)) / (was - top)
      if (i > near) heights[i] = bottom - ((bottom - y) * (bottom - edge)) / (bottom - was)
    })
    heights[near] = edge
  }
  return heights.flatMap((y, i) => {
    const pair = Math.floor(i / 2) / Math.max(1, pairs - 1)
    // Even ones turn back on the far side, odd ones on the near side.
    const u = i % 2 === 0 ? 0.48 + 0.38 * pair : 0.18 + 0.52 * pair
    return hairpin(from + (to - from) * (u + uneven(0.08)), y, radius * (0.88 + random() * 0.3))
  })
}

/** What the road goes around, in px from the top of `<main>`; measured by `components/HomeRoad.tsx`. */
export interface RoadPage {
  /** The width of the page. */
  width: number
  /** The edges of the frame's content (`PAGE_FRAME`). */
  left: number
  right: number
  /** The rule above the next dates, where the road begins; none without trips. */
  start: number | null
  /** The bottom edge of the first screen. */
  hero: number
  /** The contents the road passes, from the top: the space BETWEEN them is free. */
  blocks: readonly { top: number; bottom: number }[]
  /** The heights where the page's background changes (a dark band's edges). */
  edges: readonly number[]
  /** The rule the road ends on. */
  finish: number
}

/**
 * Margins at least this wide carry the road; narrower ones leave it off the
 * screen. `ROAD_FIRST_GAP` (`components/pages/HomeSections.tsx`) follows it.
 */
export const LANE = 80
/** The widest lane: on a huge screen the road stays beside the content. */
const LANE_MAX = 184
/** How close the road may come to anything it goes around. */
export const CLEARANCE = 14
/** How far the hillside moves the road, at most. */
const SWAY = 9
/** Past the screen's edge: further than the hillside can move the road back (`SWAY`). */
const OFF_SCREEN = 14
/** Picked by eye from a dozen, at laptop, desktop and phone width. */
const SEED = 21

/**
 * The road of one page: a single line where the margins have room for it,
 * one piece per gap between sections where they have not.
 */
export function homeRoad(page: RoadPage, seed = SEED): Point[][] {
  if (page.blocks.length === 0) return []
  const margin = Math.min(page.left, page.width - page.right)
  return margin >= LANE ? [openRoad(page, seed, margin)] : roadOffScreen(page, seed)
}

/**
 * Knots → the finished line. The hillside fades out at the `calm` heights: on
 * the rules the road starts and ends on, and at a background's edge.
 */
function finish(
  knots: readonly Knot[],
  ground: (point: Point) => Point,
  calm: readonly { at: number; reach: number }[],
): Point[] {
  const moved = resample(roundCorners(knots), 3).map((point): Point => {
    const [x, y] = ground(point)
    const share = calm.reduce(
      (least, { at, reach }) => Math.min(least, clamp(Math.abs(point[1] - at) / reach, 0, 1)),
      1,
    )
    return [point[0] + (x - point[0]) * share, point[1] + (y - point[1]) * share]
  })
  return soften(resample(moved, 3))
}

/** The heights where the road keeps still, see `finish`. */
const calmAt = (page: RoadPage, reach: number) => [
  ...(page.start === null ? [] : [{ at: page.start, reach }]),
  ...page.edges.map((at) => ({ at, reach: 32 })),
]

const edgeIn = (edges: readonly number[], top: number, bottom: number) =>
  edges.find((edge) => edge > top && edge < bottom)

/**
 * The corner where the road leaves a rule: `run` px past the rule's end, with
 * the radius that begins the bend exactly AT the end. Begun any earlier, the
 * last bit of the rule stuck out beside the road.
 */
function offRule(end: number, y: number, run: number, to: Point): Knot {
  const turn = Math.atan2(to[1] - y, to[0] - end - run)
  return [end + run, y, run / Math.tan(turn / 2)]
}

function openRoad(page: RoadPage, seed: number, margin: number): Point[] {
  const { left, right, blocks } = page
  const random = generator(seed)
  // The lane beside the content: half its width, and its middle on each side.
  const half = Math.min(margin - 2 * (CLEARANCE + SWAY), LANE_MAX) / 2
  const middle = (side: number) => {
    const out = CLEARANCE + SWAY + half
    return side > 0 ? right + out : left - out
  }
  const knots: Knot[] = []
  let side = 1

  if (page.start === null) {
    // No dates, no rule to start on: in from the edge of the screen.
    knots.push([page.width + OFF_SCREEN, page.hero + 20, 0], [middle(1), page.hero + 24, 40])
  } else {
    const bend: Point = [middle(1) + half * 0.8, page.start + 58]
    knots.push(
      [left, page.start, 0],
      offRule(right, page.start, 14, bend),
      [...bend, 60],
      [middle(1) - half * 0.2, page.hero + 6, 60],
    )
  }

  /** Down the margin beside a section: calm bends, and hairpins where there is room. */
  const lane = (top: number, bottom: number) => {
    const x = middle(side)
    let y = top
    let bend = random() < 0.5 ? 1 : -1
    while (bottom - y > 60) {
      if (bottom - y > 260) {
        y += 30
        const count = 4 + Math.floor(random() * 3)
        for (let i = 0; i < count; i += 1) {
          const far = i % 2 === 0 ? 0.55 + random() * 0.4 : 0.95
          knots.push(...hairpin(x + bend * half * far, y, 6 + random() * 2))
          bend = -bend
          // In pairs, like a paper clip, then a longer way to the next one.
          y += (i % 2 === 0 ? 20 : 32) + random() * 14
        }
        y += 30
      }
      const next = y + 60 + random() * 70
      if (next > bottom - 30) break
      knots.push([x + bend * half * (0.2 + random() * 0.6), next, 30 + random() * 30])
      bend = -bend
      y = next
    }
  }

  lane(page.hero + 40, blocks[0]!.bottom - 10)
  blocks.slice(1).forEach((block, i) => {
    // Out of the margin only BELOW the section, back into the other one ABOVE
    // the next: a corner cut any earlier ran over a card's price.
    const out = blocks[i]!.bottom + CLEARANCE + SWAY + 8
    const back = block.top - CLEARANCE - SWAY - 10
    const [from, to] = side > 0 ? [right, left] : [left, right]
    const edge = edgeIn(page.edges, out, back)
    knots.push(
      [middle(side), out - 4, 40],
      ...pass(random, {
        from,
        to,
        top: out + 10,
        bottom: back - 14,
        spacing: 32,
        radius: 7.5,
        edge,
      }),
      [middle(-side), back + 2, 44],
    )
    side = -side
    lane(block.top + 30, block.bottom - 10)
  })

  // The end: onto the rule above the footer and along it to the other side.
  const ring = side > 0 ? left + RING : right - RING
  knots.push([middle(side), page.finish, 46], [ring, page.finish, 0])
  return finish(knots, slope(random, SWAY), [...calmAt(page, 120), { at: page.finish, reach: 110 }])
}

/**
 * Where the margins are too narrow, the road beside a section runs OUTSIDE the
 * screen: it leaves over one edge after crossing a gap and comes back over the
 * same edge in the next one. Nothing gets narrower and nothing ends in mid-air.
 */
function roadOffScreen(page: RoadPage, seed: number): Point[][] {
  const { left, right, width, blocks } = page
  const random = generator(seed)
  const ground = slope(random, SWAY)
  const calm = calmAt(page, 60)
  const pieces: Point[][] = []
  let side = 1
  /** Down the free space between two sections, from one edge of the screen to the other. */
  const gap = (top: number, bottom: number, before: Knot[] = []): Knot[] => {
    const [from, to] = side > 0 ? [right, left] : [left, right]
    const [enter, leave] =
      side > 0 ? [width + OFF_SCREEN, -OFF_SCREEN] : [-OFF_SCREEN, width + OFF_SCREEN]
    const [out, back] = [top + CLEARANCE + 14, bottom - CLEARANCE - 14]
    const edge = edgeIn(page.edges, out, back)
    const knots: Knot[] = [
      ...(before.length > 0 ? before : ([[enter, out - 5, 0]] as Knot[])),
      ...pass(random, {
        from,
        to,
        top: out + 6,
        bottom: back - 8,
        spacing: 30,
        radius: 7,
        edge,
      }),
      [leave, back + 4, 0],
    ]
    side = -side
    return knots
  }
  const first = blocks[0]!
  if (page.start === null) {
    pieces.push(finish(gap(page.hero, first.top), ground, calm))
  } else {
    // Off the rule and down the photo's edge, beside the dates.
    const edge = (width + right) / 2
    pieces.push(
      finish(
        gap(page.hero, first.top, [
          [left, page.start, 0],
          offRule(right, page.start, edge - right, [edge, page.hero]),
          [edge - 1, page.hero + 6, 22],
        ]),
        ground,
        calm,
      ),
    )
  }
  blocks.slice(1).forEach((block, i) => {
    pieces.push(finish(gap(blocks[i]!.bottom, block.top), ground, calm))
  })
  // The end: back in over the same edge, onto the rule above the footer.
  const last = blocks[blocks.length - 1]!
  const [enter, near, far] =
    side > 0 ? [width + OFF_SCREEN, right, left + RING] : [-OFF_SCREEN, left, right - RING]
  const drop = Math.min(34, (page.finish - last.bottom) / 2)
  pieces.push(
    finish(
      [
        [enter, page.finish - drop, 0],
        [near + (far - near) * 0.06, page.finish - drop * 0.6, 40],
        [near + (far - near) * 0.2, page.finish, 60],
        [far, page.finish, 0],
      ],
      (point) => point,
      [],
    ),
  )
  return pieces
}

/** This many metres up make one hairpin beside a trip's programme. */
const CLIMB_PER_HAIRPIN = 300

/** One day of a programme as it stands on the page: its height and its metres up. */
interface Day {
  top: number
  bottom: number
  climb: number
}

/**
 * A day → the stretches its road is made of: a series of hairpins, or (none)
 * one calm bend. A short day is one stretch.
 *
 * A long description, most of all on a phone, makes a day far taller than its
 * climbing needs. Spread over all of that height the few bends became long,
 * almost straight slants; so the hairpins keep together in series of up to
 * five, and calm bends, one about every 100 px, take the rest.
 */
function stretches({ top, bottom, climb }: Day, random: Random) {
  const hairpins = Math.round(climb / CLIMB_PER_HAIRPIN)
  const series = hairpins > 1 ? Math.ceil(hairpins / 5) : 0
  const upTo = (i: number) => Math.floor((hairpins * i) / series)
  const sizes = Array.from({ length: series }, (_, i) => upTo(i + 1) - upTo(i))
  const height = (size: number) => 58 + (size - 1) * 32
  const free = bottom - top - sizes.reduce((sum, size) => sum + height(size), 0)
  if (free < (series > 0 ? 130 : 254)) return [{ top, bottom, hairpins }]

  // Calm road before, between and after the series.
  const calm = Math.round(free / 100)
  const row = Array.from({ length: calm }, () => 0)
  sizes.forEach((size, i) => row.splice(Math.round((calm * (i + 0.5)) / series) + i, 0, size))
  const shares = row.map((size) => (size > 0 ? 0 : 0.75 + random() * 0.5))
  const whole = shares.reduce((sum, share) => sum + share, 0)
  let y = top
  return row.map((size, i) => {
    const from = y
    y += size > 0 ? height(size) : (free * shares[i]!) / whole
    return { top: from, bottom: y, hairpins: size }
  })
}

/**
 * The road beside a trip's programme, down a column `width` px wide: one
 * hairpin for every `CLIMB_PER_HAIRPIN` metres of the day, so the hard days
 * can be seen before they are read; a day without climbing is a calm road.
 *
 * Evenly spaced and equally wide the hairpins looked like a spring: they come
 * in pairs, each reaches its own distance, and the whole road drifts from one
 * side of the column to the other.
 */
export function programmeRoad(width: number, days: readonly Day[], seed = SEED): Point[] {
  const random = generator(seed)
  const sway = Math.min(7, width / 14)
  const [low, high] = [sway + 3, width - sway - 3]
  const drift = () => width * (0.3 + random() * 0.4)
  const [first, last] = [days[0]!, days[days.length - 1]!]
  const knots: Knot[] = [[width * 0.5, first.top + 8, 0]]
  let side = 1
  let axis = width * 0.5
  for (const day of days) {
    for (const { top, bottom, hairpins } of stretches(day, random)) {
      const [from, to] = [top + 34, bottom - 24]
      // As many as fit: closer than 14 px the legs would touch.
      const count = Math.min(hairpins, Math.floor((to - from) / 14) + 1)
      const next = drift()
      if (count > 1) {
        // Two or three are the bends of an easy day and take all of its height.
        // More are a climb, and that keeps together: 40 px apart at most.
        const step = Math.min((to - from) / (count - 1), count > 3 ? 40 : Infinity)
        const start = (from + to - step * (count - 1)) / 2
        // Close pairs, longer ways between them.
        const share = 0.62 + random() * 0.1
        for (let i = 0; i < count; i += 1) {
          const y = start + step * (i % 2 === 0 ? i : i - 1 + share)
          const middle = axis + ((next - axis) * i) / (count - 1)
          const far = width * (i % 2 === 0 ? 0.2 + random() * 0.2 : 0.38 + random() * 0.12)
          const x = clamp(middle + side * far, low, high)
          knots.push(...hairpin(x, y, clamp(step * 0.3, 3.5, 7) * (0.9 + random() * 0.2)))
          side = -side
        }
      } else {
        // Beyond the point where the road goes on, too: when that lay further out
        // than the bend, the road never turned and two days made one long slant.
        const reach = Math.max(side * axis, side * next - width * 0.12) + width * 0.26
        knots.push([clamp(side * reach, low, high), (from + to) / 2, 46])
        side = -side
      }
      axis = next
      knots.push([axis, bottom + 4, 24])
    }
  }
  knots[knots.length - 1] = [axis, last.bottom - RING - 2, 0]
  return finish(knots, slope(random, sway), [
    { at: first.top, reach: 30 },
    { at: last.bottom, reach: 40 },
  ])
}

/** The radius of the finish: a ring at the end of the road. */
export const RING = 12

/** The finished road with the distance from its start at every point. */
export interface Ride {
  pieces: readonly (readonly Point[])[]
  /** All the points in one row, piece after piece. */
  points: Point[]
  /** The way ridden up to each of them; between two pieces it does not grow. */
  at: number[]
  total: number
}

export function rideAlong(pieces: readonly (readonly Point[])[]): Ride {
  const points: Point[] = []
  const at: number[] = []
  let total = 0
  for (const piece of pieces) {
    piece.forEach((point, i) => {
      if (i > 0) total += distance(piece[i - 1]!, point)
      points.push(point)
      at.push(total)
    })
  }
  return { pieces, points, at, total }
}

/** Where the rider is after `length` px of the road. */
export function positionAt({ points, at }: Ride, length: number): Point {
  let [low, high] = [0, at.length - 1]
  while (low < high) {
    const middle = (low + high) >> 1
    if (at[middle]! < length) low = middle + 1
    else high = middle
  }
  if (low === 0) return points[0]!
  const [a, b] = [points[low - 1]!, points[low]!]
  const span = at[low]! - at[low - 1]!
  const t = span > 0 ? clamp((length - at[low - 1]!) / span, 0, 1) : 1
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
}

/** The scroll between two entries of a `pace` table, in px. */
export const PACE_STEP = 8
/** The rider's height in the window: a little below the middle, where the eye reads. */
const HORIZON = 0.62

/**
 * How far the rider has got at every scroll position (entry `i` = `i *
 * PACE_STEP` px of scroll). The height alone would do for a straight road; in
 * a series of hairpins two metres down are fifty along, and the dot would
 * leap. So the way is averaged over a stretch of scroll: the rider enters a
 * series a little early, leaves it a little late, and never leaves the window.
 *
 * It starts at 0 at the top of the page and is done at its very bottom,
 * however short the page; it never goes back while the page goes down.
 */
export function pace(ride: Ride, { view, scroll }: { view: number; scroll: number }): number[] {
  const steps = Math.ceil((scroll + view) / PACE_STEP) + 1
  // The way ridden once everything above a height is behind.
  const passed: number[] = []
  let [next, length] = [0, 0]
  for (let i = 0; i < steps; i += 1) {
    while (next < ride.points.length && ride.points[next]![1] <= i * PACE_STEP) {
      length = ride.at[next]!
      next += 1
    }
    passed.push(length)
  }
  const sums = [0]
  passed.forEach((value, i) => sums.push(sums[i]! + value))
  const reach = Math.round(Math.min(240, view * 0.27) / PACE_STEP)
  const smooth = (i: number) => {
    const [from, to] = [clamp(i - reach, 0, steps - 1), clamp(i + reach, 0, steps - 1)]
    return (sums[to + 1]! - sums[from]!) / (to - from + 1)
  }
  const ease = (t: number) => clamp(t, 0, 1) ** 2 * (3 - 2 * clamp(t, 0, 1))
  const entries = Math.floor(scroll / PACE_STEP) + 1
  const horizon = Math.round((view * HORIZON) / PACE_STEP)
  const start = Math.max(1, (view * 0.3) / PACE_STEP)
  const table = Array.from({ length: entries }, (_, i) => smooth(i + horizon) * ease(i / start))
  // What a short page leaves unridden is spread over its last stretch.
  const missing = ride.total - table[entries - 1]!
  const end = Math.max(1, Math.min(entries - 1, (view * 0.4) / PACE_STEP))
  return table.map((value, i) => value + missing * ease((i - (entries - 1 - end)) / end))
}

/** A `pace` table read at any scroll position. */
export function paceAt(table: readonly number[], scroll: number): number {
  const at = clamp(scroll / PACE_STEP, 0, table.length - 1)
  const i = Math.floor(at)
  const [a, b] = [table[i]!, table[Math.min(i + 1, table.length - 1)]!]
  return a + (b - a) * (at - i)
}

/** One band of the page's background with the road over it. */
export interface Ground {
  top: number
  bottom: number
  dark: boolean
}

/** A short stretch of the road, drawn by its own path. */
export interface Strip {
  d: string
  from: number
  length: number
}

/** How long a strip is, about. */
const STRIP = 420
const spell = ([x, y]: Point) => `${x.toFixed(1)} ${y.toFixed(1)}`

/**
 * The road cut for drawing. Every background has its own set, clipped at its
 * edges by its own `<svg>`, so the colour changes exactly on the edge; and the
 * strips are short, so one frame of the ride repaints a few hundred px, not
 * the whole page.
 */
export function cut(ride: Ride, ground: Ground): { track: string; strips: Strip[] } {
  const near = (y: number) => y > ground.top - 6 && y < ground.bottom + 6
  const strips: Strip[] = []
  let track = ''
  let first = 0
  for (const piece of ride.pieces) {
    let open = false
    for (let i = 0; i < piece.length - 1;) {
      let to = i + 1
      while (to < piece.length - 1 && ride.at[first + to]! - ride.at[first + i]! < STRIP) {
        to += 1
      }
      const part = piece.slice(i, to + 1)
      if (part.some(([, y]) => near(y))) {
        strips.push({
          d: `M${part.map(spell).join('L')}`,
          from: ride.at[first + i]!,
          length: ride.at[first + to]! - ride.at[first + i]!,
        })
        track += `${open ? '' : `M${spell(part[0]!)}`}L${part.slice(1).map(spell).join('L')}`
        open = true
      } else {
        open = false
      }
      i = to
    }
    first += piece.length
  }
  return { track, strips }
}
