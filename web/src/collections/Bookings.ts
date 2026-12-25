import type { CollectionConfig } from 'payload'

import { isAdmin } from '../lib/access'
import { MAX_LENGTH } from '../lib/bookingForm'
import { withCurrentLabels } from '../lib/bookedExtras'
import { resendConfirmation } from '../lib/bookingEmails'
import { currentDepositPercent } from '../lib/bookingService'
import { bookingContract } from '../lib/contractService'
import { depositOf } from '../lib/deposit'
import {
  BOOKING_SOURCE_OPTIONS,
  BOOKING_STATUS_OPTIONS,
  normalizeEmail,
  tripWithFreedPlace,
} from '../lib/bookings'
import { validateWholeAmount } from '../lib/tripFields'
import { announceFreedPlace } from '../lib/waitlistNotice'

/**
 * Bookings — stage 2 (18.12.2026). ONE PERSON = ONE BOOKING: a couple books
 * twice, each with their own consent, contract and deposit.
 *
 * Created by the site's form through `lib/bookingService.ts` (a transaction
 * that counts the places under a lock), or by Agata here — a booking by
 * phone. Everything is the panel's only: no public read, and no public create
 * either — the form goes through the server action, which checks the fields,
 * the consent and the rate limit; `POST /api/bookings` would skip all three.
 *
 * Kept for the CONTRACT (stage 3), which is built from one booking: the
 * person, their birth date and home address, the trip, and the PRICE and
 * DEPOSIT as they were at booking — a later price change in the trip must
 * not change what this person agreed to pay. And for emails from the panel
 * (stage 6): `locale` picks the language.
 *
 * Personal data: retention and erasure come with the privacy policy (stage 4).
 */
