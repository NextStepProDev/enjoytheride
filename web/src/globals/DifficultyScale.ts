import type { Field, GlobalConfig } from 'payload'

import { anyone, isAdmin } from '../lib/access'
import { DIFFICULTY_LEVELS } from '../lib/difficulty'

const HINT: Record<number, string> = { 1: ' (najłatwiejszy)', 5: ' (najtrudniejszy)' }

/**
 * What each step of a trip's difficulty means (Agata's idea, 29.12.2026): one
 * list for every trip, shown in the window under "i". Five fixed steps, not an
 * array: a trip stores the step's number, so a row removed or dragged would
 * change what every trip says.
 */
export const DifficultyScale: GlobalConfig = {
  slug: 'difficulty-scale',
  label: 'Stopnie trudności',
  admin: {
    group: 'Ustawienia',
    description:
      'Nazwy i opisy pięciu stopni, wspólne dla wszystkich wyjazdów. Stopień wybierasz przy wyjeździe, w zakładce „Opis”.',
  },
  access: {
    read: anyone,
    update: isAdmin,
  },
  fields: DIFFICULTY_LEVELS.map((level): Field => ({
    name: `level${level}`,
    type: 'group',
    label: `Stopień ${level}${HINT[level] ?? ''}`,
    fields: [
      {
        name: 'name',
        type: 'text',
        label: 'Nazwa',
        localized: true,
        maxLength: 30,
        admin: { description: 'Jedno, dwa słowa: pokazuje się przy każdym wyjeździe.' },
      },
      {
        name: 'description',
        type: 'textarea',
        label: 'Dla kogo',
        localized: true,
        admin: { description: 'Jedno, dwa zdania do okienka z legendą.' },
      },
    ],
  })),
}
