import { aboutPage } from '@/components/pages/AboutPage'
import { pageRoute } from '@/components/pages/pageRoute'

/** `/about` exists in English only — 404 under the other language (see `pageRoute`). */
const route = pageRoute(aboutPage, 'en')

export const generateMetadata = route.generateMetadata
export default route.Page
