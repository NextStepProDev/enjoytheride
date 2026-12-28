import type { Metadata, Viewport } from 'next'
import { Archivo, Inter, JetBrains_Mono } from 'next/font/google'
import { notFound } from 'next/navigation'

import { hasLocale, LOCALES, OG_LOCALE } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'
import { ScrollReveal } from '@/components/ScrollReveal'
import { SiteFooter } from '@/components/SiteFooter'
import { SiteHeader } from '@/components/SiteHeader'
import { OG_IMAGE } from '@/lib/brandAssets'
import { BRAND, SITE_URL } from '@/lib/site'
import '../globals.css'

// The site's faces: Archivo EXPANDED for headings and prices (chosen 18.12.2026
// from three samples — wide and heavy, the look Agata liked on a reference
// site), Inter for text, JetBrains Mono for the small uppercase labels
// (`eyebrow`). `latin-ext` on all three, or Polish diacritics fall back to
// another typeface mid-word (rule 9). next/font serves the files from our
// own server — no request to Google from the visitor, so no cookie question.
// Archivo's `wdth` axis is what makes it expanded: `font-stretch: 125%` on the
// display face (globals.css) — without the axis the browser fakes nothing
// and the headings come out in the normal width.
const inter = Inter({ subsets: ['latin', 'latin-ext'], display: 'swap', variable: '--font-inter' })
const archivo = Archivo({
  subsets: ['latin', 'latin-ext'],
  display: 'swap',
  axes: ['wdth'],
  variable: '--font-archivo',
})
const mono = JetBrains_Mono({
  subsets: ['latin', 'latin-ext'],
  display: 'swap',
  variable: '--font-jetbrains',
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
    <html lang={lang} className={`${inter.variable} ${archivo.variable} ${mono.variable}`}>
      <body>
        <SiteHeader lang={lang} />
        {children}
        <SiteFooter lang={lang} />
        <ScrollReveal />
      </body>
    </html>
  )
}
