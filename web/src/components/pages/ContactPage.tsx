import { getDictionary } from '@/i18n/dictionaries'
import { RichText } from '@/components/RichText'
import { SocialLinks } from '@/components/SocialLinks'
import { getPageContent, getSiteConfig } from '@/lib/content'
import { contactIsEmpty } from '@/lib/pageContent'
import { CONTACT } from '@/lib/seo'

import { ContentPage, headingOr } from './ContentPage'
import { contentMetadata, type PageDefinition } from './pageRoute'

/**
 * "Kontakt" ↔ "Contact" — the text from `contact-page`, the details from
 * `site-config` (one place, shared with the footer). Empty only when both are
 * (`contactIsEmpty`).
 * No contact form: Agata did not ask for one, and a form is personal data,
 * a rate limit and an email (stage 2 territory).
 */
export const contactPage: PageDefinition = {
  preview: 'contact-page',
  async metadata(lang, draft) {
    const [page, site] = await Promise.all([
      getPageContent('contact-page', lang, draft),
      getSiteConfig(lang),
    ])
    return contentMetadata(
      lang,
      CONTACT,
      headingOr(page?.heading, getDictionary(lang).nav.contact),
      {
        description: page?.metaDescription,
        empty: contactIsEmpty(page?.content, site),
      },
    )
  },
  async render(lang, draft) {
    const t = getDictionary(lang)
    const [page, site] = await Promise.all([
      getPageContent('contact-page', lang, draft),
      getSiteConfig(lang),
    ])
    return (
      <ContentPage
        lang={lang}
        heading={headingOr(page?.heading, t.nav.contact)}
        empty={contactIsEmpty(page?.content, site)}
      >
        {page?.content && <RichText data={page.content} className="rich-text mt-8" />}
        {(site.email || site.phone) && (
          <dl className="mt-10 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
            {site.email && (
              <>
                <dt className="text-muted">{t.contact.email}</dt>
                <dd>
                  <a
                    href={`mailto:${site.email}`}
                    className="text-accent-dark underline underline-offset-4 hover:text-ink"
                  >
                    {site.email}
                  </a>
                </dd>
              </>
            )}
            {site.phone && (
              <>
                <dt className="text-muted">{t.contact.phone}</dt>
                <dd>
                  <a
                    href={`tel:${site.phone.replace(/[^\d+]/g, '')}`}
                    className="text-accent-dark underline underline-offset-4 hover:text-ink"
                  >
                    {site.phone}
                  </a>
                </dd>
              </>
            )}
          </dl>
        )}
        <SocialLinks lang={lang} className="mt-8 flex gap-6" />
      </ContentPage>
    )
  },
}
