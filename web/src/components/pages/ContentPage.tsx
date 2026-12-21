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
 *
 * `side` (the FAQ): a card under the heading. On a wide screen the heading,
 * the intro and `side` stand in a left column that stays in view while the
 * content scrolls on the right; on a phone the order is heading, content,
 * `side`. The heading itself is the same element in every layout.
 */
export function ContentPage({
  lang,
  heading,
  intro,
  empty,
  children,
  wide = false,
  toc,
  side,
  lead = false,
}: {
  lang: Locale
  heading: string
  intro?: string | null
  empty: boolean
  children?: ReactNode
  wide?: boolean
  /** The sections of a long document (`lib/toc.ts`). */
  toc?: TocEntry[]
  /** A call to action under the heading — see above. Not shown while the page is empty. */
  side?: ReactNode
  /** The intro's first paragraph as a larger lead line, in the text's colour (why us). */
  lead?: boolean
}) {
  const t = getDictionary(lang)
  const showToc = !empty && (toc?.length ?? 0) >= MIN_TOC
  const head = (
    <>
      <h1 className="text-[38px] leading-[1.05] sm:text-[56px]">
        <HandUnderlined text={heading} />
      </h1>
      {hasText(intro) &&
        // Blank lines in the panel's textarea separate paragraphs.
        intro.split(/\n\s*\n/).map((paragraph, index) => (
          <p
            key={index}
            className={
              lead && index === 0
                ? 'mt-6 max-w-3xl text-[21px] leading-snug whitespace-pre-line text-ink sm:text-[25px]'
                : 'mt-5 max-w-2xl text-[19px] leading-relaxed whitespace-pre-line text-muted'
            }
          >
            {paragraph.trim()}
          </p>
        ))}
    </>
  )
  if (side && !empty) {
    return (
      <main className={`${PAGE_FRAME} pt-12 pb-24 sm:pt-20`}>
        <div className="flex flex-col gap-10 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start lg:gap-16">
          {/* `contents` below `lg`: the heading and the card become items of the
              column, so `order` can put the card after the content. */}
          <div className="contents lg:sticky lg:top-10 lg:block">
            <div className="order-1">{head}</div>
            <div className="order-3 lg:mt-10">{side}</div>
          </div>
          <div className="order-2">{children}</div>
        </div>
      </main>
    )
  }
  const text = (
    <div className={wide ? undefined : 'max-w-3xl'}>
      {head}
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
