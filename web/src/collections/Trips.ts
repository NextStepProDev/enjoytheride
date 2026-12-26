import { APIError, type CollectionConfig } from 'payload'

import { isAdmin, publishedOrAdmin } from '../lib/access'
import { tripPreviewUrl } from '../lib/previewPaths'
import { exportTripHandler } from '../lib/tripExport'
import { announceFreedPlace } from '../lib/waitlistNotice'
import {
  REQUIRED,
  validateMinParticipants,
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
/** Where the trip's published state waits between its two hooks (`req.context`). */
const publishedKey = (id: number | string) => `trips:publishedBefore:${id}`

export const Trips: CollectionConfig = {
  slug: 'trips',
  labels: {
    singular: 'Wyjazd',
    plural: 'Wyjazdy',
  },
  admin: {
    useAsTitle: 'title',
    group: 'Oferta',
    defaultColumns: ['title', 'startDate', 'endDate', 'price', 'bookingStatus', '_status'],
    // "Podgląd": the latest SAVED draft on the real page, in the language being
    // edited (`app/(frontend)/api/draft-preview`). Unsaved changes are not in it.
    preview: (doc, { locale }) => tripPreviewUrl(doc?.slug, locale),
  },
  defaultSort: 'startDate',
  versions: { drafts: true },
  // The participant list for Excel — the button in the "Zapisy" tab.
  endpoints: [{ path: '/:id/export', method: 'get', handler: exportTripHandler }],
  hooks: {
    // More places, or Agata's "Brak miejsc" lifted, while people wait:
    // "Zwolniło się miejsce" (`lib/waitlistNotice.ts`). Only a PUBLISHED
    // change — the site counts places from the published trip, and a draft
    // with more places gives nobody a place yet.
    //
    // Compared with the trip AS PUBLISHED, read before the save: after a
    // draft with more places, `previousDoc` at publishing is that draft, the
    // places look unchanged and the email never went (seen red in
    // `waitlist.int.ts`). A trip never published before frees nothing.
    beforeChange: [
      async ({ data, operation, originalDoc, req }) => {
        if (operation !== 'update' || data._status !== 'published' || !originalDoc?.id) return
        const live = await req.payload.findByID({
          collection: 'trips',
          id: originalDoc.id,
          depth: 0,
          joins: false,
          req,
          overrideAccess: true,
          disableErrors: true,
        })
        // On `req.context`, AFTER the read: the nested `findByID` puts a new
        // object there, and a value set on the hook's `context` argument
        // never reached `afterChange` (seen with a probe). Keyed by the trip,
        // so one request saving several trips never mixes them up.
        req.context[publishedKey(originalDoc.id)] =
          live?._status === 'published'
            ? { places: live.places, bookingStatus: live.bookingStatus }
            : undefined
      },
    ],
    afterChange: [
      async ({ doc, operation, req, context }) => {
        if (operation !== 'update' || doc._status !== 'published') return
        const before = context[publishedKey(doc.id)] as
          { places: number; bookingStatus?: string | null } | undefined
        delete context[publishedKey(doc.id)]
        if (!before) return
        const morePlaces = doc.places > before.places
        const reopened = before.bookingStatus === 'full' && doc.bookingStatus !== 'full'
        if (morePlaces || reopened) await announceFreedPlace(req.payload, doc.id, req)
      },
    ],
    // A booking needs its trip (the contract is built from both). Postgres
    // would refuse anyway, with "Failed query"; this says what to do.
    beforeDelete: [
      async ({ id, req }) => {
        const { totalDocs } = await req.payload.count({
          collection: 'bookings',
          where: { trip: { equals: id } },
          req,
          overrideAccess: true,
        })
        if (totalDocs > 0) {
          throw new APIError(
            `Ten wyjazd ma zapisy (${totalDocs}) — nie można go usunąć. Zamiast tego ustaw „Brak miejsc” albo cofnij publikację.`,
            400,
            undefined,
            true,
          )
        }
      },
    ],
  },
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
            if (!value) return REQUIRED
            if (!siblingData.startDate) return true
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
              admin: {
                description:
                  'Dwa, trzy zdania: na stronie wyjazdu pod „O wyjeździe” i jako opis w wynikach Google.',
              },
            },
            {
              name: 'region',
              type: 'text',
              label: 'Region',
              localized: true,
              admin: { description: 'Gdzie jedziemy, np. „Dolomity, Włochy”.' },
            },
            {
              name: 'kind',
              type: 'select',
              label: 'Rodzaj',
              // Adding a value later is cheap; REMOVING one is a data
              // migration (CLAUDE.md, "Schema migrations").
              options: [
                { label: 'Szosa', value: 'road' },
                { label: 'Gravel', value: 'gravel' },
              ],
              admin: { description: 'Na kartę i stronę wyjazdu, przed regionem.' },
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
              name: 'price',
              type: 'number',
              label: 'Cena (zł)',
              required: true,
              min: 0,
              validate: validateWholeAmount,
              admin: {
                step: 1,
                description:
                  'Cena za osobę, pełne złote. Zaliczkę ustawiasz raz dla wszystkich wyjazdów w „Ustawieniach serwisu”.',
              },
            },
            {
              // UNUSED since 0.38.0: one percent for every trip replaced it
              // (`lib/deposit.ts`). Hidden, with its column kept, so that the version
              // before still works after a rollback; drop both in a later release.
              // No check either: a hidden field's error would block the save unseen.
              name: 'deposit',
              type: 'number',
              admin: { hidden: true },
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'places',
                  type: 'number',
                  label: 'Liczba miejsc',
                  required: true,
                  min: 1,
                  validate: validatePlaces,
                  admin: {
                    width: '50%',
                    step: 1,
                    description:
                      'Ile osób może pojechać łącznie. Nie pokazuje się na stronie; po jej zapełnieniu zapisy idą na listę rezerwową.',
                  },
                },
                {
                  name: 'minParticipants',
                  type: 'number',
                  label: 'Minimalna liczba uczestników',
                  min: 1,
                  validate: (
                    value: unknown,
                    { siblingData }: { siblingData: { places?: unknown } },
                  ) => validateMinParticipants(value, siblingData.places),
                  admin: {
                    width: '50%',
                    step: 1,
                    description: 'Pokazuje się na stronie wyjazdu. Puste = nie pokazuje się.',
                  },
                },
              ],
            },
            {
              // Agata's label. "Brak miejsc" is also COUNTED from the bookings
              // (`tripBookingStatus`): none left, or somebody waiting, shows it whatever is
              // set here.
              // NOT `status`: its enum would be `enum_trips_status`, the name
              // Payload already gives the drafts' `_status` (17.12.2026, the
              // generated migration reused it — ALTER with DEFAULT 'open' fails).
              name: 'bookingStatus',
              type: 'select',
              label: 'Status zapisów',
              required: true,
              defaultValue: 'open',
              options: [
                { label: 'Zapisy otwarte', value: 'open' },
                { label: 'Ostatnie miejsca', value: 'last_places' },
                { label: 'Brak miejsc', value: 'full' },
              ],
              admin: {
                description:
                  'Etykieta na zdjęciu wyjazdu. Gdy miejsca się skończą albo ktoś czeka na liście rezerwowej, strona sama pokazuje „Brak miejsc”.',
              },
            },
            {
              name: 'included',
              type: 'textarea',
              label: 'W cenie',
              localized: true,
              admin: { description: 'Jedna pozycja w linii, np. „7 noclegów w hotelach 3*”.' },
            },
            {
              name: 'excluded',
              type: 'textarea',
              label: 'Poza ceną',
              localized: true,
              admin: { description: 'Jedna pozycja w linii, np. „Przelot”.' },
            },
          ],
        },
        {
          label: 'Dodatki',
          description:
            'Co uczestnik może dobrać przy zapisie. Cena dodatku dolicza się do ceny wyjazdu, a zaliczka to procent całości.',
          fields: [
            {
              name: 'extras',
              type: 'array',
              label: 'Dodatki do tego wyjazdu',
              labels: { singular: 'Dodatek', plural: 'Dodatki' },
              fields: [
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'extra',
                      type: 'relationship',
                      relationTo: 'extras',
                      label: 'Dodatek',
                      required: true,
                      admin: { width: '60%' },
                    },
                    {
                      name: 'price',
                      type: 'number',
                      label: 'Cena na tym wyjeździe (zł)',
                      min: 0,
                      validate: validateWholeAmount,
                      admin: {
                        width: '40%',
                        step: 1,
                        description: 'Puste = cena z listy dodatków.',
                      },
                    },
                  ],
                },
              ],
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
                {
                  type: 'row',
                  fields: [
                    {
                      name: 'distanceKm',
                      type: 'number',
                      label: 'Dystans (km)',
                      min: 0,
                      validate: validateWholeMeasure,
                      admin: { width: '50%', step: 1, description: 'Puste = dzień bez jazdy.' },
                    },
                    {
                      name: 'elevationGainM',
                      type: 'number',
                      label: 'Przewyższenie (m)',
                      min: 0,
                      validate: validateWholeMeasure,
                      admin: { width: '50%', step: 1 },
                    },
                  ],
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
            {
              name: 'routeMap',
              type: 'upload',
              relationTo: 'media',
              label: 'Mapa trasy',
              admin: {
                description:
                  'Obrazek mapy (np. zrzut z Komoot). Pokazywany w całości, bez kadrowania.',
              },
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
        {
          // Agata's view of who is going (stage 2, 18.12.2026). The join is
          // the PANEL's only: every query of the site passes `joins: false`
          // (`lib/content.ts`) — without it each trip on a page would carry
          // its participants' names, emails and addresses into the page's data.
          label: 'Zapisy',
          fields: [
            {
              name: 'bookingsPanel',
              type: 'ui',
              admin: {
                components: { Field: '/components/admin/TripBookingsPanel#TripBookingsPanel' },
              },
            },
            {
              name: 'bookings',
              type: 'join',
              collection: 'bookings',
              on: 'trip',
              label: 'Zapisani',
              defaultLimit: 100,
              defaultSort: 'createdAt',
              admin: {
                defaultColumns: ['fullName', 'status', 'phone', 'email', 'companion'],
                description:
                  'Wszystkie zapisy na ten wyjazd, od najstarszego — także lista rezerwowa i rezygnacje.',
              },
            },
          ],
        },
      ],
    },
  ],
}
