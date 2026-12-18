import type { GlobalConfig } from 'payload'

import { isAdmin, publishedOrAdmin } from '../lib/access'
import { pagePreviewUrl, type PreviewPage } from '../lib/previewPaths'

/**
 * Drafts for a content page: "Zapisz szkic" keeps the text off the site until
 * "Opublikuj", and "Podgląd" shows the saved draft on the real page
 * (`/api/draft-preview?page=…`). The page must also be in `PREVIEW_PAGES`
 * (`lib/previewPaths.ts`) — the `PreviewPage` type enforces it.
 *
 * A draft save writes ONLY a version; the global's own row — what the site
 * reads (`getPageContent`) — keeps the published text (Payload's global
 * `update`, checked in 3.96).
 *
 * Read access is `publishedOrAdmin`, not `anyone`: with drafts on, the REST API
 * answers `?draft=true` with the latest draft for whoever passes `read`.
 */
export function draftablePage(
  slug: PreviewPage,
  config: Omit<GlobalConfig, 'slug' | 'access' | 'versions'>,
): GlobalConfig {
  return {
    ...config,
    slug,
    admin: {
      ...config.admin,
      // The SAVED draft — unsaved changes are not in it.
      preview: (_doc, { locale }) => pagePreviewUrl(slug, locale),
    },
    versions: { drafts: true },
    access: { read: publishedOrAdmin, update: isAdmin, readVersions: isAdmin },
  }
}
