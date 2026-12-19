import { LOGO } from '@/lib/brandAssets'
import { BRAND } from '@/lib/site'

/**
 * Agata's logo in the panel (`admin.components.graphics`), in place of
 * Payload's. The login screen gets the logo as drawn — white letters and a
 * navy tagline on its sky — so it reads in the panel's light and dark
 * themes alike; the small mark above each page is the favicon's "E".
 *
 * Plain `<img>`: Payload renders these outside Next's image pipeline, and the
 * files are static (`public/logo/`).
 */
export function BrandLogo() {
  return (
    <span
      style={{
        display: 'inline-block',
        padding: '18px 22px',
        borderRadius: 12,
        background: '#0bc0f5',
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- a static file inside Payload's UI */}
      <img
        src={LOGO.color.src}
        width={240}
        height={Math.round((240 * LOGO.color.height) / LOGO.color.width)}
        alt={BRAND}
        style={{ display: 'block' }}
      />
    </span>
  )
}

export function BrandIcon() {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a static file inside Payload's UI
    <img
      src="/logo/icon-180.png"
      width={28}
      height={28}
      alt={BRAND}
      style={{ display: 'block', borderRadius: 6 }}
    />
  )
}
