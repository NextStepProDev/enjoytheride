import { getDictionary } from '@/i18n/dictionaries'
import type { Locale } from '@/i18n/config'
import { CoverImage } from '@/components/CoverImage'
import { TiltedPhotos } from '@/components/TiltedPhotos'
import { RichText } from '@/components/RichText'
import { getPageContent } from '@/lib/content'
import { peopleOf } from '@/lib/aboutPeople'
import { hasText } from '@/lib/pageContent'
import { ABOUT } from '@/lib/seo'

import { ContentPage, headingOr } from './ContentPage'
import { contentMetadata, type PageDefinition } from './pageRoute'

async function people(lang: Locale, draft: boolean) {
  const page = await getPageContent('about-page', lang, draft)
  const polish = lang === 'pl' ? page : await getPageContent('about-page', 'pl', draft)
  return { page, people: peopleOf(page, polish) }
}

/**
 * "O nas" ↔ "About us" — the `about-page` global: the heading and intro, then
 * each person as a band across the screen, light blue and white in turn,
 * like the reasons on "Dlaczego z nami?" (`.band` in `globals.css`). The
 * photos take turns, left then right, counted over the people WITH a photo.
 * One photo stands beside the text, cropped to a portrait and seated like
 * the reasons' (`.photo-lift`); two stand turned and overlapping
 * (`TiltedPhotos`).
 */
export const aboutPage: PageDefinition = {
  preview: 'about-page',
  async metadata(lang, draft) {
    const { page, people: list } = await people(lang, draft)
    return contentMetadata(lang, ABOUT, headingOr(page?.heading, getDictionary(lang).nav.about), {
      description: page?.metaDescription,
      empty: list.length === 0 && !hasText(page?.intro),
    })
  },
  async render(lang, draft) {
    const { page, people: list } = await people(lang, draft)
    let photos = 0
    // The first photo on the page loads first (it may be the first screen).
    const firstPhoto = list.findIndex((person) => person.photo || person.secondPhoto)
    const sides = list.map((person) =>
      person.photo || person.secondPhoto ? (photos++ % 2 === 1 ? 'right' : 'left') : null,
    )
    return (
      <ContentPage
        lang={lang}
        heading={headingOr(page?.heading, getDictionary(lang).nav.about)}
        intro={page?.intro}
        empty={list.length === 0 && !hasText(page?.intro)}
        wide
        lead
      >
        <ul className="mt-14 sm:mt-20">
          {list.map((person, index) => {
            const right = sides[index] === 'right'
            const back = person.photo ?? person.secondPhoto
            const front = person.photo ? person.secondPhoto : null
            return (
              <li
                key={person.id || index}
                data-person
                className={`band py-12 sm:py-16 lg:py-20 ${index % 2 === 0 ? 'band-surface' : 'band-white'}`}
              >
                <div
                  className={
                    back
                      ? `grid items-center gap-10 md:gap-16 ${right ? 'md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]' : 'md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]'}`
                      : undefined
                  }
                >
                  {back && (
                    <div className={right ? 'md:order-2' : undefined}>
                      {front ? (
                        <TiltedPhotos back={back} front={front} />
                      ) : (
                        <div className="photo-lift relative mx-auto aspect-[4/5] w-full max-w-md">
                          <CoverImage
                            media={back}
                            size="original"
                            sizes="(min-width: 48rem) 28rem, 100vw"
                            priority={index === firstPhoto}
                          />
                        </div>
                      )}
                    </div>
                  )}
                  <div className="max-w-2xl">
                    {/* Untranslated texts are shown in Polish and marked so —
                        screen readers and translators read them right. */}
                    {person.role && (
                      <p
                        className="eyebrow text-accent-dark"
                        lang={person.roleInPolish ? 'pl' : undefined}
                      >
                        {person.role}
                      </p>
                    )}
                    {person.name && (
                      <h2
                        className={`text-[30px] leading-[1.05] sm:text-[42px] ${person.role ? 'mt-3' : ''}`}
                      >
                        {person.name}
                      </h2>
                    )}
                    {person.bio && (
                      <div
                        className={person.name || person.role ? 'mt-6' : undefined}
                        lang={person.bioInPolish ? 'pl' : undefined}
                      >
                        <RichText data={person.bio} className="rich-text" />
                      </div>
                    )}
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      </ContentPage>
    )
  },
}
