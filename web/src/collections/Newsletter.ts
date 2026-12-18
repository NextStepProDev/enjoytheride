import type { CollectionConfig } from 'payload'

import { isAdmin } from '../lib/access'
import { unsubscribeHandler } from '../lib/newsletter'

const WHEN = { pickerAppearance: 'dayAndTime', displayFormat: 'd.MM.yyyy, HH:mm' } as const

/**
 * Newsletter sign-ups (stage 6, 18.12.2026; from abcwspinania's
 * `collections/Newsletter.ts`, its reasons in `.claude/rules/broadcasts-and-emails.md`).
 *
 * Apart from bookings: a different legal basis (a marketing CONSENT versus
 * the booking's contract), a different retention and a way out. Kept
 * together, the newsletter would end up going to people who only booked.
 *
 * - The consent is stored as TEXT + version (rule 16), not a bare "yes".
 * - DOUBLE OPT-IN: the footer form saves `pending` and emails a link; only
 *   `subscribed` addresses get the newsletter. Without it anyone could sign
 *   up someone else's address, and their "spam" clicks hurt the domain.
 * - Written only by the site's server action and the two buttons
 *   (`lib/newsletter.ts`): REST `create` is closed, or a POST to
 *   `/api/newsletter` could set `subscribed` and skip the confirmation.
 * - One `token` per address, for the confirmation and every unsubscribe
 *   link. Drawn anew when the address goes back to `pending`, never while
 *   subscribed — links in emails already sent keep working.
 * - An unsubscribed address STAYS (`unsubscribed` + date): proof that and
 *   when the consent was withdrawn.
 */
export const Newsletter: CollectionConfig = {
  slug: 'newsletter',
  labels: { singular: 'Zapis na newsletter', plural: 'Newsletter' },
  admin: {
    useAsTitle: 'email',
    defaultColumns: ['email', 'status', 'locale', 'createdAt'],
    group: 'Zapisy',
    description:
      'Adresy z formularza w stopce. Newsletter („Wysyłki” → odbiorcy: newsletter) dostają tylko adresy „zapisany”, czyli potwierdzone kliknięciem w link z maila. Niepotwierdzone znikają same po 7 dniach.',
  },
  access: {
    // The form writes through a server action; the panel is the only other
    // writer. A list of addresses is personal data.
    create: isAdmin,
    read: isAdmin,
    update: isAdmin,
    delete: isAdmin,
  },
  defaultSort: '-createdAt',
  endpoints: [
    // The mail client's own "Unsubscribe" (`List-Unsubscribe-Post`, RFC 8058).
    { path: '/unsubscribe', method: 'post', handler: unsubscribeHandler },
  ],
  fields: [
    {
      name: 'email',
      type: 'email',
      required: true,
      unique: true,
      index: true,
      label: 'Adres e-mail',
      admin: {
        description: 'Unikalny — powtórny zapis tego samego adresu nie tworzy drugiego wpisu.',
      },
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'pending',
      label: 'Status',
      options: [
        { label: 'czeka na potwierdzenie', value: 'pending' },
        { label: 'zapisany', value: 'subscribed' },
        { label: 'wypisany', value: 'unsubscribed' },
      ],
      admin: {
        description: 'Wypisanych nie kasujemy — trzeba móc wykazać, że i kiedy ktoś zgodę wycofał.',
      },
    },
    {
      name: 'locale',
      type: 'select',
      required: true,
      defaultValue: 'pl',
      label: 'Język',
      options: [
        { label: 'polski', value: 'pl' },
        { label: 'angielski', value: 'en' },
      ],
      admin: {
        position: 'sidebar',
        description:
          'Język strony, na której ktoś się zapisał. Angielską wersję dostaje, gdy ją dopiszesz w wysyłce.',
      },
    },
    { name: 'token', type: 'text', index: true, admin: { hidden: true } },
    {
      name: 'confirmationSentAt',
      type: 'date',
      label: 'Link potwierdzający wysłany',
      admin: { readOnly: true, position: 'sidebar', date: WHEN },
    },
    {
      name: 'confirmedAt',
      type: 'date',
      label: 'Potwierdzony',
      admin: { readOnly: true, position: 'sidebar', date: WHEN },
    },
    {
      name: 'unsubscribedAt',
      type: 'date',
      label: 'Wypisany',
      admin: { readOnly: true, position: 'sidebar', date: WHEN },
    },
    {
      name: 'consentText',
      type: 'textarea',
      required: true,
      label: 'Treść zgody',
      admin: {
        readOnly: true,
        description:
          'Dokładne brzmienie klauzuli zaakceptowanej przy zapisie, z wersją i językiem.',
      },
    },
    {
      name: 'consentDate',
      type: 'date',
      required: true,
      label: 'Data zgody',
      admin: { readOnly: true, date: WHEN },
    },
  ],
  timestamps: true,
}
