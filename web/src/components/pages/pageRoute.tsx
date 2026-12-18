import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'

import { PreviewBanner } from '@/components/PreviewBanner'
import { hasLocale, localePath, type Locale } from '@/i18n/config'
import { isPreviewRequest } from '@/lib/preview'
import { PREVIEW_PAGES, type PreviewPage } from '@/lib/previewPaths'
import { alternates, type LocalizedPaths } from '@/lib/seo'

type Params = Promise<{ lang: string }>

export interface PageDefinition {
  /** `draft`: the panel's preview of a page with drafts (see `preview`). */
  metadata: (lang: Locale, draft: boolean) => Promise<Metadata>
  render: (lang: Locale, draft: boolean) => Promise<ReactNode>
  /**
   * The global this page shows, when it has drafts (`globals/draftablePage.ts`).
   * Only then does the route ask `isPreviewRequest()`; every other page gets
   * `draft: false` and never touches draft mode.
   */
  preview?: PreviewPage
}

/** Is this request the panel's preview of `page`? */
async function previewOf(page: PageDefinition): Promise<boolean> {
  return page.preview ? isPreviewRequest() : false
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
      if (!accepts(lang)) return {}
      const draft = await previewOf(page)
      const metadata = await page.metadata(lang, draft)
      // A preview is never indexed (it is also behind the panel session).
      return draft ? { ...metadata, robots: { index: false, follow: false } } : metadata
    },
    async Page({ params }: { params: Params }) {
      const { lang } = await params
      if (!accepts(lang)) notFound()
      const draft = await previewOf(page)
      const content = await page.render(lang, draft)
      if (!draft || !page.preview) return content
      return (
        <>
          <PreviewBanner lang={lang} path={localePath(lang, PREVIEW_PAGES[page.preview][lang])} />
          {content}
        </>
      )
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
