import type { GlobalConfig } from 'payload'

import { validateHeadingAccent } from '../lib/headingAccent'
import { draftablePage } from './draftablePage'
import { metaDescriptionField } from './pageFields'

/**
 * The home page's first screen: a big heading whose ENDING is in the accent
 * colour (two fields, so Agata chooses where the colour starts), a line under
 * it and the background photo. The drone video (mid-January 2027) will come
 * as one more field here; until then the photo is the whole background.
 *
 * Every field optional: an empty heading falls back to the site's name, and
 * the page lists the coming trips either way.
 */
export const HomePage: GlobalConfig = draftablePage('home-page', {
  label: 'Strona główna',
  admin: {
    group: 'Treść stron',
    description:
      'Pierwszy ekran strony: duży napis na zdjęciu i krótki tekst. Teksty wpisz w obu językach (przełącznik u góry). Najbliższe wyjazdy pokazują się same.',
  },
  fields: [
    {
      name: 'heading',
      type: 'text',
      label: 'Nagłówek — początek',
      localized: true,
      maxLength: 80,
      admin: { description: 'Np. „Wyjazdy rowerowe tam,”. Puste = nazwa strony „Enjoy the Ride”.' },
    },
    {
      name: 'headingAccent',
      type: 'text',
      label: 'Nagłówek — końcówka w kolorze',
      localized: true,
      maxLength: 80,
      validate: validateHeadingAccent,
      admin: {
        description:
          'Ostatnie słowa tego samego zdania, np. „gdzie słońce”. Najlepiej dwa, najwyżej trzy: kolor ma wyróżniać końcówkę, a nie całą linijkę.',
      },
    },
    {
      name: 'lead',
      type: 'textarea',
      label: 'Tekst pod nagłówkiem',
      localized: true,
      maxLength: 300,
      admin: { description: 'Jedno, dwa zdania.' },
    },
    {
      name: 'heroImage',
      type: 'upload',
      relationTo: 'media',
      label: 'Zdjęcie w tle',
      admin: {
        description:
          'Poziome, w dobrej jakości. Napis leży w lewej dolnej części — ustaw punkt skupienia (w Mediach) na tym, co ma być widać. Do czasu filmu z drona.',
      },
    },
    metaDescriptionField,
  ],
})
