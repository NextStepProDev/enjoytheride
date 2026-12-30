import type { GlobalConfig } from 'payload'

import { anyone, isAdmin } from '../lib/access'
import { validateLogo, validatePartnerUrl } from '../lib/partners'

/**
 * The partners whose logos stand at the end of the home page (Agata's wish,
 * 30.12.2026). A list of its own and not a part of the home page's texts: the same
 * logos may be wanted on another page. An empty list shows nothing.
 */
export const PartnerList: GlobalConfig = {
  slug: 'partner-list',
  label: 'Partnerzy',
  admin: {
    group: 'Treść',
    description:
      'Loga na dole strony głównej, w tej kolejności (przeciągnij, żeby ją zmienić). ' +
      'Pusta lista = sekcji nie widać. Zmiana pojawia się na stronie do 5 minut.',
  },
  access: {
    read: anyone,
    update: isAdmin,
  },
  fields: [
    {
      name: 'partners',
      type: 'array',
      label: 'Partnerzy',
      labels: { singular: 'Partner', plural: 'Partnerzy' },
      fields: [
        {
          name: 'name',
          type: 'text',
          label: 'Nazwa',
          required: true,
          admin: { description: 'Nie widać jej obok logo: czytają ją Google i czytniki ekranu.' },
        },
        {
          name: 'logo',
          type: 'upload',
          relationTo: 'media',
          label: 'Logo',
          // Not `required`: the column would refuse an empty value, and with it the
          // deletion of the file from Media, with an error nobody understands.
          validate: validateLogo,
          admin: {
            description:
              'Najlepiej SVG albo PNG. Logo stoi na białym tle, więc biała wersja byłaby ' +
              'niewidoczna: wgraj kolorową albo ciemną.',
          },
        },
        {
          name: 'url',
          type: 'text',
          label: 'Strona partnera (pełny adres)',
          validate: validatePartnerUrl,
          admin: { description: 'Puste = logo nie jest linkiem.' },
        },
      ],
    },
  ],
}
