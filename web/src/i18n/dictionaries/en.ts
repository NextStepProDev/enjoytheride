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
  footer: {
    label: 'Tour operator details',
    nip: 'Tax ID (NIP)',
    regon: 'REGON',
    tourismRegister: 'Tour operator register no.',
  },
  forms: {
    tooManyAttempts: 'Too many attempts in a short time. Wait a minute and try again.',
  },
  serviceEmails: {
    title: 'Booking emails',
    heading: 'Emails about your booking',
    lead: 'That email was about your trip booking — a confirmation, a status change, the deposit or the contract. These messages come only about the booking and only while it lasts, so there is nothing to unsubscribe from: nothing has changed.',
    cancel: 'Want to cancel or change something? Reply to that email — it comes straight to us.',
    back: 'Back to the home page',
  },
  notFound: {
    heading: 'Page not found',
    lead: 'The address may have changed or contain a typo.',
    back: 'Back to the home page',
  },
}

export default en
