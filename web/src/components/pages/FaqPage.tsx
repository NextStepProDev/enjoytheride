import { getDictionary } from '@/i18n/dictionaries'
import { RichText } from '@/components/RichText'
import { getPageContent } from '@/lib/content'
import { filledRows } from '@/lib/pageContent'
import { FAQ } from '@/lib/seo'

import { ContentPage, headingOr } from './ContentPage'
import { contentMetadata, type PageDefinition } from './pageRoute'

/**
 * FAQ — the `faq-page` global. `<details>`: the answers are in the HTML
 * whether opened or not (rule 8), with no script.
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
      >
        <div className="mt-10 divide-y divide-line border-y border-line">
          {questions.map((item) => (
            <details key={item.id} className="py-1">
              <summary className="cursor-pointer py-3 font-display text-xl leading-snug font-semibold">
                {item.question}
              </summary>
              {item.answer && <RichText data={item.answer} className="rich-text mt-3" />}
            </details>
          ))}
        </div>
      </ContentPage>
    )
  },
}
