import type { CollectionConfig } from 'payload'

import { isAdmin, publishedOrAdmin } from '../lib/access'
import {
  validateDeposit,
  validatePlaces,
  validateWholeAmount,
  validateWholeMeasure,
} from '../lib/tripFields'

/**
 * Cycling trips — the offer. Stage 1 data model (15.12.2026), built before
 * Agata's material and the design: what a trip IS, not how its page looks.
 * A field her material shows to be missing or useless is a small migration.
 *
 * Money in whole PLN (`lib/tripFields.ts`). Dates are calendar days in Polish
 * time (`lib/polishDay.ts`, CLAUDE.md rule 25). Photos are relations to
 * `Media`, so this collection needs no `localPatterns` / nginx entry (rule 19).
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
    defaultColumns: ['title', 'startDate', 'endDate', 'price', 'places', '_status'],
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
    // Above the tabs: what identifies a trip. The rest is grouped below.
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
      // Unnamed tabs: they only group the form, the data stays flat.
      type: 'tabs',
      tabs: [
        {
          label: 'Opis',
          fields: [
            {
              name: 'summary',
              type: 'textarea',
              label: 'Krótki opis',
              localized: true,
              admin: { description: 'Dwa, trzy zdania na kartę wyjazdu.' },
            },
            {
              name: 'region',
              type: 'text',
              label: 'Region',
              localized: true,
              admin: { description: 'Gdzie jedziemy, np. „Dolomity, Włochy”.' },
            },
            {
              name: 'description',
              type: 'richText',
              label: 'Pełny opis',
              localized: true,
            },
          ],
        },
        {
          label: 'Cena i miejsca',
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'price',
                  type: 'number',
                  label: 'Cena (zł)',
                  required: true,
                  min: 0,
                  validate: validateWholeAmount,
                  admin: {
                    width: '50%',
                    step: 1,
                    description: 'Cena za osobę, pełne złote.',
                  },
                },
                {
                  name: 'deposit',
                  type: 'number',
                  label: 'Zaliczka (zł)',
                  min: 0,
                  validate: (
                    value: unknown,
                    { siblingData }: { siblingData: { price?: unknown } },
                  ) => validateDeposit(value, siblingData.price),
                  admin: {
                    width: '50%',
                    step: 1,
                    description: 'Płatna przy zapisie. Puste = bez zaliczki.',
                  },
                },
              ],
            },
            {
              name: 'places',
              type: 'number',
              label: 'Liczba miejsc',
              required: true,
              min: 1,
              validate: validatePlaces,
              admin: { step: 1, description: 'Ile osób może pojechać łącznie.' },
            },
          ],
        },
        {
          label: 'Program i trasa',
          fields: [
            {
              name: 'days',
              type: 'array',
              label: 'Program dzień po dniu',
              labels: { singular: 'Dzień', plural: 'Dni' },
              admin: {
                description:
                  'Kolejność = kolejne dni. Teksty wpisz w obu językach (przełącznik u góry).',
              },
              fields: [
                {
                  name: 'title',
                  type: 'text',
                  label: 'Tytuł dnia',
                  required: true,
                  localized: true,
                },
                {
                  name: 'description',
                  type: 'textarea',
                  label: 'Co tego dnia',
                  localized: true,
                },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'distanceKm',
                  type: 'number',
                  label: 'Dystans łącznie (km)',
                  min: 0,
                  validate: validateWholeMeasure,
                  admin: { width: '50%', step: 1 },
                },
                {
                  name: 'elevationGainM',
                  type: 'number',
                  label: 'Przewyższenie łącznie (m)',
                  min: 0,
                  validate: validateWholeMeasure,
                  admin: { width: '50%', step: 1 },
                },
              ],
            },
            {
              name: 'route',
              type: 'richText',
              label: 'Opis trasy',
              localized: true,
              admin: { description: 'Nawierzchnia, trudność, podjazdy, dla kogo.' },
            },
          ],
        },
        {
          label: 'Zdjęcia',
          fields: [
            {
              name: 'cover',
              type: 'upload',
              relationTo: 'media',
              label: 'Zdjęcie główne',
              admin: { description: 'Na kartę wyjazdu i na górę jego strony.' },
            },
            {
              name: 'gallery',
              type: 'upload',
              relationTo: 'media',
              hasMany: true,
              label: 'Galeria',
            },
          ],
        },
      ],
    },
  ],
}
