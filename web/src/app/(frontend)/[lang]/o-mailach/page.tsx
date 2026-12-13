import { notFound } from 'next/navigation'

import { ServiceEmailsContent, serviceEmailsMetadata } from '@/components/ServiceEmails'

type Params = Promise<{ lang: string }>

/** The Polish address of the page — `/about-emails` is the English one. */
export async function generateMetadata({ params }: { params: Params }) {
  const { lang } = await params
  return lang === 'pl' ? serviceEmailsMetadata('pl') : {}
}

export default async function ServiceEmailsPage({ params }: { params: Params }) {
  const { lang } = await params
  if (lang !== 'pl') notFound()
  return <ServiceEmailsContent lang="pl" />
}
