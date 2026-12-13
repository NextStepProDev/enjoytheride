/**
 * Polish interface texts — the REFERENCE dictionary. Its shape is the
 * `Dictionary` type, so `en.ts` fails to compile when it lacks a key that is
 * here (or has one that is not). Content Agata edits lives in the panel, not
 * here; this file holds only the fixed texts of the interface.
 */
const pl = {
  meta: {
    title: 'Enjoy the Ride — obozy kolarskie w Europie',
    description: 'Obozy i wyjazdy kolarskie po Europie. Zapisy online.',
  },
  nav: {
    home: 'Strona główna',
    switchLanguage: 'English',
  },
  home: {
    heading: 'Enjoy the Ride',
    lead: 'Obozy kolarskie w Europie. Strona w budowie.',
  },
  error: {
    heading: 'Coś poszło nie tak',
    lead: 'Strona nie mogła się wyświetlić. Spróbuj jeszcze raz — jeśli błąd wraca, daj nam znać.',
    reference: 'Numer zgłoszenia',
    retry: 'Spróbuj ponownie',
  },
  notFound: {
    heading: 'Nie ma takiej strony',
    lead: 'Adres mógł się zmienić albo zawiera literówkę.',
    back: 'Wróć na stronę główną',
  },
}

export default pl

export type Dictionary = typeof pl
