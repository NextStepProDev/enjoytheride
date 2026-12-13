import type { Dictionary } from './pl'

/** English interface texts — must match the shape of `pl.ts` key for key. */
const en: Dictionary = {
  meta: {
    title: 'Enjoy the Ride — cycling camps in Europe',
    description: 'Cycling camps and trips across Europe. Book online.',
  },
  nav: {
    home: 'Home',
    switchLanguage: 'Polski',
  },
  home: {
    heading: 'Enjoy the Ride',
    lead: 'Cycling camps in Europe. Site under construction.',
  },
  error: {
    heading: 'Something went wrong',
    lead: 'The page could not be shown. Try again — if the error keeps coming back, let us know.',
    reference: 'Reference number',
    retry: 'Try again',
  },
  notFound: {
    heading: 'Page not found',
    lead: 'The address may have changed or contain a typo.',
    back: 'Back to the home page',
  },
}

export default en
