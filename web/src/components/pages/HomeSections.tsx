import Image from 'next/image'
import Link from 'next/link'

import { localePath, type Locale } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'
import { photoHref } from '@/lib/gallery'
import { filledRows, hasText } from '@/lib/pageContent'
import { logoSize, type Partner } from '@/lib/partners'
import { trustItems, type TrustItem } from '@/lib/trustStrip'
import { ABOUT, CONTACT, FINANCIAL_GUARANTEE, GALLERY, WHY_US } from '@/lib/seo'
import type { AboutPage, SiteConfig, WhyUsPage } from '@/payload-types'

import { MediaImage } from '../MediaImage'
import { PAGE_FRAME } from '../pageFrame'
import { TiltedPhotos } from '../TiltedPhotos'
import { asMedia } from '@/lib/aboutPeople'
import type { getTiles } from './GalleryPage'

/**
 * The home page's sections under the coming trips (18.12.2026, after the
 * sites Agata likes — Boneshakers' about block and trust bar): each a glimpse
 * of a page she already writes in the panel, so nothing here is new work for
 * her. A section with nothing to show is left out, never shown empty.
 */

/** The room above a section for the road's hairpins (`components/HomeRoad.tsx`). */
const ROAD_GAP = 'pt-[140px] sm:pt-[180px]'
/**
 * Above the first one only where the road has no margin to run in (`LANE`,
 * `lib/road.ts`). 85.25rem = 1364 px of window: a scrollbar, 17 px on Windows,
 * is part of the window and not of the page. Checked by `lib/road.test.ts`.
 */
export const ROAD_FIRST_GAP = 'pt-[140px] min-[85.25rem]:pt-20'

/** The first paragraph of a textarea's text (blank lines separate them). */
function firstParagraph(value: string): string {
  return value.split(/\n\s*\n/)[0]!.trim()
}

/** "O nas": the photos of the first person who has one, beside the page's intro. */
export function AboutTeaser({ lang, page }: { lang: Locale; page: AboutPage | null }) {
  if (!page || !hasText(page.intro)) return null
  const t = getDictionary(lang)
  const person = page.people?.find((row) => asMedia(row.photo) || asMedia(row.secondPhoto))
  const back = asMedia(person?.photo) ?? asMedia(person?.secondPhoto)
  const front = asMedia(person?.photo) ? asMedia(person?.secondPhoto) : null
  return (
    <section
      aria-labelledby="home-about"
      data-road="past"
      className={`${PAGE_FRAME} ${ROAD_GAP} grid items-center gap-12 pb-20 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-16`}
    >
      <div data-reveal="">
        {back && front ? (
          <TiltedPhotos back={back} front={front} />
        ) : (
          <MediaImage
            media={back ?? front}
            sizes="(min-width: 48rem) 24rem, 100vw"
            className="h-auto w-full max-w-sm rounded-card"
          />
        )}
      </div>
      <div data-reveal="" className="flex max-w-2xl flex-col items-start gap-5">
        <p className="eyebrow text-accent-mid">{t.nav.about}</p>
        <h2 id="home-about" className="text-[34px] leading-tight sm:text-[44px]">
          {hasText(page.heading) ? page.heading.trim() : t.nav.about}
        </h2>
        <p className="text-[19px] leading-relaxed whitespace-pre-line text-muted">
          {firstParagraph(page.intro)}
        </p>
        <Link href={localePath(lang, ABOUT[lang])} className="btn mt-2">
          {t.home.aboutMore} →
        </Link>
      </div>
    </section>
  )
}

/** Up to this many reasons — the rest are one click away. */
const REASONS = 4

