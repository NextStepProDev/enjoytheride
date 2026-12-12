import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { hasLocale, localePath } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'
import { alternates, HOME } from '@/lib/seo'

type Params = Promise<{ lang: string }>

// Canonical and hreflang per PAGE, never in the layout: a layout's
// `alternates` is inherited by every page that does not override it, so each
// would declare the home page as its canonical address.
export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { lang } = await params
  return hasLocale(lang) ? { alternates: alternates(lang, HOME) } : {}
}

/**
 * A placeholder home page — proves the routing in both languages until the
 * design arrives. Exactly one <h1> per page.
 */
export default async function HomePage({ params }: { params: Params }) {
  const { lang } = await params
  if (!hasLocale(lang)) notFound()
  const t = getDictionary(lang)
  const other = lang === 'pl' ? 'en' : 'pl'

  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col justify-center gap-6 px-6">
      <h1 className="text-5xl font-semibold tracking-tight">{t.home.heading}</h1>
      <p className="text-lg text-neutral-600">{t.home.lead}</p>
      <Link href={localePath(other)} hrefLang={other} className="underline underline-offset-4">
        {t.nav.switchLanguage}
      </Link>
    </main>
  )
}
