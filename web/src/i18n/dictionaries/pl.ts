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
    label: 'Menu główne',
    home: 'Strona główna',
    switchLanguage: 'English',
    openMenu: 'Otwórz menu',
    closeMenu: 'Zamknij menu',
    trips: 'Wyjazdy',
    whyUs: 'Dlaczego z nami?',
    faq: 'FAQ',
    about: 'O nas',
    gallery: 'Galeria',
    contact: 'Kontakt',
  },
  trips: {
    heading: 'Wyjazdy',
    none: 'Nowe terminy wkrótce. Zajrzyj tu za jakiś czas albo napisz do nas.',
    price: 'Cena',
    perPerson: 'za osobę',
    deposit: 'Zaliczka',
    places: 'Liczba miejsc',
    distance: 'Dystans',
    elevation: 'Przewyższenie',
    programme: 'Program dzień po dniu',
    day: 'Dzień',
    route: 'Trasa',
    gallery: 'Zdjęcia',
    facts: 'Najważniejsze informacje',
    past: 'Ten wyjazd już się odbył. Aktualne terminy znajdziesz na liście wyjazdów.',
    dates: 'Termin',
    details: 'Zobacz szczegóły',
    pricePerPerson: 'Cena za osobę',
    onBooking: 'przy zapisie',
    included: 'W cenie',
    excluded: 'Poza ceną',
    about: 'O wyjeździe',
    routeMap: 'Mapa trasy',
    ask: 'Zapytaj o ten wyjazd',
    breadcrumb: 'Ścieżka',
    kind: { road: 'Szosa', gravel: 'Gravel' },
    status: { open: 'Zapisy otwarte', last_places: 'Ostatnie miejsca', full: 'Brak miejsc' },
  },
  pages: {
    photo: 'Zdjęcie',
    empty: 'Treść tej strony jest w przygotowaniu. Zajrzyj tu wkrótce.',
    faqTitle: 'Najczęściej zadawane pytania',
    effectiveFrom: 'Obowiązuje od',
  },
  contact: {
    email: 'E-mail',
    phone: 'Telefon',
    social: 'Znajdziesz nas też tutaj',
  },
  documents: {
    label: 'Dokumenty',
    termsOfParticipation: 'Ogólne Warunki Uczestnictwa',
    financialGuarantee: 'Zabezpieczenie finansowe',
    termsOfService: 'Regulamin świadczenia usług drogą elektroniczną',
  },
  home: {
    heading: 'Enjoy the Ride',
    lead: 'Obozy i wyjazdy kolarskie po Europie.',
    cta: 'Zobacz wyjazdy',
    nextDates: 'Najbliższe terminy',
    upcoming: 'Najbliższe wyjazdy',
    allTrips: 'Wszystkie wyjazdy',
  },
  error: {
    heading: 'Coś poszło nie tak',
    lead: 'Strona nie mogła się wyświetlić. Spróbuj jeszcze raz — jeśli błąd wraca, daj nam znać.',
    reference: 'Numer zgłoszenia',
    retry: 'Spróbuj ponownie',
  },
  footer: {
    tagline: 'Obozy i wyjazdy kolarskie po Europie.',
    nip: 'NIP',
    regon: 'REGON',
    tourismRegister: 'Nr wpisu do rejestru organizatorów turystyki',
    social: 'Media społecznościowe',
  },
  forms: {
    tooManyAttempts: 'Za dużo prób w krótkim czasie. Odczekaj minutę i spróbuj ponownie.',
  },
  serviceEmails: {
    title: 'Maile o zapisie',
    heading: 'Maile o Twoim zapisie',
    lead: 'Ten mail dotyczył Twojego zapisu na wyjazd — potwierdzenia, zmiany statusu, zaliczki albo umowy. Takie wiadomości przychodzą tylko w tej sprawie i tylko dopóki trwa, więc nie ma z nich wypisania: nic się nie zmieniło.',
    cancel:
      'Chcesz zrezygnować z wyjazdu albo coś zmienić? Odpowiedz na tamten mail — trafi prosto do nas.',
    back: 'Wróć na stronę główną',
  },
  preview: {
    banner: 'Podgląd wersji roboczej — odwiedzający widzą tylko wersję opublikowaną.',
    exit: 'Zakończ podgląd',
  },
  notFound: {
    heading: 'Nie ma takiej strony',
    lead: 'Adres mógł się zmienić albo zawiera literówkę.',
    back: 'Wróć na stronę główną',
  },
}

export default pl

export type Dictionary = typeof pl
