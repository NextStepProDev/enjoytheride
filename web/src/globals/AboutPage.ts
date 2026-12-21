import type { GlobalConfig } from 'payload'

import { draftablePage } from './draftablePage'
import { introField, metaDescriptionField, pageHeadingField } from './pageFields'

/**
 * "O nas" — the page's heading and intro, then the PEOPLE (21.12.2026; Agata
 * first, more can join): each a band of its own, light blue and white in
 * turn, like the reasons on "Dlaczego z nami?". Rows are shared by both
 * languages, texts per language — and a person with no English text shows
 * in Polish on the English page (decided 21.12.2026, Mateusz: a person must
 * never vanish for want of a translation). One photo stands beside the text,
 * cropped to a portrait; with a second both stand turned and overlapping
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
      name: 'people',
      type: 'array',
      label: 'Osoby',
      labels: { singular: 'Osoba', plural: 'Osoby' },
      admin: {
        description:
          'Każda osoba to osobny pas na stronie (błękitny i biały na zmianę). Kolejność tutaj = ' +
          'kolejność na stronie (przeciągnij, żeby zmienić). Osoba bez tekstu po angielsku ' +
          'pokazuje się na angielskiej stronie po polsku.',
      },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'name',
              type: 'text',
              label: 'Imię i nazwisko',
              admin: { width: '50%' },
            },
            {
              name: 'role',
              type: 'text',
              label: 'Rola (np. „Założycielka, przewodniczka”)',
              localized: true,
              admin: { width: '50%' },
            },
          ],
        },
        { name: 'bio', type: 'richText', label: 'Opis', localized: true },
        {
          name: 'photo',
          type: 'upload',
          relationTo: 'media',
          label: 'Zdjęcie',
          admin: {
            description:
              'Stoi obok tekstu, przycięte do pionu wokół punktu skupienia. Razem z drugim ' +
              'zdjęciem oba stają lekko obrócone.',
          },
        },
        {
          name: 'secondPhoto',
          type: 'upload',
          relationTo: 'media',
          label: 'Drugie zdjęcie',
          admin: {
            description:
              'Opcjonalne. Leży na pierwszym, z przodu i niżej — np. osoba na rowerze, a pierwsze to krajobraz.',
          },
        },
      ],
    },
    metaDescriptionField,
  ],
})
