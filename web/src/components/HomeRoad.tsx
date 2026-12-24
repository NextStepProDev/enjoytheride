'use client'

import { homeRoad } from '@/lib/road'

import { RoadLine, type RoadPlan } from './RoadLine'

/**
 * The mountain road down the home page: it starts as the rule above the next
 * dates, leaves the photo, runs beside each section and goes over to the other
 * side in hairpins between two of them, down to the rule above the footer.
 *
 * The page's sections say what they are (`data-road`): `rule` — where it
 * starts, `past` — a frame it goes around, `dark` — a dark background,
 * `finish` — the section on whose upper rule it ends. A section left out for
 * want of content only makes the road shorter.
 *
 * It stands still (24.12.2026): here it says nothing, and a line drawing itself
 * at every scroll took the eye off the photos and the dates.
 */
function plan(main: HTMLElement): RoadPlan | null {
  const origin = main.getBoundingClientRect()
  // Only what is on the page: a hidden section measures as a box at 0, and the
  // road ran across the heading to get there.
  const all = (kind: string) =>
    [...main.querySelectorAll<HTMLElement>(`[data-road~='${kind}']`)].filter(
      (element) => element.getClientRects().length > 0,
    )
  const box = (element: Element) => {
    const { top, bottom, left, right } = element.getBoundingClientRect()
    return { top: top - origin.top, bottom: bottom - origin.top, left, right }
  }
  const [hero, ...dark] = all('dark').map(box)
  const frames = all('past').map((element) => {
    const { top, bottom, left, right } = box(element)
    const style = getComputedStyle(element)
    const [above, below, before, after] = [
      style.paddingTop,
      style.paddingBottom,
      style.paddingLeft,
      style.paddingRight,
    ].map(parseFloat) as [number, number, number, number]
    return { top: top + above, bottom: bottom - below, left: left + before, right: right - after }
  })
  const first = frames[0]
  if (!hero || !first) return null
  const [rule, end] = [all('rule')[0], all('finish')[0]]
  const last = frames[frames.length - 1]!
  const [width, height] = [origin.width, origin.height]
  const bands = [hero, ...dark].flatMap(({ top, bottom }) => [top, bottom])
  const edges = [...new Set([0, ...bands, height])].sort((a, b) => a - b)
  // The rule above the footer; a road lying ALONG a band's edge would be half
  // of one colour, half of the other, so there it ends above it, on its own.
  const below = end ? box(end).top + 0.5 : null
  const onEdge = below !== null && edges.some((edge) => Math.abs(edge - below) < 4)
  return {
    width,
    height,
    pieces: homeRoad({
      width,
      left: first.left - origin.left,
      right: first.right - origin.left,
      start: rule ? box(rule).top + 0.5 : null,
      hero: hero.bottom,
      blocks: frames,
      edges: edges.slice(1, -1),
      finish: below !== null && !onEdge ? below : Math.min(last.bottom + 52, height - 28),
    }),
    grounds: edges.slice(1).map((bottom, i) => {
      const top = edges[i]!
      return { top, bottom, dark: [hero, ...dark].some((b) => b.top <= top && b.bottom >= bottom) }
    }),
  }
}

export function HomeRoad() {
  return <RoadLine plan={plan} still />
}
