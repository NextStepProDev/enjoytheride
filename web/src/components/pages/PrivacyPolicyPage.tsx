import { isValidElement, type ReactNode } from 'react'

import type { Locale } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'
import { getSiteConfig } from '@/lib/content'
import {
  ACCOUNTING_RETENTION_YEARS,
  BACKUP_RETENTION_DAYS,
  CONTACT_MESSAGE_MONTHS,
  CONTRACT_RETENTION_YEARS,
  NEWSLETTER_PROOF_YEARS,
  PENDING_NEWSLETTER_DAYS,
  PRIVACY_POLICY_VERSION,
  policyDate,
  UNREALISED_BOOKING_MONTHS,
} from '@/lib/privacy'
import { PRIVACY_POLICY } from '@/lib/seo'
import { headingId, tocEntries, type TocEntry } from '@/lib/toc'
import type { SiteConfig } from '@/payload-types'

import { ContentPage } from './ContentPage'
import { contentMetadata, type PageDefinition } from './pageRoute'

/**
 * The privacy policy (stage 4, 18.12.2026) — `/polityka-prywatnosci` ↔
 * `/en/privacy-policy`. In CODE, not in the panel, as in abcwspinania: it
 * describes what the code does, so it changes with the code. The numbers
 * come from `lib/privacy.ts`; read its warning before changing anything the
 * site does with personal data.
 *
 * The controller is Agata (decided 18.12.2026), as a sole trader: her
 * company's details come from the panel (`site-config` → "Dane firmy"), so the
 * public repository holds no personal data. Until the company name and the
 * contact email are filled in, the page says "being prepared" and is not
 * indexed — a policy that names no controller is no policy.
 *
 * Both languages are written out in full below; the Polish one is binding
 * (the English page says so). A change to one = a change to the other in
 * the same commit, with a new `PRIVACY_POLICY_VERSION`.
 */

interface Controller {
  name: string
  address: string
  nip: string | null
  regon: string | null
  email: string
  phone: string | null
  social: boolean
}

function controllerOf(config: SiteConfig): Controller | null {
  const company = config.company
  const name = company?.name?.trim()
  const email = config.email?.trim()
  if (!name || !email) return null
  const town = [company?.postalCode, company?.city].map((part) => part?.trim()).filter(Boolean)
  return {
    name,
    address: [company?.street?.trim(), town.join(' ')].filter(Boolean).join(', '),
    nip: company?.nip?.trim() || null,
    regon: company?.regon?.trim() || null,
    email,
    phone: config.phone?.trim() || null,
    social: Boolean(config.instagram?.trim() || config.facebook?.trim()),
  }
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-12">
      <h2 id={headingId(title)} className="text-[24px] leading-tight sm:text-[28px]">
        {title}
      </h2>
      <div className="mt-4 flex flex-col gap-3 text-[17px] leading-7">{children}</div>
    </section>
  )
}

/**
 * The contents of the policy, read from its own `Section`s — the titles are
 * written once, in the text; this walks the elements the policy returns.
 * A `Section` inside a condition (the social profiles) counts only when it
 * renders. The ids are `Section`'s own (`headingId`), so the links match.
 */
function sectionsOf(node: ReactNode): TocEntry[] {
  const titles: string[] = []
  const walk = (child: ReactNode): void => {
    if (Array.isArray(child)) return child.forEach(walk)
    if (!isValidElement<{ title?: string; children?: ReactNode }>(child)) return
    if (child.type === Section && child.props.title) titles.push(child.props.title)
    walk(child.props.children)
  }
  walk(node)
  return tocEntries(titles)
}

function List({ children }: { children: ReactNode }) {
  return <ul className="flex list-disc flex-col gap-2 pl-6 marker:text-muted">{children}</ul>
}

function Mail({ to }: { to: string }) {
  return (
    <a href={`mailto:${to}`} className="text-accent-dark underline underline-offset-4">
      {to}
    </a>
  )
}

const UODO = {
  pl: 'Prezes Urzędu Ochrony Danych Osobowych, ul. Stawki 2, 00-193 Warszawa (uodo.gov.pl)',
  en: 'the President of the Personal Data Protection Office (Prezes Urzędu Ochrony Danych Osobowych), ul. Stawki 2, 00-193 Warsaw, Poland (uodo.gov.pl)',
}

