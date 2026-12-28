import Link from 'next/link'

import type { Locale } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'
import { RichText } from '@/components/RichText'
import { contactHref } from '@/lib/contactForm'
import { getPageContent } from '@/lib/content'
import { filledRows } from '@/lib/pageContent'
import { FAQ } from '@/lib/seo'

import { ContentPage, headingOr } from './ContentPage'
import { contentMetadata, type PageDefinition } from './pageRoute'

/**
 * FAQ — the `faq-page` global. Each question is a card over `<details>`: the
 * answers are in the HTML whether opened or not (rule 8), with no script, and
 * the keyboard and screen readers get the native behaviour. The look is in
 * `.faq-card` (`globals.css`). A card beside the heading leads a visitor whose
 * question is not here to the contact form.
 */
export const faqPage: PageDefinition = {
  preview: 'faq-page',
  async metadata(lang, draft) {
    const page = await getPageContent('faq-page', lang, draft)
    const title = headingOr(page?.heading, getDictionary(lang).pages.faqTitle)
    return contentMetadata(lang, FAQ, title, {
      description: page?.metaDescription,
      empty: filledRows(page?.questions, ['question', 'answer']).length === 0,
    })
  },
  async render(lang, draft) {
    const page = await getPageContent('faq-page', lang, draft)
    const questions = filledRows(page?.questions, ['question', 'answer'])
    return (
      <ContentPage
        lang={lang}
        heading={headingOr(page?.heading, getDictionary(lang).pages.faqTitle)}
        intro={page?.intro}
        empty={questions.length === 0}
        side={<AskCard lang={lang} />}
      >
        <ul className="flex flex-col gap-3">
          {questions.map((item, index) => (
            <li key={item.id}>
              {/* Every card starts closed (21.12.2026): the "+" shows what a card does. */}
              <details className="faq-card">
                <summary className="flex min-h-14 cursor-pointer items-center gap-4 px-5 py-4 sm:gap-5 sm:py-5">
                  <span className="eyebrow w-6 flex-none text-accent">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="flex-1 font-display text-lg leading-snug font-semibold sm:text-xl">
                    {item.question}
                  </span>
                  <span className="faq-plus" aria-hidden="true" />
                </summary>
                {item.answer && (
                  <RichText
                    data={item.answer}
                    className="rich-text px-5 pb-6 text-muted sm:pr-6 sm:pl-[3.75rem]"
                  />
                )}
              </details>
            </li>
          ))}
        </ul>
      </ContentPage>
    )
  },
}

/**
 * "Your question is missing?" — a card with the way to the contact form, in the logo's
 * whole gradient (Mateusz, 28.12.2026). All its text is white: the paler `on-ink-muted`
 * was lost on the sky.
 */
function AskCard({ lang }: { lang: Locale }) {
  const t = getDictionary(lang).pages
  return (
    <div className="rounded-card bg-linear-to-r/srgb from-accent to-sky p-6 text-on-ink [--focus:var(--color-on-ink)]">
      <h2 className="text-[22px] leading-tight text-white">{t.faqAskTitle}</h2>
      <p className="mt-3">{t.faqAskLead}</p>
      <Link href={contactHref(lang)} className="btn-sky mt-5">
        {t.faqAskButton}
      </Link>
    </div>
  )
}
