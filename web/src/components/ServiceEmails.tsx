import { HandUnderlined } from '@/components/HandUnderlined'
import type { Metadata } from 'next'
import Link from 'next/link'

import { localePath, type Locale } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'
import { alternates, SERVICE_EMAILS } from '@/lib/seo'

import { PAGE_FRAME } from './pageFrame'

/**
 * The page behind "Anuluj subskrypcję" / "Unsubscribe" on a booking email.
 * Those emails ARE the booking, so there is nothing to leave; the header that
 * brings people here replaces Brevo's own, whose click would have silently
 * stopped every later email to the address — the contract, the deposit
 * reminder (CLAUDE.md, "Emails").
 *
 * The route name differs per language (`/o-mailach` ↔ `/en/about-emails`), so
 * each language has its own folder under `[lang]`, and each page answers 404
 * in the other language (`/en/o-mailach`, `/about-emails`).
 */
export function serviceEmailsMetadata(lang: Locale): Metadata {
  const t = getDictionary(lang)
  return {
    title: t.serviceEmails.title,
    alternates: alternates(lang, SERVICE_EMAILS),
    robots: { index: false },
  }
}

export function ServiceEmailsContent({ lang }: { lang: Locale }) {
  const t = getDictionary(lang)
  return (
    <main className={`${PAGE_FRAME} flex min-h-dvh flex-col justify-center gap-4 *:max-w-2xl`}>
      <h1 className="text-[38px] leading-[1.05] sm:text-[56px]">
        <HandUnderlined text={t.serviceEmails.heading} />
      </h1>
      <p className="text-muted">{t.serviceEmails.lead}</p>
      <p className="text-muted">{t.serviceEmails.cancel}</p>
      <Link
        href={localePath(lang)}
        className="text-accent-dark underline underline-offset-4 hover:text-ink"
      >
        {t.serviceEmails.back}
      </Link>
    </main>
  )
}
