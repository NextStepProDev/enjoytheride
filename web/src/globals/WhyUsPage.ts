import type { GlobalConfig } from 'payload'

import { draftablePage } from './draftablePage'
import { introField, metaDescriptionField, pageHeadingField } from './pageFields'

/** Copy for "Dlaczego z nami?" — the reasons to ride with Enjoy the Ride. */
export const WhyUsPage: GlobalConfig = draftablePage('why-us-page', {
  label: 'Dlaczego z nami?',
  admin: {
    group: 'Treść stron',
    description: 'Teksty wpisz w obu językach (przełącznik u góry).',
  },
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
        {
          name: 'description',
          type: 'textarea',
          label: 'Opis',
          localized: true,
          admin: {
            description:
              'Pusta linia = nowy akapit. Linia zaczynająca się od „- ” to punkt listy ' +
              '(kilka takich linii pod sobą = jedna lista).',
          },
        },
        {
          name: 'image',
          type: 'upload',
          relationTo: 'media',
          label: 'Zdjęcie (opcjonalnie)',
          admin: {
            description:
              'Powody ze zdjęciem układają się na przemian: zdjęcie po lewej, w następnym ' +
              'po prawej. Zdjęcie jest kadrowane do 4:3 wokół punktu ostrości z biblioteki.',
          },
        },
      ],
    },
    {
      // Behind the "Ruszamy?" card at the end of the page, darkened only where
      // its white text stands (`.photo-scrim`, `components/pages/WhyUsPage.tsx`).
      name: 'ctaPhoto',
      type: 'upload',
      relationTo: 'media',
      label: 'Zdjęcie pod „Ruszamy?” (opcjonalnie)',
      admin: {
        description:
          'Tło karty na końcu strony. Zdjęcie jest przyciemnione tylko pod napisem, żeby ' +
          'był czytelny — najlepiej krajobraz bez ważnych szczegółów na środku. Bez zdjęcia ' +
          'karta jest po prostu granatowa.',
      },
    },
    metaDescriptionField,
  ],
})
