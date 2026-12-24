'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'

import {
  cut,
  pace,
  paceAt,
  positionAt,
  rideAlong,
  RING,
  type Ground,
  type Point,
  type Ride,
  type Strip,
} from '@/lib/road'

/** What there is to draw: worked out from the page's real layout. */
export interface RoadPlan {
  width: number
  height: number
  pieces: Point[][]
  grounds: Ground[]
  /** A dot where the road starts, when nothing on the page starts it. */
  startDot?: boolean
}

interface Drawing {
  width: number
  height: number
  startDot: boolean
  ride: Ride
  grounds: (Ground & { track: string; strips: Strip[] })[]
}

/** How long the rider takes to close about two thirds of the distance. */
const CATCH_UP_MS = 380

/**
 * A road drawn over the element it stands in, at the pace of scrolling: the
 * whole road is there from the start, barely visible; the part already ridden
 * is drawn over it, with a dot — the rider — at its head. Scrolling back
 * takes the rider back.
 *
 * `plan` measures the page and says where the road goes; it runs again on
 * every change of size. The scroll never re-renders: it moves one dash offset
 * and one `transform`, and the loop stops as soon as the rider has caught up.
 *
 * `still`: the whole road at once, pale, with no rider — nothing moves.
 *
 * Decoration only: `aria-hidden`, under no pointer, drawn whole and still
 * with reduced motion, absent without JavaScript and in print.
 */
export function RoadLine({
  plan,
  still = false,
}: {
  plan: (parent: HTMLElement) => RoadPlan | null
  still?: boolean
}) {
  const box = useRef<HTMLDivElement>(null)
  const rider = useRef<HTMLSpanElement>(null)
  const [drawing, setDrawing] = useState<Drawing | null>(null)

  useLayoutEffect(() => {
    const parent = box.current?.parentElement
    if (!parent) return
    const measure = () => {
      const planned = plan(parent)
      if (!planned || planned.pieces.length === 0) return setDrawing(null)
      const ride = rideAlong(planned.pieces)
      setDrawing({
        width: planned.width,
        height: planned.height,
        startDot: planned.startDot ?? false,
        ride,
        grounds: planned.grounds.map((ground) => ({ ...ground, ...cut(ride, ground) })),
      })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(parent)
    return () => observer.disconnect()
  }, [plan])

  useEffect(() => {
    const [node, dot] = [box.current, rider.current]
    if (!drawing || !node || !dot) return // a still road has no rider
    const { ride, grounds } = drawing
    const strips = [...node.querySelectorAll<SVGPathElement>('[data-from]')].map((path) => ({
      path,
      from: Number(path.dataset.from),
      length: Number(path.dataset.length),
      shown: NaN,
    }))
    const paint = (length: number) => {
      for (const strip of strips) {
        const shown = Math.min(Math.max(length - strip.from, 0), strip.length)
        if (shown === strip.shown) continue
        strip.shown = shown
        strip.path.style.visibility = shown > 0 ? 'visible' : 'hidden'
        strip.path.style.strokeDashoffset = String(strip.length + 2 - shown)
      }
      const [x, y] = positionAt(ride, length)
      dot.style.transform = `translate3d(${x}px, ${y}px, 0)`
      dot.dataset.dark = String(grounds.some((g) => g.dark && y >= g.top && y < g.bottom))
      node.dataset.done = String(length > ride.total - 1)
    }

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    let table: number[] | null = null
    const goal = () => {
      if (reduced.matches) return ride.total
      if (!table) {
        const top = node.getBoundingClientRect().top + window.scrollY
        const view = window.innerHeight
        table = pace(
          { ...ride, points: ride.points.map(([x, y]) => [x, y + top] as const) },
          { view, scroll: Math.max(0, document.documentElement.scrollHeight - view) },
        )
      }
      return paceAt(table, window.scrollY)
    }

    // Where the page stands is where the rider stands: no catching up on load.
    let now = goal()
    paint(now)
    let frame = 0
    let last = 0
    const step = (time: number) => {
      // A frame's time can be earlier than the scroll that asked for it: below
      // zero the rider jumped back for one frame.
      const passed = Math.min(Math.max(time - last, 0), 50)
      last = time
      const to = goal()
      now += (to - now) * (1 - Math.exp(-passed / CATCH_UP_MS))
      const there = Math.abs(to - now) < 0.4
      if (there) now = to
      paint(now)
      frame = there ? 0 : requestAnimationFrame(step)
    }
    const wake = () => {
      if (frame) return
      last = performance.now()
      frame = requestAnimationFrame(step)
    }
    // The road stays as drawn when only the window's height changes, or what
    // stands above it — but the rider's pace does not: in a window made lower
    // the dot rode on below its edge.
    const survey = () => {
      table = null
      wake()
    }
    const page = new ResizeObserver(survey)
    page.observe(document.body)
    window.addEventListener('resize', survey)
    window.addEventListener('scroll', wake, { passive: true })
    reduced.addEventListener('change', wake)
    return () => {
      cancelAnimationFrame(frame)
      page.disconnect()
      window.removeEventListener('resize', survey)
      window.removeEventListener('scroll', wake)
      reduced.removeEventListener('change', wake)
    }
  }, [drawing])

  const start = drawing?.startDot ? drawing.ride.points[0]! : null
  const end = drawing && drawing.ride.points[drawing.ride.points.length - 1]!
  return (
    <div ref={box} aria-hidden="true" className="road" data-still={still || undefined}>
      {drawing?.grounds.map(({ top, bottom, dark, track, strips }) => (
        <svg
          key={top}
          data-dark={dark}
          viewBox={`0 ${top} ${drawing.width} ${bottom - top}`}
          style={{ top, width: drawing.width, height: bottom - top }}
        >
          <path d={track} className="road-ahead" />
          {start && <circle cx={start[0]} cy={start[1]} r={4.5} fill="currentColor" />}
          {end && end[1] >= top && end[1] < bottom && (
            <circle cx={end[0]} cy={end[1]} r={RING} className="road-finish" />
          )}
          {!still &&
            strips.map((strip) => (
              <path
                key={strip.from}
                d={strip.d}
                data-from={strip.from}
                data-length={strip.length}
                strokeDasharray={`${strip.length + 2} ${strip.length + 10}`}
                style={{ visibility: 'hidden' }}
              />
            ))}
        </svg>
      ))}
      {!still && <span ref={rider} className="road-rider" hidden={!drawing} />}
    </div>
  )
}
