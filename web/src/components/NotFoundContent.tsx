import Link from 'next/link'

import { localePath, type Locale } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'

/** The 404 page's content — one look for every `not-found.tsx`. */
export function NotFoundContent({ lang }: { lang: Locale }) {
  const t = getDictionary(lang)
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col justify-center gap-4 px-6">
      <h1 className="text-[38px] leading-[1.05] sm:text-[56px]">{t.notFound.heading}</h1>
      <p className="text-muted">{t.notFound.lead}</p>
      <Link
        href={localePath(lang)}
        className="text-accent-dark underline underline-offset-4 hover:text-ink"
      >
        {t.notFound.back}
      </Link>
    </main>
  )
}
