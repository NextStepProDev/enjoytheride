import type { CollectionConfig } from 'payload'

import { Bookings } from './Bookings'
import { GalleryPhotos } from './GalleryPhotos'
import { Media } from './Media'
import { Trips } from './Trips'
import { Users } from './Users'

/**
 * Every collection, in the order the panel lists them.
 *
 * One list for `payload.config.ts` AND for `lib/access.test.ts`: a collection
 * added HERE is checked for explicit access rules automatically. Never add one
 * straight to `payload.config.ts`.
 */
export const collections: CollectionConfig[] = [Bookings, Trips, Media, GalleryPhotos, Users]
