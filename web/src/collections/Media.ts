import path from 'path'

import type { CollectionConfig } from 'payload'

import { anyone, isAdmin } from '../lib/access'

/**
 * The image types every browser shows — not `image/*`. HEIC (an iPhone photo
 * copied as is) goes in without an error, gets no `medium` variant and is
 * shown only by Safari (abcwspinania audit, 25.10.2026).
 */
export const WEB_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/gif',
  'image/svg+xml',
]

export const WEB_IMAGE_HINT =
  'Pliki JPG, PNG, WebP lub AVIF. Zdjęcie z iPhone’a w formacie HEIC najpierw ' +
  'zapisz jako JPG (np. „Eksportuj” w Zdjęciach na Macu) — HEIC pokazuje tylko Safari.'

export const Media: CollectionConfig = {
  slug: 'media',
  labels: {
    singular: 'Zdjęcie',
    plural: 'Media',
  },
  admin: {
    group: 'Treść',
    description: WEB_IMAGE_HINT,
    defaultColumns: ['filename', 'alt', 'createdAt'],
  },
  defaultSort: '-createdAt',
  access: {
    read: anyone,
    create: isAdmin,
    update: isAdmin,
    delete: isAdmin,
  },
  upload: {
    // From the working directory, NOT from this file's location: in the
    // standalone image compiled code sits elsewhere than the sources.
    // `web/uploads` locally, `/app/uploads` (the volume) in the container.
    staticDir: process.env.UPLOAD_DIR ?? path.resolve(process.cwd(), 'uploads'),
    // ONE variant. Three defaults ground through sharp for over a minute per
    // photo on a small CPU and uploads timed out (anovastudio). Large photos
    // go through Next's optimiser from the original instead.
    imageSizes: [{ name: 'medium', width: 750, position: 'centre' }],
    // The original is re-saved on upload: sharp drops the metadata (GPS of the
    // phone, the camera's serial) that Payload would otherwise keep and serve
    // publicly under /api/…/file/ (audit, 22.12.2026). `withoutEnlargement`:
    // a small photo is not stretched. No `quality` here (rule 20).
    resizeOptions: { width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true },
    mimeTypes: WEB_IMAGE_TYPES,
    // No crop: a saved crop REPLACES the file, so the cut part is gone for
    // every other place the photo has a different shape. Framing = the focal
    // point, which the site reads (`object-position`).
    crop: false,
  },
  fields: [
    {
      // OPTIONAL on purpose (abcwspinania rule 20): a required alt on bulk
      // upload gets filled with "IMG_4471". Every render writes
      // `alt={media.alt ?? ''}`. Localised: a screen reader on /en reads English.
      name: 'alt',
      type: 'text',
      label: 'Opis alternatywny',
      localized: true,
      admin: {
        description:
          'Co widać na zdjęciu — czyta to Google i czytniki ekranu. Puste, gdy ' +
          'zdjęcie jest tylko ozdobą.',
      },
    },
  ],
}
