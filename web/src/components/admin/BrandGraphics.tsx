import { LOGO } from '@/lib/brandAssets'
import { BRAND } from '@/lib/site'

/**
 * Agata's logo in the panel (`admin.components.graphics`), in place of
 * Payload's. The login screen gets the logo as drawn, on its own white ground
 * (no padding or corners of ours), so it reads in the panel's light and dark
 * themes alike; the small mark above each page is the favicon's "E".
 *
 * Plain `<img>`: Payload renders these outside Next's image pipeline, and the
 * files are static (`public/logo/`).
 */
export function BrandLogo() {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a static file inside Payload's UI
    <img
      src={LOGO.src}
      width={LOGO.width}
      height={LOGO.height}
      alt={BRAND}
      style={{ display: 'block', width: 284, height: 'auto' }}
    />
  )
}

export function BrandIcon() {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a static file inside Payload's UI
    <img
      src="/logo/gradient-icon-180.png"
      width={28}
      height={28}
      alt={BRAND}
      style={{ display: 'block' }}
    />
  )
}