function PolicyPl({ c }: { c: Controller }) {
  const mail = <Mail to={c.email} />
  return (
    <>
      <Section title="1. Kogo dotyczy ta polityka">
        <p>
          Ta polityka wyjaśnia, jak przetwarzamy dane osobowe osób, które odwiedzają stronę
          enjoy-the-ride.eu, zapisują się na nasze wyjazdy, biorą w nich udział albo kontaktują się
          z nami. Stosujemy przepisy rozporządzenia Parlamentu Europejskiego i Rady (UE) 2016/679
          (RODO) oraz polskiej ustawy o ochronie danych osobowych.
        </p>
      </Section>

      <Section title="2. Administrator danych">
        <p>
          Administratorem Twoich danych osobowych jest przedsiębiorca prowadzący działalność
          gospodarczą pod firmą <strong>{c.name}</strong>
          {c.address && <>, {c.address}</>}
          {c.nip && <>, NIP {c.nip}</>}
          {c.regon && <>, REGON {c.regon}</>} — organizator wyjazdów Enjoy the Ride (dalej: „my”).
        </p>
        <p>
          We wszystkich sprawach dotyczących danych osobowych napisz na {mail}
          {c.phone && <> albo zadzwoń: {c.phone}</>}. Nie wyznaczyliśmy inspektora ochrony danych —
          przy naszej skali działalności nie mamy takiego obowiązku; sprawami danych zajmujemy się
          bezpośrednio.
        </p>
      </Section>

      <Section title="3. Jakie dane przetwarzamy, w jakim celu i na jakiej podstawie">
        <List>
          <li>
            <strong>Zapis na wyjazd.</strong> Imię, nazwisko, data urodzenia, adres zamieszkania,
            adres e-mail, numer telefonu, wybrany wyjazd, język formularza oraz to, co dopiszesz w
            polach „Z kim jedziesz” i „Uwagi”. Używamy ich, żeby przyjąć zapis, potwierdzić go,
            skontaktować się z Tobą w sprawie wyjazdu, zawrzeć i wykonać umowę o udział w imprezie
            turystycznej (m.in. rezerwacje noclegów i usług na miejscu, przydział pokoi, informacje
            organizacyjne przed wyjazdem i w jego trakcie). Datę urodzenia zbieramy, bo w wyjazdach
            uczestniczą wyłącznie osoby pełnoletnie w dniu ich rozpoczęcia, a także na potrzeby
            ubezpieczenia; adres — do umowy. Podstawa: umowa i działania przed jej zawarciem,
            podjęte na Twoje żądanie (art. 6 ust. 1 lit. b RODO).
          </li>
          <li>
            <strong>Potwierdzenie zapoznania się z polityką.</strong> Przy zapisie zapisujemy
            dokładną treść zaznaczonej klauzuli, jej wersję i datę, a jeśli obowiązują — wersję
            zaakceptowanych Ogólnych Warunków Uczestnictwa oraz Standardowego Formularza
            Informacyjnego, z którym potwierdzasz zapoznanie się. Po to, żeby móc wykazać, co i
            kiedy zostało Ci przekazane. Podstawa: obowiązek wykazania zgodności z RODO (art. 6 ust.
            1 lit. c w zw. z art. 5 ust. 2 RODO) oraz nasz prawnie uzasadniony interes (art. 6 ust.
            1 lit. f RODO).
          </li>
          <li>
            <strong>Osoba, z którą jedziesz.</strong> Jeśli w polu „Z kim jedziesz” podasz imię i
            nazwisko innej osoby, użyjemy go wyłącznie do wspólnego przydziału pokoju lub miejsca.
            Podawaj je za wiedzą tej osoby. Podstawa: nasz prawnie uzasadniony interes w
            zorganizowaniu wyjazdu zgodnie z Waszą prośbą (art. 6 ust. 1 lit. f RODO).
          </li>
          <li>
            <strong>Skąd o nas wiesz.</strong> Jeśli w polu „Skąd o nas wiesz?” wybierzesz
            odpowiedź, użyjemy jej tylko w zbiorczych zestawieniach — żeby wiedzieć, które sposoby
            docierania do uczestników (np. reklamy, media społecznościowe, polecenia) działają. Nie
            łączymy jej z danymi z innych źródeł ani nie przekazujemy nikomu. Podstawa: nasz prawnie
            uzasadniony interes w ocenie skuteczności promocji (art. 6 ust. 1 lit. f RODO).
          </li>
          <li>
            <strong>Informacje o zdrowiu.</strong> Nie prosimy o nie w formularzu i prosimy nie
            wpisywać ich w polu „Uwagi” (np. alergii, chorób, przyjmowanych leków) — jeśli będą
            potrzebne, ustalimy je osobno. Zwykłe preferencje żywieniowe (np. dieta wegetariańska)
            nie są informacją o zdrowiu. Jeśli sam przekażesz nam informacje o alergii, lekach,
            diecie wynikającej ze stanu zdrowia lub o samym stanie zdrowia, użyjemy ich wyłącznie po
            to, by zapewnić Ci bezpieczeństwo i odpowiednią opiekę w czasie wyjazdu, na podstawie
            Twojej wyraźnej zgody (art. 9 ust. 2 lit. a RODO), którą możesz w każdej chwili wycofać.
          </li>
          <li>
            <strong>Płatności i rozliczenia.</strong> Dane z przelewów (imię i nazwisko lub nazwa
            płatnika, numer rachunku, kwota, tytuł, data) oraz dane potrzebne do wystawienia
            dokumentów księgowych. Po to, żeby rozliczyć zaliczkę i cenę wyjazdu oraz wypełnić
            obowiązki podatkowe i rachunkowe. Podstawa: umowa (art. 6 ust. 1 lit. b RODO) i
            obowiązki prawne (art. 6 ust. 1 lit. c RODO).
          </li>
          <li>
            <strong>Obowiązki organizatora turystyki.</strong> Ustawa o imprezach turystycznych i
            powiązanych usługach turystycznych nakłada na organizatora obowiązki wobec podróżnych,
            m.in. zabezpieczenie finansowe na wypadek niewypłacalności i pomoc w trudnej sytuacji
            podczas wyjazdu. Dane potrzebne do ich wykonania przetwarzamy na podstawie art. 6 ust. 1
            lit. c RODO, a w sytuacji zagrożenia życia lub zdrowia — także art. 6 ust. 1 lit. d RODO
            (ochrona Twoich żywotnych interesów).
          </li>
          <li>
            <strong>Formularz kontaktowy.</strong> Imię i nazwisko, adres e-mail, numer telefonu
            (jeśli go podasz), temat i ewentualnie wybrany wyjazd, treść wiadomości, język strony
            oraz treść, wersję i datę zaznaczonej klauzuli. Używamy ich, żeby odpowiedzieć na Twoją
            wiadomość — mailem albo, jeśli podasz telefon i o to poprosisz, telefonicznie. Podstawa:
            działania przed zawarciem umowy, gdy pytasz o wyjazd (art. 6 ust. 1 lit. b RODO), a w
            pozostałych sprawach — nasz prawnie uzasadniony interes w udzieleniu odpowiedzi (art. 6
            ust. 1 lit. f RODO). Treść klauzuli zapisujemy z tych samych powodów co przy zapisie na
            wyjazd.
          </li>
          <li>
            <strong>Kontakt poza formularzem.</strong> Gdy piszesz do nas e-mailem, dzwonisz lub
            odpowiadasz na nasz mail, przetwarzamy Twoje dane kontaktowe i treść korespondencji,
            żeby odpowiedzieć. Podstawa: działania przed zawarciem umowy lub jej wykonanie (art. 6
            ust. 1 lit. b RODO), a w pozostałych sprawach — nasz prawnie uzasadniony interes w
            udzieleniu odpowiedzi (art. 6 ust. 1 lit. f RODO).
          </li>
          <li>
            <strong>Wiadomości w sprawie wyjazdu.</strong> Po zapisie wysyłamy Ci potwierdzenie i
            wiadomości organizacyjne dotyczące Twojego wyjazdu. To część wykonania umowy, nie
            marketing. Nie wysyłamy newslettera ani informacji handlowych bez Twojej osobnej zgody.
          </li>
          <li>
            <strong>Newsletter.</strong> Jeśli zapiszesz się na newsletter (formularz na dole
            strony), przetwarzamy Twój adres e-mail, język strony, treść i datę zgody oraz daty
            potwierdzenia i ewentualnego wypisania. Wysyłamy informacje o nowych wyjazdach,
            terminach i promocjach. Zapis potwierdzasz kliknięciem w link z maila — bez tego nic Ci
            nie wysyłamy. Podstawa: Twoja zgoda (art. 6 ust. 1 lit. a RODO), która jest też zgodą na
            otrzymywanie informacji handlowych e-mailem, wymaganą przez Prawo komunikacji
            elektronicznej. Możesz ją wycofać w każdej chwili linkiem „Wypisz się z newslettera” w
            każdej wiadomości, przyciskiem rezygnacji w Twojej skrzynce albo pisząc do nas. Po
            wypisaniu przechowujemy informację o zgodzie i jej wycofaniu, żeby móc wykazać, że
            wysyłaliśmy zgodnie z prawem — podstawa: nasz prawnie uzasadniony interes (art. 6 ust. 1
            lit. f RODO).
          </li>
          <li>
            <strong>Dochodzenie i obrona roszczeń.</strong> W razie sporu możemy wykorzystać dane z
            zapisu, umowy i korespondencji. Podstawa: nasz prawnie uzasadniony interes (art. 6 ust.
            1 lit. f RODO).
          </li>
          <li>
            <strong>Bezpieczeństwo strony.</strong> Serwer zapisuje w dziennikach techniczne
            informacje o każdym żądaniu: adres IP, datę i godzinę, odwiedzany adres i rodzaj
            przeglądarki. Żeby ograniczyć nadużycia formularzy (zapisu, kontaktowego i newslettera),
            aplikacja liczy próby wysłania z danego adresu IP — trzyma go wyłącznie w pamięci
            operacyjnej serwera, nie zapisuje go na dysku ani w bazie danych, a pamięć ta jest
            czyszczona przy każdym ponownym uruchomieniu aplikacji (m.in. przy każdej aktualizacji
            strony). Formularze zawierają też niewidoczne zabezpieczenia przed automatami (ukryte
            pole i podpisany czas wyświetlenia), które nie zbierają żadnych danych o Tobie.
            Podstawa: nasz prawnie uzasadniony interes w ochronie strony i Twoich danych (art. 6
            ust. 1 lit. f RODO).
          </li>
        </List>
        <p>
          Podanie danych w formularzu jest dobrowolne, ale niezbędne do przyjęcia zapisu i zawarcia
          umowy — bez nich nie możemy zapisać Cię na wyjazd. Podanie danych w polach „Z kim
          jedziesz”, „Skąd o nas wiesz?” i „Uwagi” jest w pełni dobrowolne. W formularzu kontaktowym
          bez imienia i nazwiska, adresu e-mail i treści nie możemy odpowiedzieć; telefon, temat i
          wyjazd są dobrowolne.
        </p>
      </Section>

      <Section title="4. Skąd mamy dane">
        <p>
          Dane pochodzą od Ciebie — z formularza zapisu, formularza kontaktowego, korespondencji i
          płatności. Jeśli ktoś wpisał Cię jako osobę, z którą jedzie, Twoje imię i nazwisko mamy od
          tej osoby; używamy go tylko do przydziału pokoi, a wszystkie prawa opisane niżej
          przysługują także Tobie.
        </p>
      </Section>

      <Section title="5. Jak długo przechowujemy dane">
        <List>
          <li>
            <strong>Zapis z wpłatą lub zakończony rezygnacją</strong> — przez czas wykonania umowy,
            a potem do przedawnienia roszczeń z umowy o udział w imprezie turystycznej (także o
            opłaty i zwroty po rezygnacji): {CONTRACT_RETENTION_YEARS} lata od zakończenia wyjazdu,
            a ponieważ termin przedawnienia kończy się z ostatnim dniem roku kalendarzowego (
            {'art.\u00A0118 Kodeksu cywilnego'}) — do 31 grudnia roku, w którym te{' '}
            {CONTRACT_RETENTION_YEARS} lata upływają.
          </li>
          <li>
            <strong>Zapis bez wpłaty</strong> (zgłoszenie, za którym nie poszła wpłata, oraz lista
            rezerwowa) — do {UNREALISED_BOOKING_MONTHS} miesięcy od zakończenia wyjazdu.
          </li>
          <li>
            <strong>Dokumenty rozliczeniowe</strong> (dane z przelewów i dokumentów księgowych) —
            przez {ACCOUNTING_RETENTION_YEARS} lat od końca roku kalendarzowego, w którym upłynął
            termin płatności podatku, jak wymagają przepisy podatkowe.
          </li>
          <li>
            <strong>Newsletter</strong> — do wypisania się. Zapis niepotwierdzony linkiem z maila
            usuwamy po {PENDING_NEWSLETTER_DAYS} dniach. Po wypisaniu zostaje sam adres z datami
            zgody i wypisania, przez {NEWSLETTER_PROOF_YEARS} lata, potem jest usuwany
            automatycznie.
          </li>
          <li>
            <strong>Wiadomości z formularza kontaktowego</strong> — {CONTACT_MESSAGE_MONTHS}{' '}
            miesięcy od wysłania, potem są usuwane automatycznie. Jeśli z rozmowy wyniknie zapis na
            wyjazd, dane z zapisu przechowujemy zgodnie z okresami podanymi wyżej.
          </li>
          <li>
            <strong>Korespondencja</strong> niezwiązana z zapisem — do roku od zakończenia sprawy;
            związana z zapisem — tak długo jak zapis.
          </li>
          <li>
            <strong>Informacje o zdrowiu</strong>, jeśli je przekazałeś — do zakończenia wyjazdu,
            chyba że są potrzebne do wyjaśnienia zdarzenia, które miało miejsce w jego trakcie.
          </li>
          <li>
            <strong>Dzienniki serwera</strong> — mają ograniczoną objętość; najstarsze wpisy są
            automatycznie nadpisywane nowymi.
          </li>
          <li>
            <strong>Kopie zapasowe</strong> — zaszyfrowane kopie bazy danych przechowujemy do{' '}
            {BACKUP_RETENTION_DAYS} dni, potem są usuwane automatycznie. Dane usunięte z serwisu
            znikają więc z kopii najpóźniej po tym czasie.
          </li>
        </List>
        <p>
          Jeśli przetwarzanie opiera się na Twojej zgodzie, kończy się z chwilą jej wycofania. Gdy
          okres przechowywania zapisu się kończy, system automatycznie usuwa z niego dane osobowe —
          zostaje tylko anonimowa informacja o wyjeździe, statusie, kwocie i odpowiedzi „Skąd o nas
          wiesz?”, do statystyk.
        </p>
      </Section>

      <Section title="6. Komu przekazujemy dane">
        <p>
          Nie sprzedajemy danych i nie udostępniamy ich nikomu w celach marketingowych. Dane
          powierzamy wyłącznie firmom, które przetwarzają je na nasze zlecenie, na podstawie umów
          powierzenia, i tylko w zakresie potrzebnym do ich usługi:
        </p>
        <List>
          <li>
            <strong>dostawca infrastruktury serwerowej</strong> (centrum danych w Unii Europejskiej)
            — serwer, na którym działają strona i baza danych;
          </li>
          <li>
            <strong>Brevo</strong> (Sendinblue SAS, Francja) — wysyłka maili z potwierdzeniami
            zapisów, wiadomości organizacyjnych, newslettera oraz powiadomień do nas o wiadomościach
            z formularza kontaktowego. Otwarcia wiadomości są zliczane wyłącznie w trybie
            zanonimizowanym: statystyki są zbiorcze i nie są przypisywane do konkretnej osoby;
          </li>
          <li>
            <strong>Cloudflare</strong> (Cloudflare, Inc., USA) — pośredniczy w ruchu do strony,
            przyspiesza ją i chroni przed atakami; widzi m.in. adres IP i dane techniczne
            przeglądarki. Przekazuje też do naszej skrzynki maile wysłane na adresy w domenie strony
            (np. kontakt@), bez ich przechowywania;
          </li>
          <li>
            <strong>Google</strong> (Google Ireland Ltd.) — przechowywanie kopii zapasowych na Dysku
            Google. Kopie są szyfrowane, zanim opuszczą nasz serwer, więc Google nie ma dostępu do
            ich treści;
          </li>
          <li>
            <strong>dostawca poczty e-mail</strong> — obsługuje skrzynkę, na którą przychodzą
            powiadomienia o zapisach i Twoje odpowiedzi;
          </li>
          <li>
            <strong>osoba zajmująca się techniczną obsługą strony</strong> — utrzymuje stronę i
            serwer, ma dostęp do danych tylko wtedy, gdy jest to potrzebne do usunięcia awarii.
          </li>
        </List>
        <p>
          Gdy jest to potrzebne do wykonania umowy, przekazujemy dane innym podmiotom, które
          przetwarzają je jako odrębni administratorzy, na własnych zasadach:
        </p>
        <List>
          <li>
            obiektom noclegowym, przewoźnikom, przewodnikom, wypożyczalniom rowerów i innym
            dostawcom usług wchodzących w skład wyjazdu — zwykle imię i nazwisko, a gdy wymaga tego
            prawo miejsca pobytu (np. obowiązek meldunkowy) — także datę urodzenia lub dane z
            dokumentu tożsamości;
          </li>
          <li>
            ubezpieczycielowi — jeśli wyjazd obejmuje ubezpieczenie: dane potrzebne do objęcia Cię
            ochroną (imię, nazwisko, data urodzenia, adres);
          </li>
          <li>
            podmiotowi udzielającemu zabezpieczenia finansowego, Turystycznemu Funduszowi
            Gwarancyjnemu i marszałkowi województwa — wyłącznie w razie niewypłacalności
            organizatora, w zakresie potrzebnym do zorganizowania powrotu lub zwrotu wpłat;
          </li>
          <li>bankowi — przy płatnościach;</li>
          <li>
            biuru rachunkowemu — jeśli prowadzi naszą księgowość — dane z dokumentów
            rozliczeniowych;
          </li>
          <li>
            organom publicznym, służbom ratunkowym i placówkom medycznym — gdy wymaga tego prawo
            albo gdy chodzi o Twoje życie lub zdrowie.
          </li>
        </List>
      </Section>

      <Section title="7. Przekazywanie danych poza Europejski Obszar Gospodarczy">
        <p>
          Cloudflare, Inc. ma siedzibę w USA. Przekazanie danych odbywa się na podstawie decyzji
          Komisji Europejskiej stwierdzającej odpowiedni stopień ochrony (EU-US Data Privacy
          Framework), w którym Cloudflare uczestniczy, oraz standardowych klauzul umownych. Nasi
          pozostali dostawcy mogą korzystać z podwykonawców spoza EOG wyłącznie przy zastosowaniu
          takich zabezpieczeń.
        </p>
        <p>
          Jeśli wyjazd odbywa się w kraju spoza EOG, przekazujemy tamtejszym dostawcom usług dane
          niezbędne do wykonania umowy (np. rezerwacji noclegu). Jeżeli dla danego kraju nie wydano
          decyzji o odpowiednim stopniu ochrony, podstawą jest art. 49 ust. 1 lit. b RODO —
          przekazanie niezbędne do wykonania umowy z Tobą. Kopię zabezpieczeń możesz otrzymać,
          pisząc na {mail}.
        </p>
      </Section>

      <Section title="8. Twoje prawa">
        <p>Masz prawo:</p>
        <List>
          <li>dostępu do swoich danych i otrzymania ich kopii (art. 15 RODO);</li>
          <li>sprostowania danych nieprawidłowych i uzupełnienia niekompletnych (art. 16);</li>
          <li>usunięcia danych — gdy nie ma już podstawy, by je przetwarzać (art. 17);</li>
          <li>ograniczenia przetwarzania (art. 18);</li>
          <li>
            przeniesienia danych, które nam podałeś, w ustrukturyzowanym formacie — gdy przetwarzamy
            je na podstawie umowy lub zgody (art. 20);
          </li>
          <li>
            sprzeciwu wobec przetwarzania opartego na naszym prawnie uzasadnionym interesie — z
            przyczyn związanych z Twoją szczególną sytuacją (art. 21);
          </li>
          <li>
            wycofania zgody w dowolnym momencie, jeśli przetwarzanie się na niej opiera — bez wpływu
            na zgodność z prawem przetwarzania przed jej wycofaniem (art. 7 ust. 3).
          </li>
        </List>
        <p>
          Żeby skorzystać z praw, napisz na {mail} albo odpowiedz na mail potwierdzający zapis.
          Odpowiemy bez zbędnej zwłoki, najpóźniej w ciągu miesiąca; w szczególnie złożonych
          sprawach termin może zostać przedłużony o kolejne dwa miesiące — wtedy poinformujemy Cię o
          tym. Możemy poprosić o informacje potrzebne do potwierdzenia, że wniosek składa osoba,
          której dane dotyczą. Usunięcie danych może nie być możliwe, dopóki trwa umowa lub przepisy
          nakazują nam je przechowywać — wtedy wyjaśnimy dlaczego.
        </p>
        <p>
          Jeśli uważasz, że przetwarzamy Twoje dane niezgodnie z prawem, możesz złożyć skargę do
          organu nadzorczego: {UODO.pl}.
        </p>
      </Section>

      <Section title="9. Ciasteczka i zasoby innych firm">
        <p>
          Strona nie używa ciasteczek reklamowych ani analitycznych, nie śledzi Cię między stronami
          i nie profiluje. Dlatego nie wyświetlamy banera zgody na ciasteczka. Czcionki, zdjęcia,
          filmy i mapy wczytują się z naszego serwera — strona nie pobiera niczego z serwerów innych
          firm (poza Cloudflare, przez który przechodzi cały ruch), a linki do naszych profili w
          mediach społecznościowych są zwykłymi linkami, bez osadzonych wtyczek.
        </p>
        <p>
          Cloudflare może zapisać techniczne ciasteczko (<code>__cf_bm</code>, ważne do 30 minut),
          które pomaga odróżnić ruch ludzi od automatów i chroni stronę przed atakami — jest
          niezbędne do jej bezpiecznego działania. Ciasteczka panelu administracyjnego dotyczą
          wyłącznie osób, które w nim pracują.
        </p>
      </Section>

      {c.social && (
        <Section title="10. Nasze profile w mediach społecznościowych">
          <p>
            Prowadzimy profile w serwisach Meta (Instagram, Facebook). Gdy je odwiedzasz lub
            wchodzisz z nami w interakcję, Twoje dane przetwarza Meta Platforms Ireland Ltd. na
            własnych zasadach, opisanych w jej polityce prywatności. W zakresie statystyk profilu
            jesteśmy z Meta współadministratorami (art. 26 RODO); Meta odpowiada za realizację
            Twoich praw w tym zakresie. Wiadomości, które nam tam wyślesz, wykorzystujemy tylko,
            żeby odpowiedzieć (art. 6 ust. 1 lit. f RODO).
          </p>
        </Section>
      )}

      <Section title={`${c.social ? 11 : 10}. Zautomatyzowane decyzje`}>
        <p>
          Nie podejmujemy wobec Ciebie decyzji opartych wyłącznie na zautomatyzowanym przetwarzaniu,
          które wywoływałyby skutki prawne lub w podobny sposób istotnie na Ciebie wpływały, i nie
          profilujemy Cię. Jedyny automatyzm to kolejność na liście rezerwowej: gdy na wyjeździe nie
          ma już miejsc, nowy zapis trafia na listę, a o przyjęciu z niej decyduje organizator.
        </p>
      </Section>

      <Section title={`${c.social ? 12 : 11}. Bezpieczeństwo`}>
        <p>
          Połączenie ze stroną jest szyfrowane (HTTPS). Dostęp do danych zapisów ma wyłącznie
          organizator oraz — w zakresie niezbędnym do utrzymania strony — osoba zajmująca się jej
          obsługą techniczną; dostęp do panelu jest chroniony hasłem, przechowywanym jako skrót
          kryptograficzny. Zbieramy tylko dane potrzebne do wyjazdu. Kopie zapasowe są szyfrowane,
          zanim opuszczą serwer. Jeśli dojdzie do naruszenia ochrony danych, które może powodować
          wysokie ryzyko dla Twoich praw, poinformujemy Cię o tym.
        </p>
      </Section>

      <Section title={`${c.social ? 13 : 12}. Zmiany polityki`}>
        <p>
          Jeśli zmienimy sposób przetwarzania danych, zaktualizujemy tę stronę i datę wersji na
          górze. O istotnych zmianach, które dotyczą trwającego zapisu, poinformujemy uczestników
          mailem. Poprzednie wersje udostępnimy na prośbę.
        </p>
      </Section>
    </>
  )
}

