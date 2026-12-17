import { galleryPage } from '@/components/pages/GalleryPage'
import { pageRoute } from '@/components/pages/pageRoute'

/** `/gallery` exists in English only — 404 under the other language (see `pageRoute`). */
const route = pageRoute(galleryPage, 'en')

export const generateMetadata = route.generateMetadata
export default route.Page
