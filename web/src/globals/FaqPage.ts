import type { GlobalConfig } from 'payload'

import { anyone, isAdmin } from '../lib/access'
import { introField, metaDescriptionField, pageHeadingField } from './pageFields'

/**
 * Frequently asked questions — an array in a global, not a collection: the
 * order is set by dragging rows, and there is no list of separate entries to
 * click through. The questions render as `<details>`, so the answers are in
 * the HTML for search engines (rule 8).
 */
export const FaqPage: GlobalConfig = {
  slug: 'faq-page',
  label: 'FAQ',
  admin: {
    group: 'Treść stron',
    description: 'Najczęściej zadawane pytania. Teksty wpisz w obu językach (przełącznik u góry).',
  },
  access: { read: anyone, update: isAdmin },
  fields: [
    pageHeadingField,
    introField,
    {
      // NOT required: a required localised field would refuse to save the
      // English version until every new Polish question is translated.
      // Incomplete rows are skipped on the page instead (lib/pageContent.ts).
      name: 'questions',
      type: 'array',
      label: 'Pytania',
      labels: { singular: 'Pytanie', plural: 'Pytania' },
      admin: {
        description:
          'Kolejność tutaj = kolejność na stronie (przeciągnij, żeby zmienić). Pytanie bez ' +
          'odpowiedzi w danym języku się nie pokazuje.',
      },
      fields: [
        { name: 'question', type: 'text', label: 'Pytanie', localized: true },
        { name: 'answer', type: 'richText', label: 'Odpowiedź', localized: true },
      ],
    },
    metaDescriptionField,
  ],
}
