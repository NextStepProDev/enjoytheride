import type { GlobalConfig } from 'payload'

import { isAdmin } from '../lib/access'

/**
 * "Umowy" — settings of the contract PDF (stage 3, `lib/contract.ts`). Its
 * own global, read by the panel only: `site-config` is public, and its
 * object travels into the site's pages — a signature must not ride along.
 *
 * ⚠️ A global's slug must not end in "s" (CLAUDE.md).
 */
export const ContractConfig: GlobalConfig = {
  slug: 'contract-config',
  label: 'Umowy',
  admin: {
    group: 'Ustawienia',
    description:
      'Umowa powstaje z danych zapisu i z „Ustawień serwisu” (dane firmy). Tu: pieczątka z podpisem, którą system wstawia do każdej umowy.',
  },
  access: {
    read: isAdmin,
    update: isAdmin,
  },
  fields: [
    {
      name: 'signature',
      type: 'upload',
      relationTo: 'private-files',
      label: 'Pieczątka z podpisem (PNG lub JPG)',
      admin: {
        description:
          'Najlepiej PNG z przezroczystym tłem, zeskanowany z kartki. Plik nie jest widoczny na stronie.',
      },
    },
  ],
}
