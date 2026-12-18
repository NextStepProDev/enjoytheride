import type { CollectionConfig } from 'payload'

import { isAdmin } from '../lib/access'
import { privateFilesDir } from '../lib/privateFiles'

/**
 * Files for the panel's eyes only — the organiser's stamp and signature that
 * goes into every contract ("Umowy", `globals/ContractConfig.ts`). Not in
 * `Media`: Media is public (the site shows it), and a signature anyone could
 * download is one anyone could paste. From abcwspinania.
 *
 * Read only by a panel account — Payload checks this rule when it serves
 * `/api/private-files/file/…`. Deliberately WITHOUT the two entries an upload
 * collection usually needs (rule 19): no `next/image` pattern and no nginx
 * cache block — nothing here is shown on the site, and caching it would be
 * the opposite of the point (`private, no-store`).
 */
export const PrivateFiles: CollectionConfig = {
  slug: 'private-files',
  labels: { singular: 'Plik prywatny', plural: 'Pliki prywatne' },
  admin: {
    group: 'Ustawienia',
    description:
      'Pliki widoczne tylko w panelu, np. pieczątka z podpisem do umów. Strona ich nie pokazuje.',
  },
  access: {
    read: isAdmin,
    create: isAdmin,
    update: isAdmin,
    delete: isAdmin,
  },
  upload: {
    staticDir: privateFilesDir(),
    mimeTypes: ['image/png', 'image/jpeg'],
    crop: false,
    focalPoint: false,
    // Payload sends a file with no Cache-Control, and Cloudflare keeps an
    // image without one at its edge — the panel's own download would then be
    // served to anyone asking for the same address. Never cached, anywhere.
    modifyResponseHeaders: ({ headers }) => {
      headers.set('Cache-Control', 'private, no-store')
      return headers
    },
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      label: 'Opis',
      admin: { description: 'Np. „Pieczątka z podpisem — umowy”.' },
    },
  ],
}
