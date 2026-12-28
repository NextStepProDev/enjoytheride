import Image from 'next/image'
import Link from 'next/link'

import { localePath, type Locale } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'
import { getSiteConfig } from '@/lib/content'
import { newsletterConsentText, PRIVACY_LINK_TEXT } from '@/lib/consent'
import { signUpNewsletter } from '@/lib/newsletterAction'
import { LOGO_WHITE } from '@/lib/brandAssets'
import { BRAND } from '@/lib/site'
import {
  FINANCIAL_GUARANTEE,
  STANDARD_INFORMATION_FORM,
  PRIVACY_POLICY,
  TERMS_OF_PARTICIPATION,
  TERMS_OF_SERVICE,
} from '@/lib/seo'

import { NewsletterForm } from './NewsletterForm'
import { PAGE_FRAME } from './pageFrame'
import { SocialLinks } from './SocialLinks'

// 44 px targets on a phone; denser on a desktop, where a pointer is precise.
const LINK = 'flex min-h-11 origin-left items-center text-[15px] hover:text-accent-light lg:min-h-8'

/**
 * The organiser's legal identity, contact, documents and profiles on every
 * page, the legal line at the bottom.
 *
 * Every detail is rendered only when its field is filled in: the details
 * come piece by piece, and an empty field must not leave "NIP:" hanging, a
 * broken `tel:` or a `mailto:` with no address. The documents are always
 * linked — the pages say "being prepared" until their text is in.
 *
 * No "cookie settings": the site sets no cookies that need consent (decided
 * 17.12.2026) — the privacy policy (stage 4) will describe the necessary ones.
 *
 * Dark, after the sites Agata likes (b-bike, Boneshakers — 18.12.2026; the
 * sky footer under a hand-drawn wave read as twee): the logo's navy, Agata's white
 * logo (28.12.2026), sky only as an accent (labels, the button, hover).
 *
 * Compact (18.12.2026, after abcwspinania's): from 1280 px ONE row — logo,
 * contact, documents, newsletter; below that the newsletter is a second row.
 * It replaced four columns over a newsletter box (772 → 439 px tall at
 * 1440 px, the rounded edge not counted).
 */
export async function SiteFooter({ lang }: { lang: Locale }) {
  const t = getDictionary(lang)
  const { email, phone, company } = await getSiteConfig(lang)
  const address = [company?.street, [company?.postalCode, company?.city].filter(Boolean).join(' ')]
    .filter(Boolean)
    .join(', ')

  // Who and where — under the email and phone, where a visitor looks for them.
  const organiser = (
    [
      ['name', company?.name],
      ['address', address],
    ] as const
  ).filter((line): line is ['name' | 'address', string] => Boolean(line[1]))
  // [key, text]: keyed by the field, not the text, so two equal lines never share a key.
  // The registry numbers: on the bottom line, small — a formality, not contact.
  const fields: [string, string | null | undefined][] = [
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
    [STANDARD_INFORMATION_FORM, t.documents.standardInformationForm],
    [TERMS_OF_SERVICE, t.documents.termsOfService],
    [PRIVACY_POLICY, t.documents.privacyPolicy],
  ] as const
  const heading = 'mb-1 eyebrow text-accent-light'

  return (
    <footer className="bg-ink text-on-ink [--focus:var(--color-on-ink)]">
      {/* The page ends in rounded corners over the dark footer (Boneshakers'
          touch, one of Agata's references): a straight edge, no ornament. */}
      <div
        aria-hidden="true"
        className="h-12 rounded-b-[1.75rem] bg-bg under-band:relative under-band:-mt-px under-band:bg-surface sm:h-16 sm:rounded-b-[2.5rem]"
      />
      <div
        className={`${PAGE_FRAME} grid gap-x-6 gap-y-7 pt-12 pb-12 lg:pt-16 lg:grid-cols-[auto_auto_minmax(0,1fr)] lg:gap-x-12 xl:grid-cols-[auto_auto_minmax(0,21rem)_24rem] xl:justify-between xl:gap-x-8`}
      >
        <div className="flex items-center gap-5 lg:flex-col lg:items-start lg:gap-3">
          <Link href={localePath(lang)} className="block w-fit shrink-0">
            <Image
              src={LOGO_WHITE.src}
              width={LOGO_WHITE.width}
              height={LOGO_WHITE.height}
              alt={BRAND}
              unoptimized
              className="h-auto w-40 lg:w-[190px]"
            />
          </Link>
          <p className="max-w-[20ch] text-[15px] text-on-ink-muted">{t.footer.tagline}</p>
        </div>
        <div className="flex flex-col gap-6 sm:flex-row sm:gap-12 lg:flex-col lg:gap-6">
          {(email || phone || organiser.length > 0) && (
            <div>
              <h2 className={heading}>{t.nav.contact}</h2>
              <address className="flex flex-wrap gap-x-6 not-italic lg:flex-col">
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
              {organiser.length > 0 && (
                <p className="mt-2 max-w-[30ch] text-[13px] leading-relaxed text-on-ink-muted">
                  {organiser.map(([key, text]) => (
                    <span key={key} className="block">
                      {text}
                    </span>
                  ))}
                </p>
              )}
            </div>
          )}
          <SocialLinks
            lang={lang}
            tone="onDark"
            label={t.footer.social}
            heading={<h2 className={heading}>{t.footer.social}</h2>}
            className="flex flex-col gap-2"
          />
        </div>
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
        {/* Beside the links from 1280 px; before that a row below them, the form
            under "Dokumenty" (subgrid). */}
        <section
          aria-labelledby="newsletter-heading"
          className="lg:col-span-3 lg:grid lg:grid-cols-subgrid xl:col-span-1 xl:block"
        >
          <div className="lg:col-span-2">
            <h2 id="newsletter-heading" className="text-xl">
              {t.newsletter.heading}
            </h2>
            <p className="mt-1 mb-3 text-[15px] text-on-ink-muted">{t.newsletter.lead}</p>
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
      </div>
      <div className={PAGE_FRAME}>
        <p className="flex flex-wrap gap-x-6 gap-y-1 border-t border-on-ink/15 py-6 text-[13px] text-on-ink-muted">
          <span className="text-on-ink">
            © {new Date().getFullYear()} {BRAND}
          </span>
          {lines.map(([key, text]) => (
            <span key={key}>{text}</span>
          ))}
        </p>
      </div>
    </footer>
  )
}
