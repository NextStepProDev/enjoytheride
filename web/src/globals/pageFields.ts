import type { Field } from 'payload'

/**
 * Fields every content page shares: its own heading (the menu name when
 * empty) and the description search engines show (the site's general one
 * when empty). Both optional, so a page is never blocked on them.
 */
export const pageHeadingField: Field = {
  name: 'heading',
  type: 'text',
  label: 'Nagłówek strony',
  localized: true,
  admin: {
    description: 'Puste = nazwa z menu.',
  },
}

export const metaDescriptionField: Field = {
  name: 'metaDescription',
  type: 'textarea',
  label: 'Opis dla Google',
  localized: true,
  maxLength: 300,
  admin: {
    position: 'sidebar',
    description:
      'Jedno, dwa zdania pod tytułem strony w wynikach wyszukiwania. Puste = ogólny opis serwisu.',
  },
}

export const introField: Field = {
  name: 'intro',
  type: 'textarea',
  label: 'Wstęp',
  localized: true,
  maxLength: 900,
  admin: { description: 'Krótki akapit pod nagłówkiem.' },
}
