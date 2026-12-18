import { notFound } from 'next/navigation'

import { NewsletterPage, newsletterPageMetadata } from '@/components/NewsletterPages'

type Params = Promise<{ lang: string }>
type Search = Promise<{ token?: string; result?: string }>

/** The English address of the newsletter's unsubscribe page (`components/NewsletterPages.tsx`). */
export async function generateMetadata({ params }: { params: Params }) {
  const { lang } = await params
  return lang === 'en' ? newsletterPageMetadata('en', 'unsubscribe') : {}
}

export default async function Page({
  params,
  searchParams,
}: {
  params: Params
  searchParams: Search
}) {
  const { lang } = await params
  if (lang !== 'en') notFound()
  const { token, result } = await searchParams
  return <NewsletterPage lang="en" kind="unsubscribe" token={token} result={result} />
}
