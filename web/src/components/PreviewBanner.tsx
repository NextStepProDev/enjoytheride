import type { Locale } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'
import { previewExitUrl } from '@/lib/previewPaths'

import { PAGE_FRAME } from './pageFrame'

/**
 * Above a page shown in the panel's preview (a trip, a content page): says
 * what this is and ends the preview. A plain `<a>` — a `<Link>` prefetch would
 * call the exit route by itself. `path` is the page's visible address.
 */
export function PreviewBanner({ lang, path }: { lang: Locale; path: string }) {
  const t = getDictionary(lang).preview
  return (
    <div
      role="status"
      data-preview-banner=""
      className="bg-ink text-bg [--focus:var(--color-on-ink)]"
    >
      <div
        className={`${PAGE_FRAME} flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3`}
      >
        <p className="text-[15px]">{t.banner}</p>
        <a
          href={previewExitUrl(path)}
          className="inline-flex min-h-11 items-center font-medium underline underline-offset-4"
        >
          {t.exit}
        </a>
      </div>
    </div>
  )
}
