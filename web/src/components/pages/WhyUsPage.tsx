import { getDictionary } from '@/i18n/dictionaries'
import { MediaImage } from '@/components/MediaImage'
import { getPageContent } from '@/lib/content'
import { filledRows, hasText } from '@/lib/pageContent'
import { WHY_US } from '@/lib/seo'

import { ContentPage, headingOr } from './ContentPage'
import { contentMetadata, type PageDefinition } from './pageRoute'

/** "Dlaczego z nami?" ↔ "Why ride with us?" — the `why-us-page` global. */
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
    return (
      <ContentPage
        lang={lang}
        heading={headingOr(page?.heading, getDictionary(lang).nav.whyUs)}
        intro={page?.intro}
        empty={reasons.length === 0 && !hasText(page?.intro)}
      >
        <ul className="mt-12 flex flex-col gap-12">
          {reasons.map((reason) => (
            <li key={reason.id} className="flex flex-col gap-3">
              <MediaImage
                media={reason.image}
                sizes="(min-width: 48rem) 45rem, 100vw"
                className="h-auto w-full"
              />
              <h2 className="text-2xl font-semibold">{reason.title}</h2>
              {hasText(reason.description) && (
                <p className="whitespace-pre-line text-muted">{reason.description}</p>
              )}
            </li>
          ))}
        </ul>
      </ContentPage>
    )
  },
}
