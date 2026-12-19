'use client'

import { HandUnderlined } from '@/components/HandUnderlined'
import { useParams } from 'next/navigation'
import { useEffect } from 'react'

import { DEFAULT_LOCALE, hasLocale } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'
import { PAGE_FRAME } from '@/components/pageFrame'
import { errorDigest } from '@/lib/errorDigest'

/**
 * The error boundary of every page (from abcwspinania, `error.tsx`). Without
 * it a render error leaves the visitor on Next's bare error screen.
 *
 * A client component — Next requires it. The language comes from the URL
 * (`useParams`), not a header: the boundary gets no `params`.
 *
 * The error text is NOT shown: in production Next replaces a server error's
 * message anyway, and in development it can hold a path or a query. It goes to
 * the console; `digest` matches the line in the server's log, so a visitor
 * can read the number out over the phone.
 *
 * It does not cover `[lang]/layout.tsx` itself (Next: an `error.js` never
 * wraps the layout of its own segment) — the layout reads no database.
 */
// Not named `Error`: that would shadow the global (see `lib/errorDigest.ts`).
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  const { lang } = useParams<{ lang?: string }>()
  const t = getDictionary(lang && hasLocale(lang) ? lang : DEFAULT_LOCALE)
  const digest = errorDigest(error)

  useEffect(() => {
    console.error('Page render error:', error)
  }, [error])

  return (
    <main className={`${PAGE_FRAME} flex min-h-dvh flex-col justify-center gap-4 *:max-w-2xl`}>
      <h1 className="text-[38px] leading-[1.05] sm:text-[56px]">
        <HandUnderlined text={t.error.heading} />
      </h1>
      <p className="text-muted">{t.error.lead}</p>
      {digest && (
        <p className="text-sm text-muted">
          {t.error.reference}: <span className="font-mono">{digest}</span>
        </p>
      )}
      <button type="button" onClick={() => retry()} className="btn self-start">
        {t.error.retry}
      </button>
    </main>
  )
}
