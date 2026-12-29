import type { Locale } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'
import {
  DIFFICULTY_LEVELS,
  hasLegend,
  type DifficultyLevel,
  type DifficultyStep,
} from '@/lib/difficulty'

/** One legend on a page, opened by the "i" of every trip on it. */
const LEGEND_ID = 'difficulty-legend'

/** Two peaks. Another symbol for the whole scale = another path here. */
const SYMBOL = 'M1.2 20.5 L8.8 4.6 L13 12.6 L15.4 9 L22.8 20.5 Z'

/**
 * A trip's difficulty as peaks, 3 of 5 filled (29.12.2026, Agata's idea; peaks
 * and not her stars, which read as a rating: "2 of 5" would look like a poor
 * trip, not an easy one). A screen reader hears "3 of 5".
 */
export function DifficultyMark({
  level,
  lang,
  size = 'small',
}: {
  level: DifficultyLevel
  lang: Locale
  size?: 'small' | 'large'
}) {
  const box = size === 'large' ? 'size-[26px]' : 'size-[18px]'
  return (
    <span className="inline-flex shrink-0 gap-[3px]">
      <span className="sr-only">
        {getDictionary(lang).trips.difficultyOf.replace('{level}', String(level))}
      </span>
      {DIFFICULTY_LEVELS.map((step) => (
        <svg key={step} viewBox="0 0 24 24" aria-hidden="true" className={box}>
          <path
            d={SYMBOL}
            strokeLinejoin="round"
            strokeWidth="1.5"
            className={
              step <= level
                ? 'fill-accent-mid stroke-accent-mid'
                : 'fill-none stroke-accent-mid opacity-45'
            }
          />
        </svg>
      ))}
    </span>
  )
}

/**
 * The "i" that opens the legend. `popoverTarget` is the browser's own: it works
 * without a script, closes on Esc and on a click beside it, and gives the focus
 * back. The 44 px target is wider than the circle; the negative margins keep the row's height.
 */
export function DifficultyInfo({ steps, lang }: { steps: DifficultyStep[]; lang: Locale }) {
  if (!hasLegend(steps)) return null
  return (
    <button
      type="button"
      popoverTarget={LEGEND_ID}
      aria-label={getDictionary(lang).trips.difficultyInfo}
      // Above the link stretched over a trip's card.
      className="relative z-10 -my-4 -ml-1 inline-flex size-11 cursor-pointer items-center justify-center align-middle text-accent-mid hover:text-ink"
    >
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className="size-5">
        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.8" />
        <path d="M12 11v6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="12" cy="7.4" r="1.4" fill="currentColor" />
      </svg>
    </button>
  )
}

/** The window with all five steps, once on a page; `current` = this trip's, on its own page. */
export function DifficultyLegend({
  steps,
  lang,
  current = null,
}: {
  steps: DifficultyStep[]
  lang: Locale
  current?: DifficultyLevel | null
}) {
  if (!hasLegend(steps)) return null
  const t = getDictionary(lang).trips
  return (
    // No `flex`/`grid` on it: a `display` of ours would show a closed popover.
    <div
      id={LEGEND_ID}
      popover="auto"
      role="dialog"
      aria-labelledby={`${LEGEND_ID}-title`}
      className={`difficulty-legend ${current ? '[--gap:4rem]' : ''}`}
    >
      <div className="flex items-center justify-between gap-4 pl-2.5">
        <h2 id={`${LEGEND_ID}-title`} className="text-lg">
          {t.difficultyLegend}
        </h2>
        <button
          type="button"
          popoverTarget={LEGEND_ID}
          popoverTargetAction="hide"
          aria-label={t.difficultyClose}
          className="inline-flex size-11 cursor-pointer items-center justify-center text-2xl leading-none text-accent-mid hover:text-ink"
        >
          <span aria-hidden="true">×</span>
        </button>
      </div>
      <ul className="mt-1 flex flex-col gap-0.5">
        {steps
          .filter((step) => step.name || step.description)
          .map((step) => (
            <li
              key={step.level}
              aria-current={step.level === current ? 'true' : undefined}
              className="flex gap-3 rounded-field px-2.5 py-2 aria-[current]:bg-surface"
            >
              <span className="pt-0.5">
                <DifficultyMark level={step.level} lang={lang} />
              </span>
              <span className="min-w-0 text-sm leading-snug wrap-anywhere">
                {step.name && <strong className="block font-bold">{step.name}</strong>}
                {step.description}
              </span>
            </li>
          ))}
      </ul>
    </div>
  )
}
