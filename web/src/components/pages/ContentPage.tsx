import type { ReactNode } from 'react'

import type { Locale } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'
import { hasText } from '@/lib/pageContent'

/**
 * The frame of every content page: its one <h1>, the intro, then the content
 * — or, while nothing is written in this language, a "being prepared" line.
 * A placeholder look until the design arrives.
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
    <main className={`mx-auto px-6 py-16 ${wide ? 'max-w-5xl' : 'max-w-3xl'}`}>
      <h1 className="text-4xl font-semibold tracking-tight">{heading}</h1>
      {hasText(intro) &&
        // Blank lines in the panel's textarea separate paragraphs.
        intro.split(/\n\s*\n/).map((paragraph, index) => (
          <p key={index} className="mt-4 text-lg whitespace-pre-line text-neutral-600">
            {paragraph.trim()}
          </p>
        ))}
      {empty ? <p className="mt-10 text-neutral-600">{t.pages.empty}</p> : children}
    </main>
  )
}

/** The page's own heading from the panel, or the menu name. */
export function headingOr(fromPanel: string | null | undefined, fallback: string): string {
  return hasText(fromPanel) ? fromPanel.trim() : fallback
}
