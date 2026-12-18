import type { GlobalConfig } from 'payload'

import { draftablePage } from './draftablePage'
import { introField, metaDescriptionField, pageHeadingField } from './pageFields'

/**
 * Copy for "O nas" — Agata's bio and photos: one photo shows whole; with a
 * second one both stand beside the text, slightly turned and overlapping
 * (`components/TiltedPhotos.tsx`, 18.12.2026).
 */
export const AboutPage: GlobalConfig = draftablePage('about-page', {
  label: 'O nas',
  admin: {
    group: 'Treść stron',
    description: 'Teksty wpisz w obu językach (przełącznik u góry).',
  },
  fields: [
    pageHeadingField,
    introField,
    {
      name: 'photo',
      type: 'upload',
      relationTo: 'media',
      label: 'Zdjęcie',
      admin: {
        description:
          'Samo — pokazuje się w całości, bez przycinania. Razem z drugim zdjęciem oba stają obok tekstu, lekko obrócone, przycięte do pionu wokół punktu skupienia.',
      },
    },
    {
      name: 'secondPhoto',
      type: 'upload',
      relationTo: 'media',
      label: 'Drugie zdjęcie',
      admin: {
        description:
          'Opcjonalne. Leży na pierwszym, z przodu i niżej — np. Agata na rowerze, a pierwsze to krajobraz.',
      },
    },
    { name: 'content', type: 'richText', label: 'Treść', localized: true },
    metaDescriptionField,
  ],
})
