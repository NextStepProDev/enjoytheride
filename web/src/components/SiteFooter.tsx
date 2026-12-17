import Link from 'next/link'

import { localePath, type Locale } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'
import { getSiteConfig } from '@/lib/content'
import { FINANCIAL_GUARANTEE, TERMS_OF_PARTICIPATION, TERMS_OF_SERVICE } from '@/lib/seo'

import { SocialLinks } from './SocialLinks'

/**
 * The organiser's legal identity, contact, documents and profiles on every
 * page. A placeholder look until the design arrives.
 *
 * Every detail line is rendered only when its field is filled in: the details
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
  ] as const

  return (
    <footer className="border-t border-neutral-200 px-6 py-8 text-sm text-neutral-600">
      <div className="mx-auto flex max-w-5xl flex-col gap-8 sm:flex-row sm:justify-between">
        {(lines.length > 0 || email || phone) && (
          <address aria-label={t.footer.label} className="flex flex-col gap-1 not-italic">
            {lines.map(([key, text]) => (
              <span key={key}>{text}</span>
            ))}
            {email && (
              <a href={`mailto:${email}`} className="underline underline-offset-4">
                {email}
              </a>
            )}
            {phone && (
              <a
                href={`tel:${phone.replace(/[^\d+]/g, '')}`}
                className="underline underline-offset-4"
              >
                {phone}
              </a>
            )}
          </address>
        )}
        <nav aria-label={t.documents.label}>
          <ul className="flex flex-col gap-1">
            {documents.map(([paths, label]) => (
              <li key={paths.pl}>
                <Link href={localePath(lang, paths[lang])} className="underline underline-offset-4">
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <SocialLinks lang={lang} label={t.footer.social} className="flex flex-col gap-1" />
      </div>
    </footer>
  )
}
