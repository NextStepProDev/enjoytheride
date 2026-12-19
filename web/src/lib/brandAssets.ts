/**
 * Agata's logo as served from `public/logo/` (the originals: `design/logo/`
 * at the repository root). The SVGs' sizes are their own `viewBox`, so
 * `width` and `height` keep the drawing's shape and the page never jumps.
 *
 * Files in `public/` are cached a week WITHOUT `immutable` (rule 29): a new
 * drawing gets a new file name.
 */
export const LOGO = {
  /** "ENJOY THE / RIDE!" in navy, no tagline — the header. */
  navy: { src: '/logo/logo-navy.svg', width: 3032, height: 1551 },
  /** White letters, navy tagline — on the sky footer, as it was drawn. */
  color: { src: '/logo/logo-color.svg', width: 3032, height: 2136 },
  /** All white — on navy and photos. */
  white: { src: '/logo/logo-white.svg', width: 3032, height: 2136 },
} as const

/**
 * PNG for emails (Gmail shows no SVG): the colour logo, 440 px wide, shown at
 * 160 × 113 — sharp on a retina screen.
 */
export const EMAIL_LOGO = { path: '/logo/email.png', width: 160, height: 113 }

/** The link preview (Open Graph): the logo on sky, 1200 × 630. */
export const OG_IMAGE = { path: '/logo/og.png', width: 1200, height: 630 }

// The contract's logo (`public/logo/contract.png`, navy with the tagline) is
// read by `contractPdf.ts` with a LITERAL path — see there.
