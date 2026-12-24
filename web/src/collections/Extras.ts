import type { CollectionConfig } from 'payload'

import { isAdmin } from '../lib/access'
import { validateWholeAmount } from '../lib/tripFields'

/**
 * Extras — ONE list of everything that can be added to a trip (a bike, a
 * jersey), from which Agata ticks what each trip offers (24.12.2026, her wish
 * of 18.12). An extra is one amount for the WHOLE trip, never per day, added
 * to the trip's price (decided 24.12.2026).
 *
 * The panel's only: a visitor sees an extra through the trip that offers it.
 * A booking keeps its own copy of the name and the price (`Bookings.extras`),
 * so a change here never changes what somebody agreed to pay.
 */
export const Extras: CollectionConfig = {
  slug: 'extras',
  labels: { singular: 'Dodatek', plural: 'Dodatki' },
  admin: {
    useAsTitle: 'name',
    group: 'Oferta',
    description:
      'Wszystkie możliwe dodatki, np. wypożyczenie roweru. Przy wyjeździe (zakładka „Dodatki”) wybierasz, które są dostępne. Nazwę wpisz w obu językach (przełącznik u góry) — bez angielskiej dodatku nie widać na angielskiej stronie.',
    defaultColumns: ['name', 'price', 'updatedAt'],
  },
  defaultSort: 'name',
  access: { read: isAdmin, create: isAdmin, update: isAdmin, delete: isAdmin },
  fields: [
    {
      name: 'name',
      type: 'text',
      label: 'Nazwa',
      required: true,
      localized: true,
      maxLength: 80,
      admin: { description: 'Np. „Wypożyczenie roweru szosowego”.' },
    },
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
          'Za cały wyjazd, pełne złote. 0 = bez dopłaty. Przy konkretnym wyjeździe możesz podać inną.',
      },
    },
    {
      name: 'note',
      type: 'text',
      label: 'Dopisek',
      localized: true,
      maxLength: 200,
      admin: { description: 'Nieobowiązkowy, np. „Karbonowa rama, pedały przywozisz swoje”.' },
    },
    {
      name: 'options',
      type: 'array',
      label: 'Do wyboru',
      labels: { singular: 'Opcja', plural: 'Opcje' },
      maxRows: 20,
      admin: {
        description:
          'Tylko gdy trzeba coś wybrać, np. rozmiar: S, M, L. Uczestnik wybiera jedną. Puste = samo zaznaczenie.',
      },
      fields: [
        {
          name: 'label',
          type: 'text',
          label: 'Opcja',
          required: true,
          localized: true,
          maxLength: 60,
        },
      ],
    },
  ],
}
