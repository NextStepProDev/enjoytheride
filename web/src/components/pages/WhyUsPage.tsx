import Link from 'next/link'

import { localePath } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'
import { CoverImage } from '@/components/CoverImage'
import { getPageContent } from '@/lib/content'
import { filledRows, hasText, textBlocks } from '@/lib/pageContent'
import { TRIPS, WHY_US } from '@/lib/seo'

import { ContentPage, headingOr } from './ContentPage'
import { contentMetadata, type PageDefinition } from './pageRoute'

/**
 * "Dlaczego z nami?" ↔ "Why ride with us?" — the `why-us-page` global
 * (20.12.2026, after b-bike's and Boneshakers' pages Agata likes): each
 * reason is a row, the photo and the text taking turns — photo left, then
 * right — on a wide screen; on a phone the photo comes first. The rows are
 * bands across the whole screen, light blue and white in turn (`.band` in
 * `globals.css`). The photo is cropped to 4:3 around its focal point (rule
 * 22). The sides alternate among the rows WITH a photo, so a reason without
 * one never puts two photos on one side.
 *
 * The description is plain text: a blank line starts a paragraph, a line
 * starting with "- " is a point (`textBlocks`) — no rich-text editor needed.
 * A row's content rises into view on scrolling (`data-reveal` inside the
 * band — on the band itself the moving band would open a gap above it): the
 * photo from its own side on a wide screen, settling from a slight zoom, the
 * text a moment after. Each reason carries a large outlined number
 * (`.why-number`), and the page ends with a navy card leading to the trips.
 */
export const whyUsPage: PageDefinition = {
  preview: 'why-us-page',
  async metadata(lang, draft) {
    const page = await getPageContent('why-us-page', lang, draft)
    const title = headingOr(page?.heading, getDictionary(lang).nav.whyUs)
    return contentMetadata(lang, WHY_US, title, {
      description: page?.metaDescription,
      empty: filledRows(page?.reasons, ['title']).length === 0 && !hasText(page?.intro),
    })
  },
  async render(lang, draft) {
    const page = await getPageContent('why-us-page', lang, draft)
    const reasons = filledRows(page?.reasons, ['title'])
    const t = getDictionary(lang).pages
    // Which side each photo goes: counted over the rows that have one.
    let photos = 0
    const sides = reasons.map((reason) =>
      reason.image && typeof reason.image !== 'number'
        ? photos++ % 2 === 1
          ? 'right'
          : 'left'
        : null,
    )
    return (
      <ContentPage
        lang={lang}
        heading={headingOr(page?.heading, getDictionary(lang).nav.whyUs)}
        intro={page?.intro}
        empty={reasons.length === 0 && !hasText(page?.intro)}
        wide
      >
        <ul className="mt-14 sm:mt-20">
          {reasons.map((reason, index) => {
            const photo = reason.image && typeof reason.image !== 'number' ? reason.image : null
            const right = sides[index] === 'right'
            return (
              <li
                key={reason.id}
                className={`band py-16 sm:py-20 lg:py-24 ${index % 2 === 0 ? 'band-surface' : 'band-white'}`}
              >
                <div
                  className={
                    photo ? 'grid items-center gap-10 lg:grid-cols-2 lg:gap-20' : undefined
                  }
                >
                  {photo && (
                    <div
                      data-reveal={right ? 'from-right' : 'from-left'}
                      className={right ? 'lg:order-2' : undefined}
                    >
                      <div className="relative aspect-[4/3] overflow-hidden rounded-card bg-placeholder">
                        <div className="reveal-settle absolute inset-0">
                          <CoverImage
                            media={photo}
                            size="original"
                            sizes="(min-width: 80rem) 37rem, (min-width: 64rem) 45vw, 100vw"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                  <div data-reveal="" className={photo ? 'max-w-xl' : 'max-w-2xl'}>
                    {/* The order is in the DOM already; the number is decoration. */}
                    <span aria-hidden="true" className="why-number block">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <h2 className="mt-4 text-[28px] leading-[1.1] sm:text-[36px]">
                      {reason.title}
                    </h2>
                    {textBlocks(reason.description).map((block, at) =>
                      block.kind === 'paragraph' ? (
                        <p
                          key={at}
                          className="mt-4 text-[17px] leading-relaxed whitespace-pre-line text-muted"
                        >
                          {block.text}
                        </p>
                      ) : (
                        <ul key={at} className="mt-5 flex flex-col gap-2.5">
                          {block.items.map((item, i) => (
                            <li key={i} className="flex gap-3 text-[17px] leading-relaxed">
                              <span
                                aria-hidden="true"
                                className="mt-[0.6em] size-2 flex-none rounded-full bg-sky"
                              />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      ),
                    )}
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
        {reasons.length > 0 && (
          <div
            data-reveal=""
            className="mt-16 rounded-card bg-accent px-6 py-14 text-center sm:mt-24 sm:px-12 sm:py-20"
          >
            <h2 className="text-[34px] leading-tight text-white sm:text-[48px]">
              {t.whyUsCtaTitle}
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-[18px] text-on-ink-muted">{t.whyUsCtaLead}</p>
            <Link href={localePath(lang, TRIPS[lang])} className="btn-sky mt-8">
              {t.whyUsCtaButton}
            </Link>
          </div>
        )}
      </ContentPage>
    )
  },
}
