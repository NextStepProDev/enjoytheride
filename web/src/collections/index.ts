import type { CollectionConfig } from 'payload'

import { Bookings } from './Bookings'
import { BroadcastDeliveries } from './BroadcastDeliveries'
import { Broadcasts } from './Broadcasts'
import { Extras } from './Extras'
import { GalleryPhotos } from './GalleryPhotos'
import { Media } from './Media'
import { Messages } from './Messages'
import { Newsletter } from './Newsletter'
import { PrivateFiles } from './PrivateFiles'
import { Trips } from './Trips'
import { Users } from './Users'

/**
 * Every collection, in the order the panel lists them.
 *
 * One list for `payload.config.ts` AND for `lib/access.test.ts`: a collection
 * added HERE is checked for explicit access rules automatically. Never add one
 * straight to `payload.config.ts`.
 */
export const collections: CollectionConfig[] = [
  Bookings,
  Broadcasts,
  BroadcastDeliveries,
  Newsletter,
  Messages,
  Trips,
  Extras,
  Media,
  GalleryPhotos,
  PrivateFiles,
  Users,
]
