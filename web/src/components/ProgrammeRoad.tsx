'use client'

import { programmeRoad } from '@/lib/road'

import { RoadLine, type RoadPlan } from './RoadLine'

/**
 * The road beside a trip's programme: each day (`data-climb`, metres up) has
 * as many hairpins as it climbs — a day off is a calm road. Stands in the
 * free column left of the days, `--road-column` wide.
 */
function plan(list: HTMLElement): RoadPlan | null {
  const origin = list.getBoundingClientRect()
  const days = [...list.querySelectorAll<HTMLElement>('[data-climb]')]
  if (days.length === 0 || origin.width === 0) return null
  // In rem, like the texts beside it: a visitor's larger or smaller font moves both.
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
  const column = parseFloat(getComputedStyle(list).getPropertyValue('--road-column')) * rem
  const { width, height } = origin
  return {
    width,
    height,
    pieces: [
      programmeRoad(
        column,
        days.map((day) => ({
          top: day.offsetTop,
          bottom: day.offsetTop + day.offsetHeight,
          climb: Number(day.dataset.climb),
        })),
      ),
    ],
    grounds: [{ top: 0, bottom: height, dark: false }],
    startDot: true,
  }
}

export function ProgrammeRoad() {
  return <RoadLine plan={plan} />
}
