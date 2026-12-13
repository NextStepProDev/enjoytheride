import { notFound } from 'next/navigation'

import { ServiceEmailsContent, serviceEmailsMetadata } from '@/components/ServiceEmails'

type Params = Promise<{ lang: string }>

/** The English address of the page — `/o-mailach` is the Polish one. */
export async function generateMetadata({ params }: { params: Params }) {
  const { lang } = await params
  return lang === 'en' ? serviceEmailsMetadata('en') : {}
}

export default async function ServiceEmailsPage({ params }: { params: Params }) {
  const { lang } = await params
  if (lang !== 'en') notFound()
  return <ServiceEmailsContent lang="en" />
}
