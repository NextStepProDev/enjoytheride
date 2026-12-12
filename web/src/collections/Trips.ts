import type { CollectionConfig } from 'payload'

import { isAdmin, publishedOrAdmin } from '../lib/access'

/**
 * Cycling trips — the offer. A FIRST SHAPE so the panel, the migration and
 * the smoke test have something real to work on; fields (price, deposit,
 * places, route, gallery) come in stage 1, from Agata's material.
 *
 * Texts are localised (`localized: true`): Agata writes each in Polish and in
 * English, switching the language at the top of the form. The slug is NOT —
 * one address segment for both languages keeps links simple.
 *
 * Drafts on: "Zapisz szkic" must not publish (abcwspinania rule 29 — there
 * the site ignored the status and drafts went public). Every site query for
 * this collection filters on `_status: published` in `lib/content.ts`.
 */
export const Trips: CollectionConfig = {
  slug: 'trips',
  labels: {
    singular: 'Wyjazd',
    plural: 'Wyjazdy',
  },
  admin: {
    useAsTitle: 'title',
    group: 'Oferta',
    defaultColumns: ['title', 'startDate', 'endDate', '_status'],
  },
  defaultSort: 'startDate',
  versions: { drafts: true },
  access: {
    read: publishedOrAdmin,
    readVersions: isAdmin,
    create: isAdmin,
    update: isAdmin,
    delete: isAdmin,
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      label: 'Nazwa',
      required: true,
      localized: true,
    },
    {
      name: 'slug',
      type: 'text',
      label: 'Adres (slug)',
      required: true,
      unique: true,
      index: true,
      admin: {
        position: 'sidebar',
        description: 'Fragment adresu strony wyjazdu, np. „dolomity-2027”. Małe litery i myślniki.',
      },
      validate: (value: unknown) =>
        typeof value === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)
          ? true
          : 'Tylko małe litery bez polskich znaków, cyfry i pojedyncze myślniki.',
    },
    {
      type: 'row',
      fields: [
        {
          name: 'startDate',
          type: 'date',
          label: 'Początek',
          required: true,
          admin: { date: { pickerAppearance: 'dayOnly', displayFormat: 'd.MM.yyyy' } },
        },
        {
          name: 'endDate',
          type: 'date',
          label: 'Koniec',
          required: true,
          admin: { date: { pickerAppearance: 'dayOnly', displayFormat: 'd.MM.yyyy' } },
          validate: (value: unknown, { siblingData }: { siblingData: { startDate?: unknown } }) => {
            if (!value || !siblingData.startDate) return true
            return new Date(String(value)) >= new Date(String(siblingData.startDate))
              ? true
              : 'Koniec nie może być przed początkiem.'
          },
        },
      ],
    },
    {
      name: 'summary',
      type: 'textarea',
      label: 'Krótki opis',
      localized: true,
      admin: { description: 'Dwa, trzy zdania na kartę wyjazdu.' },
    },
  ],
}
