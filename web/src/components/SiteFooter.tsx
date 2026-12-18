import Link from 'next/link'

import { localePath, type Locale } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'
import { getSiteConfig } from '@/lib/content'
import { newsletterConsentText, PRIVACY_LINK_TEXT } from '@/lib/consent'
import { signUpNewsletter } from '@/lib/newsletterAction'
import { BRAND } from '@/lib/site'
import {
  FINANCIAL_GUARANTEE,
  PRIVACY_POLICY,
  TERMS_OF_PARTICIPATION,
  TERMS_OF_SERVICE,
} from '@/lib/seo'

import { NewsletterForm } from './NewsletterForm'
import { SocialLinks } from './SocialLinks'

const LINK = 'flex min-h-11 items-center hover:underline hover:underline-offset-4'

/**
 * The organiser's legal identity, contact, documents and profiles on every
 * page (design 17.12.2026: dark, four columns, the legal line at the bottom).
 *
 * Every detail is rendered only when its field is filled in: the details
 * come piece by piece, and an empty field must not leave "NIP:" hanging, a
 * broken `tel:` or a `mailto:` with no address. The documents are always
 * linked — the pages say "being prepared" until their text is in.
 *
 * No "cookie settings": the site sets no cookies that need consent (decided
 * 17.12.2026) — the privacy policy (stage 4) will describe the necessary ones.
 */
export async function SiteFooter({ lang }: { lang: Locale }) {
  const t = getDictionary(lang)
  const { email, phone, company } = await getSiteConfig(lang)
  const address = [company?.street, [company?.postalCode, company?.city].filter(Boolean).join(' ')]
    .filter(Boolean)
    .join(', ')

  // [key, text]: keyed by the field, not the text, so two equal lines never share a key.
  const fields: [string, string | null | undefined][] = [
    ['name', company?.name],
    ['address', address],
    ['nip', company?.nip && `${t.footer.nip}: ${company.nip}`],
    ['regon', company?.regon && `${t.footer.regon}: ${company.regon}`],
    [
      'register',
      company?.tourismRegister && `${t.footer.tourismRegister}: ${company.tourismRegister}`,
    ],
  ]
  const lines = fields.filter((line): line is [string, string] => Boolean(line[1]))
  const documents = [
    [TERMS_OF_PARTICIPATION, t.documents.termsOfParticipation],
    [FINANCIAL_GUARANTEE, t.documents.financialGuarantee],
    [TERMS_OF_SERVICE, t.documents.termsOfService],
    [PRIVACY_POLICY, t.documents.privacyPolicy],
  ] as const
  const heading = 'mb-3 eyebrow text-on-ink-muted'

  return (
    <footer className="bg-ink text-on-ink">
      <div className="mx-auto max-w-7xl px-5 pt-20 pb-10 sm:px-8 xl:px-12">
        <div className="grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col gap-3">
            <p className="font-display text-2xl font-bold tracking-tight">{BRAND}</p>
            <p className="max-w-[30ch] text-on-ink-muted">{t.footer.tagline}</p>
          </div>
          {(email || phone) && (
            <div>
              <h2 className={heading}>{t.nav.contact}</h2>
              <address className="not-italic">
                {email && (
                  <a href={`mailto:${email}`} className={LINK}>
                    {email}
                  </a>
                )}
                {phone && (
                  <a href={`tel:${phone.replace(/[^\d+]/g, '')}`} className={LINK}>
                    {phone}
                  </a>
                )}
              </address>
            </div>
          )}
          <SocialLinks
            lang={lang}
            label={t.footer.social}
            heading={<h2 className={heading}>{t.footer.social}</h2>}
            className="flex flex-col gap-2"
          />
          <nav aria-label={t.documents.label}>
            <h2 className={heading}>{t.documents.label}</h2>
            <ul>
              {documents.map(([paths, label]) => (
                <li key={paths.pl}>
                  <Link href={localePath(lang, paths[lang])} className={LINK}>
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <section
          aria-labelledby="newsletter-heading"
          className="mt-16 grid gap-6 border-t border-on-ink/15 pt-10 lg:grid-cols-2"
        >
          <div>
            <h2 id="newsletter-heading" className="text-2xl">
              {t.newsletter.heading}
            </h2>
            <p className="mt-2 max-w-[40ch] text-on-ink-muted">{t.newsletter.lead}</p>
          </div>
          <NewsletterForm
            t={t.newsletter}
            tooManyAttempts={t.forms.tooManyAttempts}
            action={signUpNewsletter.bind(null, lang)}
            consentText={newsletterConsentText(lang, company)}
            privacyLink={{
              words: PRIVACY_LINK_TEXT[lang],
              href: localePath(lang, PRIVACY_POLICY[lang]),
            }}
          />
        </section>
        {lines.length > 0 && (
          <p className="mt-16 flex flex-wrap gap-x-6 gap-y-1 border-t border-on-ink/15 pt-6 text-sm text-on-ink-muted">
            {lines.map(([key, text]) => (
              <span key={key}>{text}</span>
            ))}
          </p>
        )}
      </div>
    </footer>
  )
}
