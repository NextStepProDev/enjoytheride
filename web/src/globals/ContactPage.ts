import type { GlobalConfig } from 'payload'

import { draftablePage } from './draftablePage'
import { metaDescriptionField, pageHeadingField } from './pageFields'

/**
 * Copy for "Kontakt". The e-mail, phone and social profiles are NOT here —
 * they come from "Ustawienia serwisu", the one place the footer reads too.
 */
export const ContactPage: GlobalConfig = draftablePage('contact-page', {
  label: 'Kontakt',
  admin: {
    group: 'Treść stron',
    description:
      'Tekst strony kontaktowej. E-mail, telefon i profile społecznościowe są w ' +
      '„Ustawieniach serwisu” — pokazują się tu same.',
  },
  fields: [
    pageHeadingField,
    { name: 'content', type: 'richText', label: 'Treść', localized: true },
    metaDescriptionField,
  ],
})
