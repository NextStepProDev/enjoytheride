import type { Metadata, Viewport } from 'next'
import { Quicksand } from 'next/font/google'
import { notFound } from 'next/navigation'

import { hasLocale, LOCALES, OG_LOCALE } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'
import { ScrollReveal } from '@/components/ScrollReveal'
import { SiteFooter } from '@/components/SiteFooter'
import { SiteHeader } from '@/components/SiteHeader'
import { OG_IMAGE } from '@/lib/brandAssets'
import { BRAND, SITE_URL } from '@/lib/site'
import '../globals.css'

// The site's face (chosen by Agata, 29.12.2026): Quicksand for everything but the
// subpages' titles, which are in the logo's Twigs (globals.css). `latin-ext`, or
// Polish diacritics fall back to another typeface mid-word (rule 9). next/font
// serves the files from our own server — no request to Google from the visitor,
// so no cookie question. Its boldest weight is 700.
const quicksand = Quicksand({
  subsets: ['latin', 'latin-ext'],
  display: 'swap',
  variable: '--font-quicksand',
})

/**
 * How often (seconds) pages refresh content from the database. WITHOUT IT the
 * panel is useless: pages baked at build time would never show Agata's edits
 * (abcwspinania, measured). In the layout so no page can fall out of it.
 */
export const revalidate = 300

// Written out rather than Next's generated `LayoutProps`: CI type-checks
// BEFORE `next build`, when `.next/types` does not exist yet.
type LangParams = Promise<{ lang: string }>

// Both languages are prerendered; any other value is a 404 from `hasLocale`
// below. Deliberately NOT `dynamicParams = false`: the image build strips
// pages baked without a database (scripts/drop-build-time-pages.mjs), and
// with `false` Next would answer 404 for a stripped page instead of rendering it.
export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }))
}

export async function generateMetadata({ params }: { params: LangParams }): Promise<Metadata> {
  const { lang } = await params
  if (!hasLocale(lang)) return {}
  const t = getDictionary(lang)
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: t.meta.title, template: `%s | ${BRAND}` },
    description: t.meta.description,
    // The logo on white for every shared link; a page with its own photo (a
    // trip) may set its own later. A plain file, not `opengraph-image.tsx`
    // (rule 27: that convention lost `og:image` on some subpages).
    openGraph: {
      type: 'website',
      siteName: BRAND,
      locale: OG_LOCALE[lang],
      images: [{ url: OG_IMAGE.path, width: OG_IMAGE.width, height: OG_IMAGE.height, alt: BRAND }],
    },
  }
}

/** The browser's bar on phones in the site's sky. */
export const viewport: Viewport = { themeColor: '#00aeef' }

export default async function RootLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: LangParams
}) {
  const { lang } = await params
  if (!hasLocale(lang)) notFound()
  return (
    <html lang={lang} className={quicksand.variable}>
      <body>
        <SiteHeader lang={lang} />
        {children}
        <SiteFooter lang={lang} />
        <ScrollReveal />
      </body>
    </html>
  )
}
