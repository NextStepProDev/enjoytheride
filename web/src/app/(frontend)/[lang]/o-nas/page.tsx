import { aboutPage } from '@/components/pages/AboutPage'
import { pageRoute } from '@/components/pages/pageRoute'

/** `/o-nas` exists in Polish only — 404 under the other language (see `pageRoute`). */
const route = pageRoute(aboutPage, 'pl')

export const generateMetadata = route.generateMetadata
export default route.Page
