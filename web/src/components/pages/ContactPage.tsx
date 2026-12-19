import { ContactForm } from '@/components/ContactForm'
import { RichText } from '@/components/RichText'
import { SocialLinks } from '@/components/SocialLinks'
import { localePath } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'
import { sendContactMessage } from '@/lib/contactAction'
import { CONTACT_TRIP_PARAM } from '@/lib/contactForm'
import { contactConsentText, PRIVACY_LINK_TEXT } from '@/lib/consent'
import { getPageContent, getSiteConfig, getUpcomingTrips } from '@/lib/content'
import { issueFormStamp } from '@/lib/formGuard'
import { webUrl } from '@/lib/pageContent'
import { CONTACT, PRIVACY_POLICY } from '@/lib/seo'
import { formatDateRangeShort } from '@/lib/tripFormat'

import { ContentPage, headingOr } from './ContentPage'
import { contentMetadata, type PageDefinition } from './pageRoute'

/**
 * "Kontakt" ↔ "Contact" — the text from `contact-page`, the contact form
 * (rule 44) and, beside it, the details from `site-config` (one place,
 * shared with the footer). Never "being prepared" any more: the form is
 * always there.
 *
 * `usesQuery`: the page reads `?wyjazd=` (a trip page's "Zapytaj o ten
 * wyjazd") — and being rendered per request is what the form needs anyway:
 * its time stamp (`lib/formGuard.ts`) must be signed when the page is SHOWN,
 * never baked into a cached copy.
 */
export const contactPage: PageDefinition = {
  preview: 'contact-page',
  usesQuery: true,
  async metadata(lang, draft) {
    const page = await getPageContent('contact-page', lang, draft)
    return contentMetadata(
      lang,
      CONTACT,
      headingOr(page?.heading, getDictionary(lang).nav.contact),
      { description: page?.metaDescription, empty: false },
    )
  },
  async render(lang, draft, query) {
    const t = getDictionary(lang)
    const [page, site, upcoming] = await Promise.all([
      getPageContent('contact-page', lang, draft),
      getSiteConfig(lang),
      getUpcomingTrips(lang),
    ])
    const trips = upcoming
      .filter((trip) => trip.title?.trim())
      .map((trip) => ({
        id: trip.id,
        slug: trip.slug,
        label: `${trip.title!.trim()}, ${formatDateRangeShort(lang, trip.startDate, trip.endDate)}`,
      }))
    // The box beside the form: what `site-config` has — profiles alone count.
    const details = Boolean(
      site.email || site.phone || webUrl(site.instagram) || webUrl(site.facebook),
    )
    const asked = query[CONTACT_TRIP_PARAM[lang]]
    const initialTrip =
      typeof asked === 'string' ? (trips.find((trip) => trip.slug === asked)?.id ?? null) : null

    return (
      <ContentPage lang={lang} heading={headingOr(page?.heading, t.nav.contact)} empty={false} wide>
        <div className="mt-8 grid gap-14 lg:grid-cols-[minmax(0,48rem)_minmax(15rem,20rem)] lg:justify-between lg:gap-16">
          <div>
            {page?.content && <RichText data={page.content} className="rich-text mb-10" />}
            <section aria-labelledby="contact-form-heading">
              <h2 id="contact-form-heading" className="text-[28px] leading-tight sm:text-[34px]">
                {t.contactForm.heading}
              </h2>
              <p className="mt-3 max-w-2xl text-lg text-muted">{t.contactForm.lead}</p>
              <div className="mt-8">
                <ContactForm
                  t={t.contactForm}
                  tooManyAttempts={t.forms.tooManyAttempts}
                  action={sendContactMessage.bind(null, lang)}
                  consentText={contactConsentText(lang, site.company)}
                  privacyLink={{
                    words: PRIVACY_LINK_TEXT[lang],
                    href: localePath(lang, PRIVACY_POLICY[lang]),
                  }}
                  trips={trips.map(({ id, label }) => ({ id, label }))}
                  initialTrip={initialTrip}
                  stamp={issueFormStamp(process.env.PAYLOAD_SECRET ?? '', Date.now())}
                />
              </div>
            </section>
          </div>

          {details && (
            <aside aria-labelledby="contact-details" className="lg:pt-2">
              <div className="rounded-card bg-surface p-6 lg:sticky lg:top-10">
                <h2 id="contact-details" className="text-xl">
                  {t.contact.details}
                </h2>
                <dl className="mt-5 flex flex-col gap-4">
                  {site.email && (
                    <div>
                      <dt className="eyebrow text-muted">{t.contact.email}</dt>
                      <dd className="mt-1">
                        <a
                          href={`mailto:${site.email}`}
                          className="break-all text-accent-dark underline underline-offset-4 hover:text-ink"
                        >
                          {site.email}
                        </a>
                      </dd>
                    </div>
                  )}
                  {site.phone && (
                    <div>
                      <dt className="eyebrow text-muted">{t.contact.phone}</dt>
                      <dd className="mt-1">
                        <a
                          href={`tel:${site.phone.replace(/[^\d+]/g, '')}`}
                          className="text-accent-dark underline underline-offset-4 hover:text-ink"
                        >
                          {site.phone}
                        </a>
                      </dd>
                    </div>
                  )}
                </dl>
                <SocialLinks lang={lang} className="mt-6 flex gap-6" />
              </div>
            </aside>
          )}
        </div>
      </ContentPage>
    )
  },
}
