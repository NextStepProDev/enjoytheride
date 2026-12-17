import type { ReactNode } from 'react'

import type { Locale } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'
import { hasText } from '@/lib/pageContent'

/**
 * The frame of every content page: its one <h1>, the intro, then the content
 * — or, while nothing is written in this language, a "being prepared" line.
 * Narrow for reading, `wide` for grids.
 */
export function ContentPage({
  lang,
  heading,
  intro,
  empty,
  children,
  wide = false,
}: {
  lang: Locale
  heading: string
  intro?: string | null
  empty: boolean
  children?: ReactNode
  wide?: boolean
}) {
  const t = getDictionary(lang)
  return (
    <main
      className={`mx-auto px-5 pt-12 pb-24 sm:px-8 sm:pt-20 xl:px-12 ${wide ? 'max-w-7xl' : 'max-w-3xl'}`}
    >
      <h1 className="text-[38px] leading-[1.05] sm:text-[56px]">{heading}</h1>
      {hasText(intro) &&
        // Blank lines in the panel's textarea separate paragraphs.
        intro.split(/\n\s*\n/).map((paragraph, index) => (
          <p
            key={index}
            className="mt-5 max-w-2xl text-[19px] leading-relaxed whitespace-pre-line text-muted"
          >
            {paragraph.trim()}
          </p>
        ))}
      {empty ? <p className="mt-10 text-muted">{t.pages.empty}</p> : children}
    </main>
  )
}

/** The page's own heading from the panel, or the menu name. */
export function headingOr(fromPanel: string | null | undefined, fallback: string): string {
  return hasText(fromPanel) ? fromPanel.trim() : fallback
}
