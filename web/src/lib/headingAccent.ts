/** More words than this and the colour is no accent: it took a whole line (24.12.2026). */
const MAX_WORDS = 3
const MAX_LENGTH = 80

/**
 * The home page heading's ending in the accent colour. WHICH words, Agata
 * decides by what she types there: the last two of any sentence, taken by the
 * code, would be "sun is" in "where the sun is". The code only keeps it short.
 * It replaces Payload's own check, `maxLength` included (rule 46).
 */
export function validateHeadingAccent(value: string | null | undefined): true | string {
  const text = value?.trim() ?? ''
  if (text.length > MAX_LENGTH) return `Najwyżej ${MAX_LENGTH} znaków.`
  // A dash standing alone is not a word.
  const words = text.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word))
  return (
    words.length <= MAX_WORDS ||
    `W kolorze najwyżej ${MAX_WORDS} słowa — resztę zdania wpisz w polu „Nagłówek — początek”.`
  )
}
