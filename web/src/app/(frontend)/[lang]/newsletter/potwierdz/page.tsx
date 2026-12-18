import { notFound } from 'next/navigation'

import { NewsletterPage, newsletterPageMetadata } from '@/components/NewsletterPages'

type Params = Promise<{ lang: string }>
type Search = Promise<{ token?: string; result?: string }>

/** The Polish address of the newsletter's confirm page (`components/NewsletterPages.tsx`). */
export async function generateMetadata({ params }: { params: Params }) {
  const { lang } = await params
  return lang === 'pl' ? newsletterPageMetadata('pl', 'confirm') : {}
}

export default async function Page({
  params,
  searchParams,
}: {
  params: Params
  searchParams: Search
}) {
  const { lang } = await params
  if (lang !== 'pl') notFound()
  const { token, result } = await searchParams
  return <NewsletterPage lang="pl" kind="confirm" token={token} result={result} />
}
