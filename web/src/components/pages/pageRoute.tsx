import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'

import { hasLocale, type Locale } from '@/i18n/config'
import { alternates, type LocalizedPaths } from '@/lib/seo'

type Params = Promise<{ lang: string }>

export interface PageDefinition {
  metadata: (lang: Locale) => Promise<Metadata>
  render: (lang: Locale) => Promise<ReactNode>
}

/**
 * The route file of a page whose name differs per language (`/o-nas` ↔
 * `/en/about`): each language has its own folder under `[lang]`, which serves
 * that language only and answers 404 in the other (`/en/o-nas`, `/about`).
 * With `only` omitted the folder serves both — a name the languages share,
 * like `/faq`.
 *
 * Usage in `app/(frontend)/[lang]/o-nas/page.tsx`:
 *   const route = pageRoute(aboutPage, 'pl')
 *   export const generateMetadata = route.generateMetadata
 *   export default route.Page
 */
export function pageRoute(page: PageDefinition, only?: Locale) {
  const accepts = (lang: string): lang is Locale => hasLocale(lang) && (!only || lang === only)
  return {
    async generateMetadata({ params }: { params: Params }): Promise<Metadata> {
      const { lang } = await params
      return accepts(lang) ? page.metadata(lang) : {}
    },
    async Page({ params }: { params: Params }) {
      const { lang } = await params
      if (!accepts(lang)) notFound()
      return page.render(lang)
    },
  }
}

/**
 * Title, description, canonical and hreflang of a content page. An EMPTY page
 * (nothing written yet in this language) is kept out of search results: a
 * "being prepared" page indexed under the site's name helps nobody.
 */
export function contentMetadata(
  lang: Locale,
  paths: LocalizedPaths,
  title: string,
  { description, empty }: { description?: string | null; empty: boolean },
): Metadata {
  return {
    title,
    ...(description?.trim() ? { description: description.trim() } : {}),
    alternates: alternates(lang, paths),
    ...(empty ? { robots: { index: false } } : {}),
  }
}