export const Bookings: CollectionConfig = {
  slug: 'bookings',
  labels: { singular: 'Zapis', plural: 'Zapisy' },
  admin: {
    useAsTitle: 'fullName',
    group: 'Zapisy',
    defaultColumns: ['fullName', 'trip', 'status', 'phone', 'createdAt'],
    listSearchableFields: ['fullName', 'email', 'phone'],
    description:
      'Jedna osoba = jeden zapis. Zapis ze strony przychodzi sam; zapis przez telefon dodaj ' +
      'przyciskiem „Utwórz nowy” — wtedy nie wychodzi żaden mail.',
    components: {
      beforeListTable: ['/components/admin/EmailIssuesNotice#EmailIssuesNotice'],
    },
  },
  defaultSort: '-createdAt',
  endpoints: [
    {
      // "Umowa (PDF)" in the sidebar (ContractLink) — stage 3, a draft for now.
      path: '/:id/contract',
      method: 'get',
      handler: async (req) => {
        if (!isAdmin({ req })) return Response.json({ message: 'Brak dostępu.' }, { status: 403 })
        const id = Number(req.routeParams?.id)
        if (!Number.isInteger(id)) return Response.json({ message: 'Zły zapis.' }, { status: 400 })
        const result = await bookingContract(req.payload, id)
        if (!result.ok) {
          return new Response(result.message, {
            status: result.status,
            headers: { 'content-type': 'text/plain; charset=utf-8' },
          })
        }
        return new Response(new Uint8Array(result.pdf), {
          headers: {
            'content-type': 'application/pdf',
            'content-disposition': `inline; filename="${result.filename}"`,
            // Personal data: never kept by a browser cache or Cloudflare.
            'cache-control': 'private, no-store',
          },
        })
      },
    },
    {
      // The button "Wyślij potwierdzenie ponownie" (ResendConfirmation).
      path: '/:id/resend-confirmation',
      method: 'post',
      handler: async (req) => {
        if (!isAdmin({ req })) return Response.json({ message: 'Brak dostępu.' }, { status: 403 })
        const id = Number(req.routeParams?.id)
        if (!Number.isInteger(id)) return Response.json({ message: 'Zły zapis.' }, { status: 400 })
        const result = await resendConfirmation(req.payload, id).catch(() => null)
        if (!result) return Response.json({ message: 'Nie ma takiego zapisu.' }, { status: 404 })
        return Response.json(result, { status: result.ok ? 200 : 502 })
      },
    },
  ],
  access: {
    read: isAdmin,
    create: isAdmin,
    update: isAdmin,
    delete: isAdmin,
  },
  hooks: {
    // "Zwolniło się miejsce" to Agata when a booking stops holding a place
    // and someone waits (`lib/waitlistNotice.ts`, from abcwspinania). The
    // retention sweep writes through the adapter and wakes neither hook.
    afterChange: [
      async ({ doc, previousDoc, operation, req }) => {
        if (operation !== 'update') return
        const tripId = tripWithFreedPlace(previousDoc, doc)
        if (tripId) await announceFreedPlace(req.payload, tripId, req)
      },
    ],
    afterDelete: [
      async ({ doc, req }) => {
        const tripId = tripWithFreedPlace(doc, null)
        if (tripId) await announceFreedPlace(req.payload, tripId, req)
      },
    ],
    beforeChange: [
      async ({ data, operation, originalDoc, req }) => {
        if (typeof data.email === 'string') data.email = normalizeEmail(data.email) || null
        const name = [data.firstName, data.lastName].filter(Boolean).join(' ').trim()
        if (name) data.fullName = name
        if (operation === 'update' && data.extras) {
          data.extras = withCurrentLabels(data.extras, originalDoc?.extras)
        }
        // A booking added in the panel takes the trip's price, like one from the
        // form: the contract needs the amounts of the day. Its extras are in the
        // price, as they are there, and the deposit is a percent of it.
        if (operation === 'create' && data.trip && data.price == null) {
          const tripId = typeof data.trip === 'object' ? data.trip.id : data.trip
          const trip = await req.payload
            .findByID({
              collection: 'trips',
              id: tripId,
              depth: 0,
              joins: false,
              req,
              overrideAccess: true,
            })
            .catch(() => null)
          if (trip) {
            data.price = (data.extras ?? []).reduce(
              (sum: number, extra: { price?: number | null }) => sum + (extra.price ?? 0),
              trip.price,
            )
          }
        }
        if (operation === 'create' && data.price != null && data.deposit == null) {
          data.depositPercent = await currentDepositPercent(req.payload, req)
          data.deposit = depositOf(data.price, data.depositPercent)
        }
        return data
      },
    ],
  },
  fields: [
    {
      name: 'trip',
      type: 'relationship',
      relationTo: 'trips',
      label: 'Wyjazd',
      required: true,
      index: true,
    },
    {
      // The contract of this booking — `components/admin/ContractLink.tsx`.
      name: 'contractLink',
      type: 'ui',
      admin: {
        position: 'sidebar',
        components: { Field: '/components/admin/ContractLink#ContractLink' },
      },
    },
    {
      name: 'status',
      type: 'select',
      label: 'Status',
      required: true,
      defaultValue: 'new',
      index: true,
      options: BOOKING_STATUS_OPTIONS,
      admin: {
        description:
          'Miejsce zajmują: zgłoszony, zaliczka wpłacona, opłacony. Lista rezerwowa i ' +
          'rezygnacja miejsca nie zajmują.',
      },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'firstName',
          type: 'text',
          label: 'Imię',
          required: true,
          maxLength: MAX_LENGTH.firstName,
          admin: { width: '50%' },
        },
        {
          name: 'lastName',
          type: 'text',
          label: 'Nazwisko',
          required: true,
          maxLength: MAX_LENGTH.lastName,
          admin: { width: '50%' },
        },
      ],
    },
    {
      // Set from the two above (the hook) — the list's title and search.
      name: 'fullName',
      type: 'text',
      label: 'Imię i nazwisko',
      admin: { hidden: true },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'email',
          type: 'email',
          label: 'E-mail',
          index: true,
          admin: {
            width: '50%',
            description: 'Formularz na stronie go wymaga; zapis przez telefon może być bez.',
          },
        },
        {
          name: 'phone',
          type: 'text',
          label: 'Telefon',
          // The form stores the country prefix and the number as one string.
          maxLength: MAX_LENGTH.phone + MAX_LENGTH.phonePrefix + 1,
          admin: { width: '50%' },
        },
      ],
    },
    {
      name: 'birthDate',
      type: 'date',
      label: 'Data urodzenia',
      admin: { date: { pickerAppearance: 'dayOnly', displayFormat: 'd.MM.yyyy' } },
    },
    {
      type: 'collapsible',
      label: 'Adres zamieszkania (do umowy)',
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'street',
              type: 'text',
              label: 'Ulica',
              maxLength: MAX_LENGTH.street,
              admin: {
                width: '50%',
                description: 'Zapis sprzed rozdzielenia pól ma tu ulicę wraz z numerem.',
              },
            },
            {
              name: 'houseNumber',
              type: 'text',
              label: 'Numer domu',
              maxLength: MAX_LENGTH.houseNumber,
              admin: { width: '25%' },
            },
            {
              name: 'apartmentNumber',
              type: 'text',
              label: 'Numer mieszkania',
              maxLength: MAX_LENGTH.apartmentNumber,
              admin: { width: '25%' },
            },
          ],
        },
        {
          type: 'row',
          fields: [
            {
              name: 'postalCode',
              type: 'text',
              label: 'Kod pocztowy',
              maxLength: MAX_LENGTH.postalCode,
              admin: { width: '30%' },
            },
            {
              name: 'city',
              type: 'text',
              label: 'Miejscowość',
              maxLength: MAX_LENGTH.city,
              admin: { width: '40%' },
            },
            {
              name: 'country',
              type: 'text',
              label: 'Kraj',
              maxLength: MAX_LENGTH.country,
              admin: { width: '30%' },
            },
          ],
        },
      ],
    },
    {
      type: 'collapsible',
      label: 'Kontakt alarmowy',
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'emergencyName',
              type: 'text',
              label: 'Imię i nazwisko osoby do kontaktu',
              maxLength: MAX_LENGTH.emergencyName,
              admin: { width: '50%' },
            },
            {
              name: 'emergencyPhone',
              type: 'text',
              label: 'Telefon',
              maxLength: MAX_LENGTH.emergencyPhone,
              admin: { width: '50%' },
            },
          ],
        },
      ],
    },
    {
      type: 'collapsible',
      label: 'Dane do faktury (jeśli uczestnik chce fakturę)',
      admin: { initCollapsed: true },
      fields: [
        {
          name: 'invoiceName',
          type: 'text',
          label: 'Nazwa (firma lub imię i nazwisko)',
          maxLength: MAX_LENGTH.invoiceName,
        },
        {
          name: 'invoiceStreet',
          type: 'text',
          label: 'Ulica i numer',
          maxLength: MAX_LENGTH.invoiceStreet,
        },
        {
          type: 'row',
          fields: [
            {
              name: 'invoicePostalCode',
              type: 'text',
              label: 'Kod pocztowy',
              maxLength: MAX_LENGTH.invoicePostalCode,
              admin: { width: '30%' },
            },
            {
              name: 'invoiceCity',
              type: 'text',
              label: 'Miejscowość',
              maxLength: MAX_LENGTH.invoiceCity,
              admin: { width: '40%' },
            },
            {
              name: 'invoiceNip',
              type: 'text',
              label: 'NIP',
              maxLength: MAX_LENGTH.invoiceNip,
              admin: {
                width: '30%',
                description: 'Same cyfry; formularz sprawdza cyfrę kontrolną.',
              },
            },
          ],
        },
      ],
    },
    {
      // Copies, not links: the names and prices of the day, like the trip's.
      name: 'extras',
      type: 'array',
      label: 'Dodatki',
      labels: { singular: 'Dodatek', plural: 'Dodatki' },
      admin: {
        description:
          'Wybrane przy zapisie, z cenami z tego dnia — są już w polu „Cena”. Dopisujesz albo usuwasz dodatek? Popraw też cenę i zaliczkę.',
      },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'name',
              type: 'text',
              label: 'Dodatek',
              required: true,
              admin: { width: '50%' },
            },
            { name: 'option', type: 'text', label: 'Wybór', admin: { width: '25%' } },
            {
              name: 'price',
              type: 'number',
              label: 'Cena (zł)',
              required: true,
              min: 0,
              defaultValue: 0,
              validate: validateWholeAmount,
              admin: { width: '25%', step: 1 },
            },
          ],
        },
        // As the participant read it, in their language — for their emails.
        { name: 'label', type: 'text', admin: { hidden: true } },
      ],
    },
    {
      name: 'discountCode',
      type: 'text',
      label: 'Kod rabatowy',
      maxLength: MAX_LENGTH.discountCode,
      admin: {
        description:
          'Wpisany przez uczestnika. Na razie tylko zapisany — cenę z rabatem i zaliczkę ustawiasz ręcznie w polach obok.',
      },
    },
    {
      name: 'companion',
      type: 'textarea',
      label: 'Z kim jedzie',
      maxLength: MAX_LENGTH.companion,
      admin: { description: 'Wpisane przez uczestnika — np. do przydziału pokoi.' },
    },
    {
      name: 'source',
      type: 'select',
      label: 'Skąd o nas wie',
      options: BOOKING_SOURCE_OPTIONS,
      admin: {
        description:
          'Odpowiedź z formularza (nieobowiązkowa) — do liczenia, skąd przychodzą uczestnicy.',
      },
    },
    {
      name: 'message',
      type: 'textarea',
      label: 'Uwagi uczestnika',
      maxLength: MAX_LENGTH.message,
      admin: { description: 'Dieta, rower, pytania — z formularza.' },
    },
    {
      name: 'notes',
      type: 'textarea',
      label: 'Notatki (tylko dla Ciebie)',
      admin: { description: 'Nie wychodzą do uczestnika.' },
    },

    // --- sidebar, FIRST so it is seen on opening: "Mail, który nie doszedł"
    // (as in abcwspinania): no queue, no retry —
    // Agata sees it (the count above the list) and sends again by hand.
    {
      type: 'collapsible',
      label: 'Mail, który nie doszedł',
      admin: {
        position: 'sidebar',
        condition: (data) => Boolean(data?.emailIssue),
        initCollapsed: false,
      },
      fields: [
        {
          name: 'emailIssue',
          type: 'textarea',
          label: 'Co i dlaczego',
          admin: { readOnly: true },
        },
        {
          name: 'emailIssueAt',
          type: 'date',
          label: 'Kiedy',
          admin: {
            readOnly: true,
            date: { pickerAppearance: 'dayAndTime', displayFormat: 'd.MM.yyyy HH:mm' },
          },
        },
        {
          name: 'emailIssueHandled',
          type: 'checkbox',
          label: 'Załatwione',
          defaultValue: false,
          index: true,
          admin: {
            description:
              'Zaznacz, gdy sprawa jest załatwiona (np. zadzwoniłaś). „Wyślij ponownie” zaznacza samo.',
          },
        },
        {
          name: 'resendConfirmation',
          type: 'ui',
          admin: {
            components: {
              Field: '/components/admin/ResendConfirmation#ResendConfirmation',
            },
          },
        },
      ],
    },
    // --- sidebar: what the booking was made with ---
    {
      name: 'locale',
      type: 'select',
      label: 'Język uczestnika',
      required: true,
      defaultValue: 'pl',
      options: [
        { label: 'polski', value: 'pl' },
        { label: 'angielski', value: 'en' },
      ],
      admin: { position: 'sidebar', description: 'W tym języku idą maile i umowa.' },
    },
    {
      name: 'price',
      type: 'number',
      label: 'Cena (zł)',
      min: 0,
      admin: {
        position: 'sidebar',
        step: 1,
        description:
          'Razem z dodatkami, z chwili zapisu — trafi do umowy. Zmiana ceny wyjazdu jej nie zmienia.',
      },
    },
    {
      name: 'deposit',
      type: 'number',
      label: 'Zaliczka (zł)',
      min: 0,
      admin: {
        position: 'sidebar',
        step: 1,
        description:
          'Z chwili zapisu: procent ceny razem z dodatkami. Zmieniasz cenę? Popraw też zaliczkę.',
      },
    },
    {
      // The percent the deposit was counted with; none on bookings from before it.
      name: 'depositPercent',
      type: 'number',
      label: 'Zaliczka (%)',
      admin: {
        position: 'sidebar',
        readOnly: true,
        condition: (data) => data?.depositPercent != null,
        description: 'Procent z chwili zapisu. Dzisiejszy ustawiasz w „Ustawieniach serwisu”.',
      },
    },
    {
      name: 'consentText',
      type: 'textarea',
      label: 'Potwierdzenie polityki prywatności (treść i wersja)',
      admin: {
        position: 'sidebar',
        readOnly: true,
        description: 'Dokładnie ta treść, którą uczestnik zaznaczył.',
      },
    },
    {
      name: 'consentDate',
      type: 'date',
      label: 'Data potwierdzenia',
      admin: {
        position: 'sidebar',
        readOnly: true,
        date: { pickerAppearance: 'dayAndTime', displayFormat: 'd.MM.yyyy HH:mm' },
      },
    },
    {
      name: 'imageConsentText',
      type: 'textarea',
      label: 'Zgoda na wizerunek (treść i wersja)',
      admin: {
        position: 'sidebar',
        readOnly: true,
        description: 'Pusta = uczestnik nie wyraził zgody. Dokładnie ta treść, którą zaznaczył.',
      },
    },
    {
      name: 'imageConsentDate',
      type: 'date',
      label: 'Data zgody na wizerunek',
      admin: {
        position: 'sidebar',
        readOnly: true,
        date: { pickerAppearance: 'dayAndTime', displayFormat: 'd.MM.yyyy HH:mm' },
      },
    },
    {
      name: 'imageConsentWithdrawnAt',
      type: 'date',
      label: 'Zgoda na wizerunek wycofana',
      admin: {
        position: 'sidebar',
        description:
          'Wpisz dzień, gdy uczestnik wycofał zgodę (mailem do Ciebie). Od tego dnia nie używaj jego wizerunku w nowych materiałach.',
        date: { pickerAppearance: 'dayOnly', displayFormat: 'd.MM.yyyy' },
        condition: (data) => Boolean(data?.imageConsentText),
      },
    },
    {
      name: 'termsVersion',
      type: 'text',
      label: 'Zaakceptowane Warunki Uczestnictwa',
      admin: {
        position: 'sidebar',
        readOnly: true,
        description: 'Wersja z zakładki „Wersje” dokumentu, obowiązująca w chwili zapisu.',
      },
    },
    {
      name: 'sfiVersion',
      type: 'text',
      label: 'Potwierdzony Standardowy Formularz Informacyjny',
      admin: {
        position: 'sidebar',
        readOnly: true,
        description:
          'Wersja z zakładki „Wersje” dokumentu, z którą uczestnik potwierdził zapoznanie się ' +
          'przy zapisie — dowód spełnienia obowiązku informacyjnego.',
      },
    },
    {
      // Set by the nightly sweep (`lib/dailySweep.ts`) when the retention the
      // privacy policy promises has passed (`lib/retention.ts`).
      name: 'anonymizedAt',
      type: 'date',
      label: 'Dane osobowe usunięte',
      index: true,
      admin: {
        position: 'sidebar',
        readOnly: true,
        condition: (data) => Boolean(data?.anonymizedAt),
        date: { pickerAppearance: 'dayAndTime', displayFormat: 'd.MM.yyyy HH:mm' },
        description:
          'Minął okres przechowywania z polityki prywatności — dane osobowe wyczyszczono automatycznie. Zostały wyjazd, status i kwoty.',
      },
    },
  ],
}
