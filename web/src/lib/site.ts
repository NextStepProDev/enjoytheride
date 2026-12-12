/**
 * Constants that must be known without a database (build time, `metadataBase`,
 * the sitemap). Contact details go to the `site-config` global, so Agata
 * changes them in the panel without a deploy.
 *
 * The domain is not bought yet: it arrives as NEXT_PUBLIC_SITE_URL, baked into
 * the image from the SITE_URL repository variable (see deploy/nginx.conf).
 */
export const BRAND = 'Enjoy the Ride'

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'
