import Link from 'next/link'

import { localePath, type Locale } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'
import { CONTACT, FAQ, TRIPS, WHY_US } from '@/lib/seo'

import { PAGE_FRAME } from './pageFrame'

/** Where people most often meant to go — the label is the menu's own. */
const SHORTCUTS = [
  { key: 'trips', paths: TRIPS },
  { key: 'whyUs', paths: WHY_US },
  { key: 'faq', paths: FAQ },
  { key: 'contact', paths: CONTACT },
] as const

/**
 * The 404 page's content — one look for every `not-found.tsx` (22.12.2026,
 * after abcwspinania's "Tej drogi nie ma w przewodniku", for cycling): a navy
 * band like the home page's first screen, a hand-drawn route that breaks off
 * behind the text, the heading's ending in sky, two ways back, then the
 * places people most often look for. Carries the page's single <h1> (rule 10).
 */
export function NotFoundContent({ lang }: { lang: Locale }) {
  const t = getDictionary(lang)
  return (
    <main>
      <section className="relative isolate overflow-hidden bg-accent text-white [--focus:var(--color-on-ink)]">
        <RouteBreaksOff />
        <div className={`${PAGE_FRAME} flex flex-col items-start gap-5 py-16 sm:py-24`}>
          <p className="eyebrow text-accent-light">{t.notFound.eyebrow}</p>
          <h1 className="max-w-4xl text-[38px] leading-[1.03] sm:text-[60px]">
            {t.notFound.heading}{' '}
            <span className="text-accent-light">{t.notFound.headingAccent}</span>
          </h1>
          <p className="max-w-xl text-lg text-on-ink">{t.notFound.lead}</p>
          <div className="mt-2 flex flex-wrap gap-3.5">
            <Link href={localePath(lang)} className="btn-sky">
              {t.notFound.home} →
            </Link>
            <Link href={localePath(lang, TRIPS[lang])} className="btn-outline">
              {t.notFound.trips}
            </Link>
          </div>
        </div>
      </section>

      <section className={`${PAGE_FRAME} py-12 sm:py-16`} aria-labelledby="not-found-popular">
        <h2 id="not-found-popular" className="text-[24px] leading-tight sm:text-[28px]">
          {t.notFound.popular}
        </h2>
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {SHORTCUTS.map(({ key, paths }) => (
            <li key={key}>
              <Link
                href={localePath(lang, paths[lang])}
                className="press-card flex h-full flex-col gap-2 rounded-card border border-line bg-white p-5 transition-colors hover:border-accent"
              >
                <span className="font-display text-[18px] font-bold">{t.nav[key]} →</span>
                <span className="text-[15px] leading-snug text-muted">
                  {t.notFound.shortcuts[key]}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </main>
  )
}

/**
 * A route that breaks off — dotted (round caps on short dashes), in the
 * logo's sky, ending in a ringed dot where the road stops. Decoration only: hidden from screen readers,
 * behind the text, and only where there is room for it.
 */
function RouteBreaksOff() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 600 400"
      fill="none"
      className="absolute top-1/2 right-0 -z-10 hidden h-[130%] -translate-y-1/2 text-accent-light opacity-50 md:block"
    >
      <path
        d="M20 370 C 90 330, 120 260, 190 270 S 300 330, 330 250 S 360 120, 440 130 S 520 190, 545 120"
        stroke="currentColor"
        strokeWidth="5"
        strokeLinecap="round"
        strokeDasharray="2 16"
      />
      <circle cx="545" cy="120" r="11" fill="currentColor" />
      <circle cx="545" cy="120" r="24" stroke="currentColor" strokeWidth="3" />
    </svg>
  )
}