function PolicyEn({ c }: { c: Controller }) {
  const mail = <Mail to={c.email} />
  return (
    <>
      <p className="mt-6 text-muted">
        This is a translation. In case of any difference, the Polish version is binding.
      </p>

      <Section title="1. Who this policy is for">
        <p>
          This policy explains how we process the personal data of people who visit
          enjoy-the-ride.eu, book our trips, take part in them or contact us. We apply Regulation
          (EU) 2016/679 of the European Parliament and of the Council (the GDPR) and the Polish
          Personal Data Protection Act.
        </p>
      </Section>

      <Section title="2. The data controller">
        <p>
          The controller of your personal data is the sole trader doing business as{' '}
          <strong>{c.name}</strong>
          {c.address && <>, {c.address}</>}
          {c.nip && <>, NIP (tax no.) {c.nip}</>}
          {c.regon && <>, REGON {c.regon}</>} — the organiser of Enjoy the Ride trips (“we”).
        </p>
        <p>
          For anything about personal data, write to {mail}
          {c.phone && <> or call {c.phone}</>}. We have not appointed a data protection officer — at
          our scale the law does not require one; we handle data matters ourselves.
        </p>
      </Section>

      <Section title="3. What data we process, why, and on what legal basis">
        <List>
          <li>
            <strong>Booking a trip.</strong> First and last name, date of birth, home address, email
            address, phone number, the chosen trip, the language of the form, and whatever you add
            under “Who are you travelling with” and “Notes”. We use them to take and confirm your
            booking, to contact you about the trip, and to conclude and perform the package travel
            contract (including accommodation and on-site bookings, room allocation, and practical
            information before and during the trip). We ask for your date of birth because our trips
            are for adults only (18 on the first day of the trip) and for insurance; your address is
            needed for the contract. Legal basis: the contract and steps taken at your request
            before entering into it (Art. 6(1)(b) GDPR).
          </li>
          <li>
            <strong>Acknowledging this policy.</strong> With your booking we store the exact text of
            the clause you ticked, its version and date, and — where they apply — the version of the
            General Terms of Participation you accepted and of the Standard Information Form you
            confirmed having read, so that we can show what you were told and when. Legal basis: our
            duty to demonstrate compliance (Art. 6(1)(c) in connection with Art. 5(2) GDPR) and our
            legitimate interest (Art. 6(1)(f) GDPR).
          </li>
          <li>
            <strong>The person you travel with.</strong> If you give another person’s name under
            “Who are you travelling with”, we use it only to put you in the same room or place.
            Please give it with that person’s knowledge. Legal basis: our legitimate interest in
            organising the trip as you both asked (Art. 6(1)(f) GDPR).
          </li>
          <li>
            <strong>How you heard about us.</strong> If you choose an answer under “How did you hear
            about us?”, we use it only in totals — to learn which ways of reaching participants
            (e.g. ads, social media, recommendations) work. We do not combine it with data from
            other sources or pass it to anyone. Legal basis: our legitimate interest in assessing
            how well our promotion works (Art. 6(1)(f) GDPR).
          </li>
          <li>
            <strong>Health information.</strong> The form does not ask for it, and please do not
            write it in the “Notes” field (e.g. allergies, conditions, medication) — if it is
            needed, we will arrange it separately. Ordinary food preferences (e.g. a vegetarian
            diet) are not health information. If you choose to tell us about allergies, medication,
            a diet that follows from your health, or your health itself, we use it only to keep you
            safe and look after you during the trip, based on your explicit consent (Art. 9(2)(a)
            GDPR), which you may withdraw at any time.
          </li>
          <li>
            <strong>Payments and accounting.</strong> Transfer details (the payer’s name, account
            number, amount, reference, date) and what is needed for accounting documents — to settle
            the deposit and the price and to meet tax and accounting duties. Legal basis: the
            contract (Art. 6(1)(b) GDPR) and legal obligations (Art. 6(1)(c) GDPR).
          </li>
          <li>
            <strong>Duties of a package travel organiser.</strong> The Polish Package Travel Act
            places duties on the organiser towards travellers, including insolvency protection and
            assistance in difficulty during the trip. We process the data needed for them under Art.
            6(1)(c) GDPR and, where life or health is at risk, also Art. 6(1)(d) GDPR (your vital
            interests).
          </li>
          <li>
            <strong>The contact form.</strong> Your name, email address, phone number (if you give
            it), the topic and any trip you chose, the message, the language of the page, and the
            text, version and date of the clause you ticked. We use them to answer your message — by
            email or, if you give a phone number and ask for a call, by phone. Legal basis: steps
            before a contract when you ask about a trip (Art. 6(1)(b) GDPR), and otherwise our
            legitimate interest in replying (Art. 6(1)(f) GDPR). We store the clause for the same
            reasons as with a booking.
          </li>
          <li>
            <strong>Contact outside the form.</strong> When you email us, call us or reply to our
            emails, we process your contact details and the correspondence to answer you. Legal
            basis: steps before a contract or its performance (Art. 6(1)(b) GDPR), and otherwise our
            legitimate interest in replying (Art. 6(1)(f) GDPR).
          </li>
          <li>
            <strong>Messages about your trip.</strong> After you book, we send you a confirmation
            and practical messages about your trip. This is part of performing the contract, not
            marketing. We do not send newsletters or commercial information without your separate
            consent.
          </li>
          <li>
            <strong>Newsletter.</strong> If you sign up for the newsletter (the form at the bottom
            of the page), we process your email address, the language of the page, the text and date
            of your consent, and the dates you confirmed and, if so, unsubscribed. We send news of
            new trips, dates and offers. You confirm the sign-up by clicking the link in our email —
            until then we send you nothing. Legal basis: your consent (Art. 6(1)(a) GDPR), which is
            also the consent to commercial information by email required by the Polish Electronic
            Communications Law. You may withdraw it at any time with the “Unsubscribe from the
            newsletter” link in every message, your inbox’s unsubscribe button, or by writing to us.
            After you unsubscribe, we keep the record of your consent and its withdrawal to show
            that we sent lawfully — legal basis: our legitimate interest (Art. 6(1)(f) GDPR).
          </li>
          <li>
            <strong>Legal claims.</strong> In a dispute we may use the data from the booking, the
            contract and the correspondence. Legal basis: our legitimate interest (Art. 6(1)(f)
            GDPR).
          </li>
          <li>
            <strong>Security of the site.</strong> The server logs technical information about each
            request: the IP address, the date and time, the address visited and the browser type. To
            limit abuse of the forms (booking, contact and newsletter), the application counts
            attempts from each IP address — it holds the address only in the server’s working
            memory, never writes it to disk or to the database, and that memory is cleared whenever
            the application restarts (including every update of the site). The forms also have
            invisible protection against bots (a hidden field and a signed display time) which
            collects no data about you. Legal basis: our legitimate interest in protecting the site
            and your data (Art. 6(1)(f) GDPR).
          </li>
        </List>
        <p>
          Giving the data in the form is voluntary but necessary to take your booking and conclude
          the contract — without it we cannot book you on a trip. The “Who are you travelling with”,
          “How did you hear about us?” and “Notes” fields are entirely optional. In the contact form
          we cannot answer without your name, email address and message; the phone, topic and trip
          are optional.
        </p>
      </Section>

      <Section title="4. Where the data comes from">
        <p>
          From you — the booking form, the contact form, correspondence and payments. If someone
          named you as the person they travel with, we have your name from them; we use it only to
          allocate rooms, and all the rights described below are yours as well.
        </p>
      </Section>

      <Section title="5. How long we keep the data">
        <List>
          <li>
            <strong>A booking with a payment, or ended by cancellation</strong> — while the contract
            is performed, then until claims under the package travel contract become time-barred
            (including fees and refunds after a cancellation): {CONTRACT_RETENTION_YEARS} years
            after the trip ends and, as the limitation period ends on the last day of a calendar
            year (Art. 118 of the Polish Civil Code), until 31 December of the year in which those{' '}
            {CONTRACT_RETENTION_YEARS} years run out.
          </li>
          <li>
            <strong>A booking with no payment</strong> (a booking never followed by a payment, and
            the waiting list) — up to {UNREALISED_BOOKING_MONTHS} months after the trip ends.
          </li>
          <li>
            <strong>Accounting records</strong> (transfer and accounting document data) — for{' '}
            {ACCOUNTING_RETENTION_YEARS} years from the end of the calendar year in which the tax
            fell due, as tax law requires.
          </li>
          <li>
            <strong>Newsletter</strong> — until you unsubscribe. A sign-up not confirmed through the
            link in our email is deleted after {PENDING_NEWSLETTER_DAYS} days. After you
            unsubscribe, only the address with the dates of consent and withdrawal stays, for{' '}
            {NEWSLETTER_PROOF_YEARS} years, then it is deleted automatically.
          </li>
          <li>
            <strong>Messages from the contact form</strong> — {CONTACT_MESSAGE_MONTHS} months after
            they were sent, then deleted automatically. If a conversation leads to a booking, the
            booking’s data is kept for the periods above.
          </li>
          <li>
            <strong>Correspondence</strong> not related to a booking — up to a year after the matter
            is closed; related to a booking — as long as the booking.
          </li>
          <li>
            <strong>Health information</strong>, if you gave any — until the trip ends, unless it is
            needed to clarify an incident during the trip.
          </li>
          <li>
            <strong>Server logs</strong> — limited in size; the oldest entries are overwritten
            automatically.
          </li>
          <li>
            <strong>Backups</strong> — encrypted database copies are kept for up to{' '}
            {BACKUP_RETENTION_DAYS} days, then deleted automatically, so data removed from the site
            disappears from the copies within that time.
          </li>
        </List>
        <p>
          Processing based on your consent ends when you withdraw it. When a booking’s retention
          period ends, the system removes the personal data from it automatically — only an
          anonymous record of the trip, status, amount and the answer to “How did you hear about
          us?” stays, for statistics.
        </p>
      </Section>

      <Section title="6. Who receives the data">
        <p>
          We do not sell data or share it with anyone for marketing. We entrust it only to companies
          that process it on our behalf, under data processing agreements, and only as far as their
          service requires:
        </p>
        <List>
          <li>
            <strong>a server infrastructure provider</strong> (a data centre in the European Union)
            — the server running the site and the database;
          </li>
          <li>
            <strong>Brevo</strong> (Sendinblue SAS, France) — sending booking confirmations,
            practical messages, the newsletter, and our notifications about messages from the
            contact form. Open tracking is used in anonymised mode only: the statistics are
            aggregate and never tied to a person;
          </li>
          <li>
            <strong>Cloudflare</strong> (Cloudflare, Inc., USA) — carries the traffic to the site,
            speeds it up and protects it from attacks; it sees, among other things, the IP address
            and technical browser data. It also forwards emails sent to addresses on the site’s
            domain (such as kontakt@) to our mailbox, without storing them;
          </li>
          <li>
            <strong>Google</strong> (Google Ireland Ltd.) — storing backups on Google Drive. The
            copies are encrypted before they leave our server, so Google cannot read them;
          </li>
          <li>
            <strong>an email provider</strong> — runs the mailbox that receives booking
            notifications and your replies;
          </li>
          <li>
            <strong>the person who maintains the site</strong> — runs the site and the server, with
            access to data only when needed to fix a fault.
          </li>
        </List>
        <p>
          Where the contract requires it, we pass data to others who process it as independent
          controllers, under their own terms:
        </p>
        <List>
          <li>
            accommodation, carriers, guides, bike rentals and other providers of services that make
            up the trip — usually your name, and where local law requires it (e.g. registration of
            guests) also your date of birth or identity document details;
          </li>
          <li>
            an insurer — if the trip includes insurance: what is needed to cover you (name, date of
            birth, address);
          </li>
          <li>
            the provider of insolvency protection, the Polish Tourist Guarantee Fund (Turystyczny
            Fundusz Gwarancyjny) and the regional marshal — only if the organiser becomes insolvent,
            as far as needed to bring you home or refund payments;
          </li>
          <li>a bank — for payments;</li>
          <li>an accounting office — if it keeps our books — accounting document data;</li>
          <li>
            public authorities, emergency services and medical facilities — where the law requires
            it or your life or health is at stake.
          </li>
        </List>
      </Section>

      <Section title="7. Transfers outside the European Economic Area">
        <p>
          Cloudflare, Inc. is based in the USA. Transfers rely on the European Commission’s adequacy
          decision for the EU-US Data Privacy Framework, in which Cloudflare takes part, and on
          standard contractual clauses. Our other providers may use sub-processors outside the EEA
          only with such safeguards.
        </p>
        <p>
          If a trip takes place outside the EEA, we pass local providers the data needed to perform
          the contract (e.g. a hotel booking). Where there is no adequacy decision for that country,
          the basis is Art. 49(1)(b) GDPR — a transfer necessary to perform the contract with you.
          Write to {mail} for a copy of the safeguards.
        </p>
      </Section>

      <Section title="8. Your rights">
        <p>You have the right to:</p>
        <List>
          <li>access your data and receive a copy (Art. 15 GDPR);</li>
          <li>have inaccurate data corrected and incomplete data completed (Art. 16);</li>
          <li>have your data erased — when there is no longer a basis to process it (Art. 17);</li>
          <li>restrict processing (Art. 18);</li>
          <li>
            receive the data you gave us in a structured format and have it transmitted — where we
            process it under a contract or consent (Art. 20);
          </li>
          <li>
            object to processing based on our legitimate interest, on grounds relating to your
            particular situation (Art. 21);
          </li>
          <li>
            withdraw consent at any time where processing relies on it — without affecting the
            lawfulness of processing before the withdrawal (Art. 7(3)).
          </li>
        </List>
        <p>
          To exercise them, write to {mail} or reply to your booking confirmation. We answer without
          undue delay and within a month at the latest; for particularly complex requests this may
          be extended by two further months, and we will tell you if so. We may ask for information
          needed to confirm that the request comes from the person concerned. Erasure may not be
          possible while the contract runs or the law requires us to keep the data — we will then
          explain why.
        </p>
        <p>
          If you believe we process your data unlawfully, you may lodge a complaint with the
          supervisory authority: {UODO.en}, or with the authority in your country of residence.
        </p>
      </Section>

      <Section title="9. Cookies and third-party resources">
        <p>
          The site uses no advertising or analytics cookies, does not track you across sites and
          does not profile you — which is why there is no cookie consent banner. Fonts, photos,
          videos and maps load from our own server: the site loads nothing from other companies’
          servers (apart from Cloudflare, which carries all traffic), and the links to our social
          media profiles are plain links with no embedded plug-ins.
        </p>
        <p>
          Cloudflare may set a technical cookie (<code>__cf_bm</code>, valid for up to 30 minutes)
          that helps tell people from bots and protects the site from attacks; it is strictly
          necessary for running the site securely. The admin panel’s cookies concern only the people
          who work in it.
        </p>
      </Section>

      {c.social && (
        <Section title="10. Our social media profiles">
          <p>
            We run profiles on Meta services (Instagram, Facebook). When you visit them or interact
            with us there, Meta Platforms Ireland Ltd. processes your data under its own terms, set
            out in its privacy policy. For the profile statistics we are joint controllers with Meta
            (Art. 26 GDPR); Meta is responsible for handling your rights in that respect. Messages
            you send us there are used only to reply (Art. 6(1)(f) GDPR).
          </p>
        </Section>
      )}

      <Section title={`${c.social ? 11 : 10}. Automated decisions`}>
        <p>
          We take no decisions about you based solely on automated processing that produce legal
          effects or similarly significantly affect you, and we do not profile you. The only
          automatic step is the waiting list: when a trip has no places left, a new booking goes on
          the list, and the organiser decides who is taken from it.
        </p>
      </Section>

      <Section title={`${c.social ? 12 : 11}. Security`}>
        <p>
          The connection to the site is encrypted (HTTPS). Booking data is accessible only to the
          organiser and — as far as needed to maintain the site — to the person who runs it
          technically; the admin panel is password-protected, with passwords stored as cryptographic
          hashes. We collect only the data a trip needs. Backups are encrypted before they leave the
          server. If a personal data breach is likely to result in a high risk to your rights, we
          will tell you.
        </p>
      </Section>

      <Section title={`${c.social ? 13 : 12}. Changes to this policy`}>
        <p>
          If we change how we process data, we will update this page and the version date at the
          top. We will email participants about significant changes that affect an ongoing booking.
          Earlier versions are available on request.
        </p>
      </Section>
    </>
  )
}

export const privacyPolicyPage: PageDefinition = {
  async metadata(lang: Locale) {
    const t = getDictionary(lang)
    const controller = controllerOf(await getSiteConfig(lang))
    return contentMetadata(lang, PRIVACY_POLICY, t.documents.privacyPolicy, {
      description: t.privacy.description,
      empty: !controller,
    })
  },
  async render(lang: Locale) {
    const t = getDictionary(lang)
    const controller = controllerOf(await getSiteConfig(lang))
    // Called, not mounted: the policy is plain elements (no hooks), and its
    // tree is what the contents are read from.
    const policy = controller
      ? lang === 'pl'
        ? PolicyPl({ c: controller })
        : PolicyEn({ c: controller })
      : null
    return (
      <ContentPage
        lang={lang}
        heading={t.documents.privacyPolicy}
        empty={!controller}
        toc={policy ? sectionsOf(policy) : undefined}
      >
        <p className="mt-3 text-sm text-muted">
          {`${t.privacy.version} ${policyDate(PRIVACY_POLICY_VERSION)}`}
        </p>
        {policy}
      </ContentPage>
    )
  },
}
