import type { Locale } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'
import { getSiteConfig } from '@/lib/content'

/**
 * The organiser's legal identity and contact on every page, from the
 * `site-config` global. A placeholder look until the design arrives.
 *
 * Every line is rendered only when its field is filled in: the details come
 * piece by piece, and an empty field must not leave "NIP:" hanging, a broken
 * `tel:` or a `mailto:` with no address.
 */
export async function SiteFooter({ lang }: { lang: Locale }) {
  const t = getDictionary(lang).footer
  const { email, phone, company } = await getSiteConfig(lang)
  const address = [company?.street, [company?.postalCode, company?.city].filter(Boolean).join(' ')]
    .filter(Boolean)
    .join(', ')

  const lines = [
    company?.name,
    address,
    company?.nip && `${t.nip}: ${company.nip}`,
    company?.regon && `${t.regon}: ${company.regon}`,
    company?.tourismRegister && `${t.tourismRegister}: ${company.tourismRegister}`,
  ].filter(Boolean)

  if (lines.length === 0 && !email && !phone) return null

  return (
    <footer className="border-t border-neutral-200 px-6 py-8 text-sm text-neutral-600">
      <address aria-label={t.label} className="mx-auto flex max-w-2xl flex-col gap-1 not-italic">
        {lines.map((line) => (
          <span key={line}>{line}</span>
        ))}
        {email && (
          <a href={`mailto:${email}`} className="underline underline-offset-4">
            {email}
          </a>
        )}
        {phone && (
          <a href={`tel:${phone.replace(/[^\d+]/g, '')}`} className="underline underline-offset-4">
            {phone}
          </a>
        )}
      </address>
    </footer>
  )
}
