/**
 * The site's horizontal frame — header, footer, preview banner and every
 * page use THIS one, so every page's heading starts on the logo's line
 * (18.12.2026: narrow pages used to centre a 768 px column, and the heading
 * jumped sideways from one menu item to the next). Reading width is the
 * text's own `max-w-*`, left aligned inside this frame — never a centred
 * column.
 */
export const PAGE_FRAME = 'mx-auto w-full max-w-7xl px-5 sm:px-8 xl:px-12'
