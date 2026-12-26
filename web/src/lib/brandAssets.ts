/**
 * Agata's logo: HER files, byte for byte (the originals: `design/logo/` at the
 * repository root; `brandAssets.test.ts` compares them). The sky ground and its
 * margin are part of the logo: until 26.12.2026 the code drew a ground of its own
 * around the bare letters, wider than hers. Never crop, recolour or pad it.
 * `width` and `height` are the files' own, so the page never jumps.
 *
 * Files in `public/` are cached a week WITHOUT `immutable` (rule 29): a new
 * drawing gets a new file name.
 */
export const LOGO = {
  /** White letters, navy tagline, on its own sky ground: the header, the panel. */
  color: { src: '/logo/original-color.svg', width: 3171, height: 2276 },
  /** All white, no ground — on navy and photos. */
  white: { src: '/logo/original-white.svg', width: 3171, height: 2276 },
} as const

/** The languages' flags in the header — pictures, so their colours are their own (rule 34). */
export const FLAG = { pl: '/images/flag-pl.svg', en: '/images/flag-gb.svg' } as const

/**
 * For emails (Gmail shows no SVG): her PNG with the ground, on the email's white.
 * `public/logo/email.png` stays only for the emails sent before 0.39.5.
 */
export const EMAIL_LOGO = { path: '/logo/original-color.png', width: 170, height: 122 }

/**
 * The link preview (Open Graph), 1200 × 630: her PNG whole and only made smaller,
 * in the middle of a plain white picture. Linked itself, in its own shape,
 * Facebook would cut its top and bottom off.
 */
export const OG_IMAGE = { path: '/logo/original-link.png', width: 1200, height: 630 }
/** Where the logo lies in it. */
export const OG_LOGO = { left: 212, top: 37, width: 775, height: 556 }

// The contract's logo (`public/logo/original-color.png`) is read by
// `contractPdf.ts` with a LITERAL path — see there.
