import { galleryPage } from '@/components/pages/GalleryPage'
import { pageRoute } from '@/components/pages/pageRoute'

/** `/galeria` exists in Polish only — 404 under the other language (see `pageRoute`). */
const route = pageRoute(galleryPage, 'pl')

export const generateMetadata = route.generateMetadata
export default route.Page
