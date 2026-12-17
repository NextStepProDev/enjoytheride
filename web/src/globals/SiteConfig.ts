import type { GlobalConfig } from 'payload'

import { anyone, isAdmin } from '../lib/access'
import { digitsOnly, validateNip, validatePostalCode, validateRegon } from '../lib/companyFields'

/**
 * Contact and company details shown across the site — a global, so Agata corrects a phone
 * number in the panel instead of waiting for a deploy. An empty field renders
 * NO link (never a broken `tel:`/`mailto:`).
 *
 * ⚠️ A global's slug must not end in "s": Payload strips it to name the type
 * (`site-settings` → `SiteSetting`).
 */
export const SiteConfig: GlobalConfig = {
  slug: 'site-config',
  label: 'Ustawienia serwisu',
  admin: {
    group: 'Ustawienia',
    description: 'Dane kontaktowe i dane firmy. Pokazują się na całej stronie.',
  },
  access: {
    read: anyone,
    update: isAdmin,
  },
  fields: [
    {
      name: 'email',
      type: 'email',
      label: 'E-mail kontaktowy',
    },
    {
      name: 'phone',
      type: 'text',
      label: 'Telefon',
      admin: { description: 'Tak jak ma się wyświetlać, np. „+48 600 100 200”.' },
    },
    {
      name: 'instagram',
      type: 'text',
      label: 'Instagram (pełny adres)',
    },
    {
      name: 'facebook',
      type: 'text',
      label: 'Facebook (pełny adres)',
    },
    {
      // The legal identity of the organiser: the footer, the contract (stage
      // 3) and the privacy policy (stage 4) all read it from here. NOT
      // localised — a company's name and numbers are the same in English.
      name: 'company',
      type: 'group',
      label: 'Dane firmy',
      admin: {
        description:
          'Jak w CEIDG. Pokazują się w stopce strony, w umowach i w polityce prywatności.',
      },
      fields: [
        {
          name: 'name',
          type: 'text',
          label: 'Pełna nazwa firmy',
          admin: {
            description: 'Razem z imieniem i nazwiskiem właścicielki, dokładnie tak jak w CEIDG.',
          },
        },
        {
          type: 'row',
          fields: [
            { name: 'street', type: 'text', label: 'Ulica i numer', admin: { width: '50%' } },
            {
              name: 'postalCode',
              type: 'text',
              label: 'Kod pocztowy',
              validate: validatePostalCode,
              admin: { width: '20%', placeholder: '00-000' },
            },
            { name: 'city', type: 'text', label: 'Miejscowość', admin: { width: '30%' } },
          ],
        },
        {
          type: 'row',
          fields: [
            {
              name: 'nip',
              type: 'text',
              label: 'NIP',
              validate: validateNip,
              hooks: { beforeValidate: [({ value }) => digitsOnly(value)] },
              admin: { width: '50%' },
            },
            {
              name: 'regon',
              type: 'text',
              label: 'REGON',
              validate: validateRegon,
              hooks: { beforeValidate: [({ value }) => digitsOnly(value)] },
              admin: { width: '50%' },
            },
          ],
        },
        {
          name: 'tourismRegister',
          type: 'text',
          label: 'Numer wpisu do rejestru organizatorów turystyki',
          admin: {
            description:
              'Z rejestru marszałka województwa (nie z CEIDG). Wymagany w umowie i na stronie.',
          },
        },
      ],
    },
  ],
}
