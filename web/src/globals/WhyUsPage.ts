import type { GlobalConfig } from 'payload'

import { anyone, isAdmin } from '../lib/access'
import { introField, metaDescriptionField, pageHeadingField } from './pageFields'

/** Copy for "Dlaczego z nami?" — the reasons to ride with Enjoy the Ride. */
export const WhyUsPage: GlobalConfig = {
  slug: 'why-us-page',
  label: 'Dlaczego z nami?',
  admin: {
    group: 'Treść stron',
    description: 'Teksty wpisz w obu językach (przełącznik u góry).',
  },
  access: { read: anyone, update: isAdmin },
  fields: [
    pageHeadingField,
    introField,
    {
      // Rows shared by both languages, texts per language: the English page
      // shows a reason once its English texts are filled in (lib/pageContent.ts).
      name: 'reasons',
      type: 'array',
      label: 'Powody',
      labels: { singular: 'Powód', plural: 'Powody' },
      admin: { description: 'Kolejność tutaj = kolejność na stronie (przeciągnij, żeby zmienić).' },
      fields: [
        { name: 'title', type: 'text', label: 'Nagłówek', localized: true },
        { name: 'description', type: 'textarea', label: 'Opis', localized: true },
        { name: 'image', type: 'upload', relationTo: 'media', label: 'Zdjęcie (opcjonalnie)' },
      ],
    },
    metaDescriptionField,
  ],
}
