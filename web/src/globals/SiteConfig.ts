import type { GlobalConfig } from 'payload'

import { anyone, isAdmin } from '../lib/access'

/**
 * Contact details shown across the site — a global, so Agata corrects a phone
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
    description: 'Dane kontaktowe. Pokazują się na całej stronie.',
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
  ],
}
