import type { DifficultyScale } from '@/payload-types'

/** The steps of a trip's difficulty, the easiest first. */
export const DIFFICULTY_LEVELS = [1, 2, 3, 4, 5] as const
export type DifficultyLevel = (typeof DIFFICULTY_LEVELS)[number]

/** A step in words, in one language; null = not written there. */
export interface DifficultyStep {
  level: DifficultyLevel
  name: string | null
  description: string | null
}

const text = (value: string | null | undefined) => value?.trim() || null

/** The five steps as the panel words them (`globals/DifficultyScale.ts`). */
export function difficultySteps(scale: DifficultyScale | null): DifficultyStep[] {
  return DIFFICULTY_LEVELS.map((level) => ({
    level,
    name: text(scale?.[`level${level}`]?.name),
    description: text(scale?.[`level${level}`]?.description),
  }))
}

/** A trip's step, or null when none is chosen: then nothing is said of it. */
export function difficultyOf(trip: { difficulty?: number | null }): DifficultyLevel | null {
  return DIFFICULTY_LEVELS.find((level) => level === trip.difficulty) ?? null
}

/** Whether the legend has anything to say in this language: without it there is no "i". */
export const hasLegend = (steps: DifficultyStep[]) =>
  steps.some((step) => step.name || step.description)