/** "Dlaczego z nami?": the first reasons on a dark band, numbered. */
export function WhyUsTeaser({ lang, page }: { lang: Locale; page: WhyUsPage | null }) {
  const reasons = filledRows(page?.reasons, ['title']).slice(0, REASONS)
  if (reasons.length === 0) return null
  const t = getDictionary(lang)
  return (
    <section
      aria-labelledby="home-why-us"
      data-road="dark"
      className="bg-ink text-on-ink [--focus:var(--color-on-ink)]"
    >
      <div data-road="past" className={`${PAGE_FRAME} ${ROAD_GAP} pb-20`}>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 id="home-why-us" className="text-[34px] leading-tight sm:text-[44px]">
            {hasText(page?.heading) ? page.heading.trim() : t.nav.whyUs}
          </h2>
          <Link
            href={localePath(lang, WHY_US[lang])}
            className="link-more text-accent-light hover:text-white"
          >
            {t.home.whyUsMore} →
          </Link>
        </div>
        <ol className="mt-12 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {reasons.map((reason, index) => (
            <li
              key={reason.id ?? index}
              data-reveal=""
              className="flex flex-col gap-3 border-t border-on-ink/20 pt-5"
            >
              <span className="eyebrow text-accent-light">
                {String(index + 1).padStart(2, '0')}
              </span>
              <h3 className="text-xl leading-snug">{reason.title}</h3>
              {hasText(reason.description) && (
                <p className="line-clamp-5 text-[15px] leading-relaxed text-on-ink-muted">
                  {reason.description}
                </p>
              )}
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

/** Photos in the strip: two rows of three on a desktop, three of two on a phone. */
const STRIP = 6

/** A strip of the newest gallery photos, cropped to one shape, linking to the gallery. */
export function GalleryStrip({
  lang,
  tiles,
}: {
  lang: Locale
  tiles: Awaited<ReturnType<typeof getTiles>>
}) {
  if (tiles.length < 3) return null
  const t = getDictionary(lang)
  const shown = tiles.slice(0, STRIP)
  const galleryPath = localePath(lang, GALLERY[lang])
  return (
    <section
      aria-labelledby="home-gallery"
      data-road="past"
      className={`${PAGE_FRAME} ${ROAD_GAP} pb-20`}
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 id="home-gallery" className="text-[34px] leading-tight sm:text-[44px]">
          {t.home.gallery}
        </h2>
        <Link href={galleryPath} className="link-more">
          {t.home.galleryMore} →
        </Link>
      </div>
      <ul className="mt-10 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        {shown.map((photo, index) => (
          <li key={photo.id} data-reveal="">
            {/* Opens that photo, enlarged, in the gallery. */}
            <Link
              href={photoHref(galleryPath, lang, photo.id)}
              aria-label={photo.alt.trim() ? undefined : `${t.pages.photo} ${index + 1}`}
              className="relative block aspect-[4/3] rounded-card bg-placeholder hover:opacity-90 [&_img]:rounded-card"
            >
              <Image
                src={photo.src}
                alt={photo.alt}
                fill
                sizes="(min-width: 64rem) 26rem, 50vw"
                className="object-cover"
              />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

/**
 * The partners' logos (Agata, 30.12.2026), in their own colours, each on a white tile:
 * a file with a white ground of its own would show as a box on the page's pale sky.
 */
export function PartnerLogos({ lang, partners }: { lang: Locale; partners: Partner[] }) {
  if (partners.length === 0) return null
  const t = getDictionary(lang)
  const tile =
    'flex h-28 items-center justify-center rounded-card border border-line bg-white px-4 sm:h-32'
  return (
    <section
      aria-labelledby="home-partners"
      data-road="past"
      className={`${PAGE_FRAME} ${ROAD_GAP} pb-20`}
    >
      <h2 id="home-partners" className="text-[28px] leading-tight sm:text-[34px]">
        {t.home.partners}
      </h2>
      <ul className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
        {partners.map(({ id, name, logo, url }) => {
          const size = logoSize(logo)
          const image = (
            <Image
              src={logo.url!}
              alt={name}
              {...size}
              style={{ width: size.width, height: size.height }}
              className="max-w-full object-contain"
            />
          )
          return (
            <li key={id} data-reveal="">
              {url ? (
                <a
                  href={url}
                  target="_blank"
                  rel="noopener"
                  aria-label={`${name} (${t.nav.newTab})`}
                  className={`${tile} hover:border-accent-mid`}
                >
                  {image}
                </a>
              ) : (
                <div className={tile}>{image}</div>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/**
 * Who stands behind the trips, from `site-config` and the documents — the
 * trust bar of the sites Agata likes. Which items, and whether the bar shows
 * at all, is `trustItems` (`lib/trustStrip.ts`, tested); here only how.
 */
export function TrustStrip({
  lang,
  config,
  guarantee,
}: {
  lang: Locale
  config: SiteConfig
  guarantee: boolean
}) {
  const keys = trustItems(config, guarantee)
  if (keys.length === 0) return null
  const t = getDictionary(lang).home.trust
  const footer = getDictionary(lang).footer
  const { company, phone } = config
  const link = 'underline underline-offset-4 hover:text-accent'
  const content: Record<TrustItem, { title: string; body: React.ReactNode }> = {
    register: { title: t.organiser, body: `${t.register} ${company?.tourismRegister?.trim()}` },
    guarantee: {
      title: t.guarantee,
      body: (
        <Link href={localePath(lang, FINANCIAL_GUARANTEE[lang])} className={link}>
          {t.guaranteeText}
        </Link>
      ),
    },
    company: {
      title: t.company,
      body: [
        company?.name?.trim(),
        company?.nip && `${footer.nip} ${company.nip}`,
        company?.regon && `${footer.regon} ${company.regon}`,
      ]
        .filter(Boolean)
        .join(' · '),
    },
    contact: {
      title: t.contact,
      body: (
        <Link href={localePath(lang, CONTACT[lang])} className={link}>
          {t.contactText}
          {hasText(phone) && (
            <>
              : <span className="whitespace-nowrap">{phone.trim()}</span>
            </>
          )}
        </Link>
      ),
    },
  }
  return (
    <section aria-label={t.label} data-road="finish" className="border-t border-line">
      <ul className={`${PAGE_FRAME} grid gap-8 py-12 sm:grid-cols-2 lg:grid-cols-4 lg:gap-0`}>
        {keys.map((key) => (
          <li
            key={key}
            data-reveal=""
            className="flex flex-col gap-1.5 lg:border-l lg:border-line lg:px-8 lg:first:border-l-0 lg:first:pl-0"
          >
            <p className="eyebrow text-accent-mid">{content[key].title}</p>
            <p className="text-[15px] leading-relaxed text-muted">{content[key].body}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}
