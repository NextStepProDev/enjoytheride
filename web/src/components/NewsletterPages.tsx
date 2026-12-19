import { HandUnderlined } from '@/components/HandUnderlined'
import type { Metadata } from 'next'
import Link from 'next/link'
import { getPayload } from 'payload'
import config from '@payload-config'

import { localePath, type Locale } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'
import { findByToken } from '@/lib/newsletter'
import { confirmNewsletter, unsubscribeNewsletter } from '@/lib/newsletterAction'

import { PAGE_FRAME } from './pageFrame'

import { NewsletterButton } from './NewsletterButton'

/**
 * The two pages behind the newsletter's links (`/newsletter/potwierdz` ↔
 * `/en/newsletter/confirm`, `/newsletter/wypisz` ↔ `/en/newsletter/unsubscribe`):
 * one BUTTON each — a mail scanner opens links, it does not press buttons
 * (`lib/newsletterAction.ts`). Not indexed; each answers 404 in the other
 * language (the route folders call `notFound()`).
 */

export type NewsletterPageKind = 'confirm' | 'unsubscribe'

export function newsletterPageMetadata(lang: Locale, kind: NewsletterPageKind): Metadata {
  const t = getDictionary(lang).newsletter
  return { title: t[kind].title, robots: { index: false } }
}

function Shell({
  lang,
  title,
  children,
}: {
  lang: Locale
  title: string
  children: React.ReactNode
}) {
  const t = getDictionary(lang).newsletter
  return (
    <main className={`${PAGE_FRAME} flex min-h-dvh flex-col justify-center gap-5 *:max-w-2xl`}>
      <h1 className="text-[38px] leading-[1.05] sm:text-[52px]">
        <HandUnderlined text={title} />
      </h1>
      {children}
      <Link
        href={localePath(lang)}
        className="text-accent-dark underline underline-offset-4 hover:text-ink"
      >
        {t.back}
      </Link>
    </main>
  )
}

export async function NewsletterPage({
  lang,
  kind,
  token,
  result,
}: {
  lang: Locale
  kind: NewsletterPageKind
  token?: string
  result?: string
}) {
  const t = getDictionary(lang).newsletter
  const page = t[kind]

  const done = kind === 'confirm' ? result === 'confirmed' : result === 'done'
  if (done) {
    return (
      <Shell lang={lang} title={page.doneTitle}>
        <p role="status" className="text-lg text-muted">
          {page.doneLead}
        </p>
      </Shell>
    )
  }
  if (result === 'error') {
    return (
      <Shell lang={lang} title={t.errorTitle}>
        <p className="text-lg text-muted">{t.errorLead}</p>
      </Shell>
    )
  }

  const entry =
    typeof token === 'string' && token
      ? await getPayload({ config })
          .then((payload) => findByToken(payload, token))
          .catch(() => null)
      : null
  // Confirm: a `pending` sign-up; already subscribed shows as done.
  // Unsubscribe: any known sign-up (twice is fine).
  if (kind === 'confirm' && entry?.status === 'subscribed') {
    return (
      <Shell lang={lang} title={page.doneTitle}>
        <p role="status" className="text-lg text-muted">
          {page.doneLead}
        </p>
      </Shell>
    )
  }
  const usable = kind === 'confirm' ? entry?.status === 'pending' : Boolean(entry)
  if (!entry || !usable || result === 'invalid') {
    return (
      <Shell lang={lang} title={t.invalidTitle}>
        <p className="text-lg text-muted">{t.invalidLead}</p>
      </Shell>
    )
  }

  return (
    <Shell lang={lang} title={page.title}>
      <p className="text-lg text-muted">{page.lead.replace('{email}', entry.email)}</p>
      <form action={kind === 'confirm' ? confirmNewsletter : unsubscribeNewsletter}>
        <input type="hidden" name="token" value={token} />
        <input type="hidden" name="lang" value={lang} />
        <NewsletterButton label={page.button} busyLabel={page.busy} />
      </form>
    </Shell>
  )
}
