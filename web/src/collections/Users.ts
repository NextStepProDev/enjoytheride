import type { CollectionConfig } from 'payload'

import { isAdmin } from '../lib/access'

/**
 * Panel accounts (Agata, Mateusz). Participants have NO accounts — a booking
 * is a form, not a login — so this is the only `auth` collection.
 */
export const Users: CollectionConfig = {
  slug: 'users',
  labels: {
    singular: 'Konto',
    plural: 'Konta panelu',
  },
  admin: {
    useAsTitle: 'email',
    group: 'System',
  },
  auth: {
    // Payload's default cookie has no `Secure` flag — the login could be sent
    // over plain http (audit in abcwspinania, 25.10.2026). Locally the panel
    // runs on http, hence the condition.
    cookies: {
      sameSite: 'Lax',
      secure: process.env.NODE_ENV === 'production',
    },
  },
  // The very first account is created on the panel's first-user screen:
  // Payload registers it with access checks skipped.
  access: {
    admin: isAdmin,
    create: isAdmin,
    read: isAdmin,
    update: isAdmin,
    delete: isAdmin,
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      label: 'Imię i nazwisko',
    },
  ],
}
