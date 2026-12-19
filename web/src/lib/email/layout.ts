import type { Locale } from '@/i18n/config'
import { EMAIL_LOGO } from '@/lib/brandAssets'
import { publicUrl } from '@/lib/email/links'
import { BRAND } from '@/lib/site'

/**
 * The one look every email shares, and its plain-text twin (from
 * abcwspinania, `lib/email/layout.ts`).
 *
 * Templates describe CONTENT (a heading, paragraphs, a list of details, one
 * button); this file turns it into HTML. A change of look is one file, and
 * every value passes through `escapeHtml` in one place — a template building
 * its own HTML would sooner or later paste a visitor's name into the markup.
 *
 * Email HTML is its own dialect: tables and inline styles (desktop Outlook
 * renders with Word's engine; webmail strips `<style>`). The logo heads every
 * email on its sky (a PNG from our own site — Gmail shows no SVG), its `alt`
 * being the brand name in ink, so a client that blocks images still shows
 * whose email it is. Colours are the site's (`globals.css`): navy for
 * actions, sky only behind the logo.
 *
 * Every email also carries a `text` part: without it spam filters score the
 * message worse, and some clients show only that.
 *
 * Pure functions — tested under `node --test`.
 */

export interface EmailContent {
  lang: Locale
  /** Shown by the inbox next to the subject, before the email is opened. */
  preheader?: string
  heading: string
  /** One line the reader must not miss, in a box right under the heading. */
  callout?: string
  paragraphs: string[]
  /** Label–value rows, e.g. the data someone typed into a form. */
  details?: [label: string, value: string][]
  action?: { label: string; href: string }
  /**
   * Ready HTML and text from `renderRichText` (`email/richText.ts`) — the ONLY
   * source allowed here: it escapes every text itself. After the paragraphs.
   */
  body?: { html: string; text: string }
  /** Small print under the content, e.g. why this person got the email. */
  note?: string
  /**
   * A link at the very end of the small print — the newsletter's way out,
   * which every newsletter must carry. Escaped here like everything else.
   */
  noteLink?: { label: string; href: string }
}

export interface RenderedEmail {
  html: string
  text: string
}

// The site's palette (`app/(frontend)/globals.css`): navy, ink, sky.
export const ACCENT = '#063989'
export const INK = '#0a1a2f'
const SKY = '#0bc0f5'
const SURFACE = '#e6f4fb'
const MUTED = '#4a5b6c'
const LINE = '#d3e2ec'

const FOOTER: Record<Locale, string> = {
  pl: `${BRAND} · obozy i wyjazdy kolarskie`,
  en: `${BRAND} · cycling camps and trips`,
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** Line breaks typed into a form survive into the email instead of collapsing. */
function multiline(value: string): string {
  return escapeHtml(value).replace(/\r?\n/g, '<br>')
}

export function renderEmail(content: EmailContent): RenderedEmail {
  return { html: renderHtml(content), text: renderText(content) }
}

function renderHtml({
  lang,
  preheader,
  heading,
  callout,
  paragraphs,
  details,
  action,
  body,
  note,
  noteLink,
}: EmailContent) {
  const rows = (details ?? [])
    .map(
      ([label, value]) =>
        `<tr><td style="padding:6px 12px 6px 0;color:${MUTED};vertical-align:top;white-space:nowrap">${escapeHtml(label)}</td>` +
        `<td style="padding:6px 0;color:${INK}">${multiline(value)}</td></tr>`,
    )
    .join('')

  return `<!doctype html>
<html lang="${lang}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escapeHtml(heading)}</title></head>
<body style="margin:0;padding:0;background:${SURFACE};font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.5;color:${INK}">
${preheader ? `<div style="display:none;max-height:0;overflow:hidden">${escapeHtml(preheader)}</div>` : ''}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${SURFACE}">
<tr><td align="center" style="padding:24px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid ${LINE};border-radius:8px">
<tr><td style="padding:22px 28px;background:${SKY};border-radius:8px 8px 0 0"><img src="${escapeHtml(publicUrl() + EMAIL_LOGO.path)}" width="${EMAIL_LOGO.width}" height="${EMAIL_LOGO.height}" alt="${escapeHtml(BRAND)}" style="display:block;border:0;outline:none;font-weight:bold;font-size:20px;color:${INK}"></td></tr>
<tr><td style="padding:28px">
<h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;color:${INK}">${escapeHtml(heading)}</h1>
${callout ? `<p style="margin:0 0 18px;padding:12px 14px;border:2px solid ${ACCENT};border-radius:6px;font-weight:bold">${multiline(callout)}</p>` : ''}
${paragraphs.map((p) => `<p style="margin:0 0 14px">${multiline(p)}</p>`).join('\n')}
${body ? body.html : ''}
${rows ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 18px;font-size:15px">${rows}</table>` : ''}
${
  action
    ? `<p style="margin:20px 0"><a href="${escapeHtml(action.href)}" style="display:inline-block;background:${ACCENT};color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:6px">${escapeHtml(action.label)}</a></p>`
    : ''
}
${note ? `<p style="margin:18px 0 0;font-size:13px;color:${MUTED}">${multiline(note)}</p>` : ''}
${noteLink ? `<p style="margin:8px 0 0;font-size:13px"><a href="${escapeHtml(noteLink.href)}" style="color:${MUTED}">${escapeHtml(noteLink.label)}</a></p>` : ''}
</td></tr>
<tr><td style="padding:16px 28px;border-top:1px solid ${LINE};font-size:12px;color:${MUTED}">${escapeHtml(FOOTER[lang])}</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`
}

function renderText({
  lang,
  heading,
  callout,
  paragraphs,
  details,
  action,
  body,
  note,
  noteLink,
}: EmailContent): string {
  const parts = [
    heading,
    '',
    ...(callout ? [callout, ''] : []),
    ...paragraphs.flatMap((p) => [p, '']),
    ...(body?.text ? [body.text, ''] : []),
  ]
  if (details?.length) {
    parts.push(...details.map(([label, value]) => `${label}: ${value}`), '')
  }
  if (action) parts.push(`${action.label}: ${action.href}`, '')
  if (note) parts.push(note, '')
  if (noteLink) parts.push(`${noteLink.label}: ${noteLink.href}`, '')
  parts.push('—', FOOTER[lang])
  return parts.join('\n')
}
