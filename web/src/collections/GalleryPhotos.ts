import path from 'path'

import type { CollectionConfig } from 'payload'

import { anyone, isAdmin } from '../lib/access'
import { WEB_IMAGE_HINT, WEB_IMAGE_TYPES } from './Media'

/**
 * Photos for the "Galeria" page — a collection of its own, not a "show in
 * gallery" tick on Media (abcwspinania rule 22: the tick meant opening every
 * photo separately; here uploading IS the whole job). The cost accepted: a
 * photo wanted both as a trip cover and in the gallery is uploaded twice.
 *
 * Unlike Media, the crop tool stays ON and the focal point is OFF: the
 * gallery shows each photo whole, in its own shape, so a crop is ordinary
 * photo editing and a focal point would change nothing on the site.
 *
 * ⚠️ An upload collection needs two entries outside this file (rule 19):
 * `images.localPatterns` in next.config.ts and a `location` in nginx.conf.
 */
export const GalleryPhotos: CollectionConfig = {
  slug: 'gallery-photos',
  labels: {
    singular: 'Zdjęcie w galerii',
    plural: 'Galeria',
  },
  admin: {
    group: 'Treść',
    description:
      'Zdjęcia na podstronie „Galeria”, najnowsze u góry. Możesz wgrać wiele naraz. ' +
      'Uwaga: zapisane przycięcie zastępuje oryginał — żeby go odzyskać, trzeba wgrać ' +
      'zdjęcie ponownie. ' +
      WEB_IMAGE_HINT,
    defaultColumns: ['filename', 'alt', 'createdAt'],
  },
  // Newest first, as on the page, so the panel's list is the same sequence.
  defaultSort: '-createdAt',
  access: {
    read: anyone,
    create: isAdmin,
    update: isAdmin,
    delete: isAdmin,
  },
  upload: {
    // A subdirectory of UPLOAD_DIR, NOT a variable of its own: one variable,
    // so gallery files can never drift outside the mounted volume.
    staticDir: path.resolve(
      process.env.UPLOAD_DIR ?? path.resolve(process.cwd(), 'uploads'),
      'gallery-photos',
    ),
    // One variant, as in Media — this is the collection that gets fifty files at once.
    imageSizes: [{ name: 'medium', width: 750, position: 'centre' }],
    // The original is re-saved on upload: sharp drops the metadata (GPS of the
    // phone, the camera's serial) that Payload would otherwise keep and serve
    // publicly under /api/…/file/ (audit, 22.12.2026). `withoutEnlargement`:
    // a small photo is not stretched. No `quality` here (rule 20).
    resizeOptions: { width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true },
    mimeTypes: WEB_IMAGE_TYPES,
    focalPoint: false,
  },
  fields: [
    {
      name: 'alt',
      type: 'text',
      label: 'Opis alternatywny',
      localized: true,
      admin: {
        description:
          'Co widać na zdjęciu — czyta to Google i czytniki ekranu. Puste, gdy zdjęcie ' +
          'jest tylko ozdobą.',
      },
    },
  ],
}
