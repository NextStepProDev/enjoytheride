/** Where the title face is served (`app/(frontend)/title-font.woff2/route.ts`). */
export const TITLE_FONT = '/title-font.woff2'

/**
 * Whether every character of a title is in Twigs. Of the Polish letters it has only
 * "ó", so "Polityka prywatności" stays whole in the headings' usual face: one letter of
 * another typeface inside a word looks like a mistake (decided 28.12.2026, Mateusz).
 */
export const inTitleFace = (text: string) =>
  /^[\x20-\x7a\u00a0-\u00b5\u00b7-\u00ff\u2010-\u2014\u2018\u2019\u201c\u201d€]*$/.test(text)
