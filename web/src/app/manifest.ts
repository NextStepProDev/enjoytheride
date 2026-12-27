import type { MetadataRoute } from 'next'

import { BRAND } from '@/lib/site'

/**
 * The web manifest — what Android shows when the site is added to the home
 * screen: the logo's "E" on white (Agata's favicon files, `design/logo/`).
 * An ordinary site, not an app: `display: browser`. Colours are the site's
 * (`globals.css` holds the same values as tokens).
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: BRAND,
    short_name: BRAND,
    start_url: '/',
    display: 'browser',
    background_color: '#f5f9fc',
    theme_color: '#0bc0f5',
    icons: [{ src: '/logo/gradient-icon-196.png', sizes: '196x196', type: 'image/png' }],
  }
}
