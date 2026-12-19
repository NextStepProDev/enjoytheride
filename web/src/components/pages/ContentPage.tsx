import { HandUnderlined } from '@/components/HandUnderlined'
import type { ReactNode } from 'react'

import type { Locale } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'
import { hasText } from '@/lib/pageContent'
import type { TocEntry } from '@/lib/toc'

import { PAGE_FRAME } from '../pageFrame'
import { TableOfContents } from '../TableOfContents'

/** Fewer sections than this read fine without a list of them. */
const MIN_TOC = 3

/**
 * The frame of every content page: its one <h1>, the intro, then the content
 * — or, while nothing is written in this language, a "being prepared" line.
 * In the site's frame, so the heading stands on the logo's line; the text
 * column is narrow for reading, left aligned — `wide` for grids. A long
 * document passes `toc`: its contents stand beside the text on a wide
 * screen, so the page is not a column with empty space beside it.
 */
export function ContentPage({
  lang,
  heading,
  intro,
  empty,
  children,
  wide = false,
  toc,
}: {
  lang: Locale
  heading: string
  intro?: string | null
  empty: boolean
  children?: ReactNode
  wide?: boolean
  /** The sections of a long document (`lib/toc.ts`). */
  toc?: TocEntry[]
}) {
  const t = getDictionary(lang)
  const showToc = !empty && (toc?.length ?? 0) >= MIN_TOC
  const text = (
    <div className={wide ? undefined : 'max-w-3xl'}>
      <h1 className="text-[38px] leading-[1.05] sm:text-[56px]">
        <HandUnderlined text={heading} />
      </h1>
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
    </div>
  )
  return (
    <main className={`${PAGE_FRAME} pt-12 pb-24 sm:pt-20`}>
      {showToc ? (
        <div className="lg:grid lg:grid-cols-[minmax(0,48rem)_minmax(13rem,19rem)] lg:justify-between lg:gap-16">
          {text}
          <aside className="hidden lg:block">
            <div className="sticky top-10 max-h-[calc(100vh-5rem)] overflow-y-auto pt-3">
              <TableOfContents entries={toc!} label={t.pages.toc} />
            </div>
          </aside>
        </div>
      ) : (
        text
      )}
    </main>
  )
}

/** The page's own heading from the panel, or the menu name. */
export function headingOr(fromPanel: string | null | undefined, fallback: string): string {
  return hasText(fromPanel) ? fromPanel.trim() : fallback
}
