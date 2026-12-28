/**
 * Agata's logo: HER files, byte for byte (the originals: `design/logo/` at the
 * repository root; `brandAssets.test.ts` compares them). Since 27.12.2026 letters in a
 * gradient from navy to sky on white, everywhere but the footer (28.12.2026: there her
 * white one, on navy). The white ground and its margin are part of it. Never crop,
 * recolour or pad it. `width` and `height` are the file's own, so the page never jumps.
 *
 * Files in `public/` are cached a week WITHOUT `immutable` (rule 29): a new
 * drawing gets a new file name.
 */
export const LOGO = { src: '/logo/gradient.svg', width: 3171, height: 1691 } as const

/** Her white letters, no ground of their own: the footer's navy only. */
export const LOGO_WHITE = { src: '/logo/white.svg', width: 3171, height: 1691 } as const

/** The languages' flags in the header — pictures, so their colours are their own (rule 34). */
export const FLAG = { pl: '/images/flag-pl.svg', en: '/images/flag-gb.svg' } as const

/**
 * For emails (Gmail shows no SVG): her PNG, on the email's white. `email.png` and
 * `original-color.png` stay in `public/logo/` only for the emails sent before
 * 0.39.5 and 0.41.0.
 */
export const EMAIL_LOGO = { path: '/logo/gradient.png', width: 170, height: 91 }

/**
 * The link preview (Open Graph), 1200 × 630: her PNG whole and only made smaller,
 * in the middle of a plain white picture. Linked itself, in its own shape,
 * Facebook would cut its top and bottom off.
 */
export const OG_IMAGE = { path: '/logo/gradient-link.png', width: 1200, height: 630 }
/** Where the logo lies in it. */
export const OG_LOGO = { left: 120, top: 59, width: 960, height: 512 }

// The contract's logo (`public/logo/gradient.png`) is read by
// `contractPdf.ts` with a LITERAL path — see there.
