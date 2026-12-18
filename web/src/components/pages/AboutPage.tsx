import { getDictionary } from '@/i18n/dictionaries'
import { MediaImage } from '@/components/MediaImage'
import { RichText } from '@/components/RichText'
import { getPageContent } from '@/lib/content'
import { hasRichText, hasText } from '@/lib/pageContent'
import { ABOUT } from '@/lib/seo'

import { ContentPage, headingOr } from './ContentPage'
import { contentMetadata, type PageDefinition } from './pageRoute'

/** "O nas" ↔ "About us" — Agata's bio and photo, the `about-page` global. */
export const aboutPage: PageDefinition = {
  preview: 'about-page',
  async metadata(lang, draft) {
    const page = await getPageContent('about-page', lang, draft)
    return contentMetadata(lang, ABOUT, headingOr(page?.heading, getDictionary(lang).nav.about), {
      description: page?.metaDescription,
      empty: !hasRichText(page?.content) && !hasText(page?.intro),
    })
  },
  async render(lang, draft) {
    const page = await getPageContent('about-page', lang, draft)
    return (
      <ContentPage
        lang={lang}
        heading={headingOr(page?.heading, getDictionary(lang).nav.about)}
        intro={page?.intro}
        empty={!hasRichText(page?.content) && !hasText(page?.intro)}
      >
        <MediaImage
          media={page?.photo}
          sizes="(min-width: 48rem) 24rem, 100vw"
          className="mt-10 h-auto w-full max-w-sm"
        />
        {page?.content && <RichText data={page.content} className="rich-text mt-10" />}
      </ContentPage>
    )
  },
}
