/**
 * Does a visitor's message carry a web address? The rule is the same in
 * next-step-pro-climbing (`WebAddress.java`), abcwspinania and enjoytheride:
 * a change here belongs in all three.
 *
 * Until 1.01.2027 only `https://` and `www.` counted, and spam came through
 * with a bare domain — which a mail program turns into a link all the same.
 */

const SCHEME = /https?:\/\/|\bwww\./i

/**
 * The endings that make "word.ending" an address. A list, not "any letters
 * after a dot": people forget the space after a full stop ("dobry.chcę") and
 * write "m.in.", and a customer must not be told to remove a link that is not
 * there.
 */
const ENDINGS =
  'com|net|org|info|biz|edu|gov|mobi|pl|eu|de|uk|us|cz|sk|fr|nl|ch|ru|ua|cn|jp|io|ai|ly|gl|gg|cc|tv|pw|' +
  'xyz|top|online|site|website|shop|store|club|vip|pro|app|dev|tech|live|link|click|space|blog|page|' +
  'icu|cyou|sbs|agency|digital|media|email|cloud|world|life|today|fun|bet|casino|finance|loan'

/** Endings that are also everyday words: an address only with a path after them ("t.me/x"). */
const WORD_ENDINGS = 'co|me|to|it|is|in|at|be|by|es|se|so|am|la|no|do|my|id|st|sh|ws|art'

/**
 * Lower case or ALL CAPS, never "Info": a capital after the dot is the next
 * sentence written without a space.
 */
const DOMAIN = new RegExp(
  `[\\p{L}\\p{N}]\\.(?:(?:${ENDINGS}|${ENDINGS.toUpperCase()})(?![\\p{L}\\p{N}])` +
    `|(?:${WORD_ENDINGS}|${WORD_ENDINGS.toUpperCase()})/[\\p{L}\\p{N}])`,
  'u',
)

/** An e-mail address is allowed, so it must not count as its own domain. */
const EMAIL = /[\w.%+-]{1,64}@[\w-]+(?:\.[\w-]+)+/g

export function hasWebAddress(text: string): boolean {
  return SCHEME.test(text) || DOMAIN.test(text.replace(EMAIL, ' '))
}
