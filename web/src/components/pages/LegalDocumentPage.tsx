import type { Locale } from '@/i18n/config'
import { getDictionary, type Dictionary } from '@/i18n/dictionaries'
import { RichText } from '@/components/RichText'
import { getPageContent, type PageSlug } from '@/lib/content'
import { hasRichText } from '@/lib/pageContent'
import { richTextToc } from '@/lib/toc'
import {
  FINANCIAL_GUARANTEE,
  PRIVACY_POLICY,
  STANDARD_INFORMATION_FORM,
  TERMS_OF_PARTICIPATION,
  TERMS_OF_SERVICE,
  type LocalizedPaths,
} from '@/lib/seo'

import { ContentPage } from './ContentPage'
import { contentMetadata, type PageDefinition } from './pageRoute'

type DocumentSlug = Extract<
  PageSlug,
  | 'terms-of-participation'
  | 'financial-guarantee'
  | 'standard-information-form'
  | 'privacy-policy'
  | 'terms-of-service'
>
type DocumentName = Exclude<keyof Dictionary['documents'], 'label'>

/** "Obowiązuje od 1 stycznia 2027" — the calendar day in Polish time (rule 25). */
function effectiveDate(lang: Locale, value: string): string {
  return new Intl.DateTimeFormat(lang === 'pl' ? 'pl-PL' : 'en-GB', {
    dateStyle: 'long',
    timeZone: 'Europe/Warsaw',
  }).format(new Date(value))
}

/** One of the organiser's documents — the title is fixed, the text from the panel. */
function legalDocumentPage(
  slug: DocumentSlug,
  paths: LocalizedPaths,
  name: DocumentName,
): PageDefinition {
  return {
    async metadata(lang) {
      const page = await getPageContent(slug, lang)
      return contentMetadata(lang, paths, getDictionary(lang).documents[name], {
        empty: !hasRichText(page?.content),
      })
    },
    async render(lang) {
      const t = getDictionary(lang)
      const page = await getPageContent(slug, lang)
      // Agata's section headings (H2 in the editor) become the contents.
      const toc = richTextToc(page?.content)
      return (
        <ContentPage
          lang={lang}
          heading={t.documents[name]}
          empty={!hasRichText(page?.content)}
          toc={toc.entries}
        >
          {page?.effectiveFrom && (
            <p className="mt-3 text-sm text-muted">
              {t.pages.effectiveFrom} {effectiveDate(lang, page.effectiveFrom)}
            </p>
          )}
          {page?.content && (
            <RichText data={page.content} headingIds={toc.ids} className="rich-text mt-10" />
          )}
        </ContentPage>
      )
    },
  }
}

export const termsOfParticipationPage = legalDocumentPage(
  'terms-of-participation',
  TERMS_OF_PARTICIPATION,
  'termsOfParticipation',
)
export const financialGuaranteePage = legalDocumentPage(
  'financial-guarantee',
  FINANCIAL_GUARANTEE,
  'financialGuarantee',
)
export const standardInformationFormPage = legalDocumentPage(
  'standard-information-form',
  STANDARD_INFORMATION_FORM,
  'standardInformationForm',
)
export const privacyPolicyPage = legalDocumentPage(
  'privacy-policy',
  PRIVACY_POLICY,
  'privacyPolicy',
)
export const termsOfServicePage = legalDocumentPage(
  'terms-of-service',
  TERMS_OF_SERVICE,
  'termsOfService',
)
