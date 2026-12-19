import { getDictionary } from '@/i18n/dictionaries'
import { MediaImage } from '@/components/MediaImage'
import { TiltedPhotos } from '@/components/TiltedPhotos'
import { RichText } from '@/components/RichText'
import { getPageContent } from '@/lib/content'
import { hasRichText, hasText } from '@/lib/pageContent'
import { ABOUT } from '@/lib/seo'
import type { Media } from '@/payload-types'

import { ContentPage, headingOr } from './ContentPage'
import { contentMetadata, type PageDefinition } from './pageRoute'

/** A photo as a document, or null — missing, deleted, or an id at depth 0. */
export function asMedia(media: Media | number | null | undefined): Media | null {
  return media && typeof media !== 'number' && media.url ? media : null
}

/** "O nas" ↔ "About us" — Agata's bio and photos, the `about-page` global. */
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
    const frame = {
      lang,
      heading: headingOr(page?.heading, getDictionary(lang).nav.about),
      intro: page?.intro,
      empty: !hasRichText(page?.content) && !hasText(page?.intro),
    }
    const text = page?.content && <RichText data={page.content} className="rich-text" />
    const back = asMedia(page?.photo)
    const front = asMedia(page?.secondPhoto)

    // Two photos: beside the text, turned (wide page). One: whole, above it.
    if (back && front) {
      return (
        <ContentPage {...frame} wide>
          <div className="mt-12 grid items-start gap-12 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-16">
            <TiltedPhotos back={back} front={front} />
            <div className="max-w-2xl">{text}</div>
          </div>
        </ContentPage>
      )
    }
    return (
      <ContentPage {...frame}>
        <MediaImage
          media={back ?? front}
          sizes="(min-width: 48rem) 24rem, 100vw"
          className="mt-10 h-auto w-full max-w-sm"
        />
        {text && <div className="mt-10">{text}</div>}
      </ContentPage>
    )
  },
}
