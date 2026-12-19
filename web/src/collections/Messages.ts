import type { CollectionConfig } from 'payload'

import { isAdmin, nobody } from '../lib/access'
import { CONTACT_MAX_LENGTH, CONTACT_TOPIC_OPTIONS } from '../lib/contactForm'
import { MESSAGE_STATUS_OPTIONS } from '../lib/messages'

const WHEN = { pickerAppearance: 'dayAndTime', displayFormat: 'd.MM.yyyy, HH:mm' } as const

/**
 * Messages from the contact form (19.12.2026; from abcwspinania's
 * `collections/Messages.ts`, rule 44).
 *
 * A form rather than a bare address on the page: an address is copied out
 * by hand, a form is filled in on the spot — some questions only ever get
 * asked when they cost nobody an extra step.
 *
 * A message lands IN THE DATABASE first and Agata is emailed second
 * (`lib/contactService.ts`): a failed email (Brevo's daily limit, no
 * connection) is noted on the message, which still waits here — the other
 * way round an email outage would lose questions.
 *
 * Written ONLY by the site's server action (`nobody` for create): a REST
 * `POST /api/messages` would skip the checks, the bot traps and the rate
 * limit, and the panel's "Utwórz nowy" would email Agata about herself and
 * store a clause nobody ticked. abcwspinania closed its panel the same way
 * (10.10.2026) but leaves REST open to visitors; here the action is the
 * only way in.
 * Read, change and delete are the panel's only — names, addresses, phones.
 */
export const Messages: CollectionConfig = {
  slug: 'messages',
  labels: { singular: 'Wiadomość', plural: 'Wiadomości' },
  admin: {
    useAsTitle: 'name',
    group: 'Kontakt',
    defaultColumns: ['name', 'topic', 'trip', 'status', 'createdAt'],
    listSearchableFields: ['name', 'email', 'phone'],
    description:
      'Wiadomości z formularza na stronie „Kontakt”, najnowsze u góry. Odpowiadasz mailem — ' +
      'odpowiedź na powiadomienie trafia od razu do osoby, która pisała. Usuwają się same ' +
      'po 12 miesiącach.',
    components: {
      beforeListTable: ['/components/admin/NewMessagesNotice#NewMessagesNotice'],
    },
  },
  defaultSort: '-createdAt',
  access: {
    create: nobody,
    read: isAdmin,
    update: isAdmin,
    delete: isAdmin,
  },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'name',
          type: 'text',
          required: true,
          maxLength: CONTACT_MAX_LENGTH.name,
          label: 'Imię i nazwisko',
          admin: { readOnly: true },
        },
        {
          name: 'email',
          type: 'email',
          required: true,
          label: 'E-mail',
          admin: { readOnly: true },
        },
        {
          name: 'phone',
          type: 'text',
          maxLength: CONTACT_MAX_LENGTH.phone,
          label: 'Telefon',
          admin: { readOnly: true },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'topic',
          type: 'select',
          label: 'Czego dotyczy',
          options: CONTACT_TOPIC_OPTIONS,
          admin: { readOnly: true },
        },
        {
          name: 'trip',
          type: 'relationship',
          relationTo: 'trips',
          label: 'Wyjazd',
          admin: {
            readOnly: true,
            description: 'Wybrany przez osobę piszącą albo sam, gdy pisała ze strony wyjazdu.',
          },
        },
      ],
    },
    {
      name: 'message',
      type: 'textarea',
      required: true,
      maxLength: CONTACT_MAX_LENGTH.message,
      label: 'Treść',
      admin: { readOnly: true, rows: 8 },
    },
    {
      name: 'notes',
      type: 'textarea',
      label: 'Notatki (tylko dla Ciebie)',
      admin: { description: 'Np. „oddzwoniłam 20.12, wyśle zapis”. Nie wychodzą do nikogo.' },
    },

    // --- sidebar ---
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'new',
      index: true,
      label: 'Status',
      options: [...MESSAGE_STATUS_OPTIONS],
      admin: {
        position: 'sidebar',
        description: 'Nowe są liczone nad listą. Zmień na „załatwiona”, gdy odpowiesz.',
      },
    },
    {
      name: 'emailIssue',
      type: 'textarea',
      label: 'Powiadomienie, które nie doszło',
      admin: {
        position: 'sidebar',
        readOnly: true,
        condition: (data) => Boolean(data?.emailIssue),
        description: 'Mail do Ciebie o tej wiadomości nie wyszedł — ale wiadomość jest tutaj.',
      },
    },
    {
      name: 'locale',
      type: 'select',
      label: 'Język',
      required: true,
      defaultValue: 'pl',
      options: [
        { label: 'polski', value: 'pl' },
        { label: 'angielski', value: 'en' },
      ],
      admin: {
        position: 'sidebar',
        readOnly: true,
        description: 'Strona, z której pisała ta osoba — w tym języku warto odpowiedzieć.',
      },
    },
    {
      name: 'consentText',
      type: 'textarea',
      required: true,
      label: 'Potwierdzenie polityki prywatności (treść i wersja)',
      admin: {
        position: 'sidebar',
        readOnly: true,
        description: 'Dokładnie ta treść, którą osoba zaznaczyła pod formularzem.',
      },
    },
    {
      name: 'consentDate',
      type: 'date',
      required: true,
      label: 'Data potwierdzenia',
      admin: { position: 'sidebar', readOnly: true, date: WHEN },
    },
  ],
  timestamps: true,
}
