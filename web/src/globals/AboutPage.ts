import type { GlobalConfig } from 'payload'

import { anyone, isAdmin } from '../lib/access'
import { introField, metaDescriptionField, pageHeadingField } from './pageFields'

/** Copy for "O nas" — Agata's bio and photo. */
export const AboutPage: GlobalConfig = {
  slug: 'about-page',
  label: 'O nas',
  admin: {
    group: 'Treść stron',
    description: 'Teksty wpisz w obu językach (przełącznik u góry).',
  },
  access: { read: anyone, update: isAdmin },
  fields: [
    pageHeadingField,
    introField,
    {
      name: 'photo',
      type: 'upload',
      relationTo: 'media',
      label: 'Zdjęcie',
      admin: {
        description: 'Zdjęcie profilowe — pokazuje się w całości, bez przycinania.',
      },
    },
    { name: 'content', type: 'richText', label: 'Treść', localized: true },
    metaDescriptionField,
  ],
}
