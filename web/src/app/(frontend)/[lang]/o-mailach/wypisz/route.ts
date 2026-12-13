import { DEFAULT_LOCALE, hasLocale, localePath } from '@/i18n/config'
import { SERVICE_EMAILS } from '@/lib/seo'

type Params = Promise<{ lang: string }>

/**
 * `SERVICE_EMAILS_UNSUBSCRIBE_PATH` — the unsubscribe header of every email
 * points here (from abcwspinania, `o-mailach/wypisz/route.ts`).
 *
 * GET (a person clicking): 303 to the page that explains these emails, in the
 * language of the address (`/o-mailach/wypisz` is rewritten to `/pl/…` by the
 * proxy, `/en/o-mailach/wypisz` stays English).
 *
 * POST (Gmail's one-click, RFC 8058 — Brevo adds `List-Unsubscribe-Post`): a
 * plain 200 that changes nothing. There is no list to leave, and refusing
 * would only make Gmail retry or warn.
 */
export async function GET(_request: Request, { params }: { params: Params }) {
  const { lang } = await params
  const locale = hasLocale(lang) ? lang : DEFAULT_LOCALE
  // A relative Location: the host is whatever nginx passed on.
  return new Response(null, {
    status: 303,
    headers: { Location: localePath(locale, SERVICE_EMAILS[locale]) },
  })
}

export function POST() {
  return new Response(null, { status: 200 })
}
