# Mapa strony ŚDM 2027 (stan 19.12.2026, paczka 59c)

Jedno miejsce, z którego wiadomo, co gdzie jest. Aktualizować przy każdej większej zmianie.

## Strony (GitHub Pages, flavaflave.github.io/sdm2027)

| Strona | Dla kogo | Wejście | Co zawiera |
|---|---|---|---|
| `index.html` | jadący, rodzice, publicznie | adres strony | plan dzień po dniu, mapa, kompendium, „Gdzie śpiewamy”, zwroty, muzyka. Ma **widoki** w tej samej stronie (ten sam pasek i menu): strona główna, **#spiewanki** = „Śpiewanki” (mapa parafii, wyszukiwarka, kto się kontaktuje) i **#koordynacja** (stan formalności grupy; dane daje serwer tylko osobom z rolą organizatora, pozycja w menu widoczna tylko u nich). Logo „ŚDM 2027” wraca do strony głównej. |
| `portal.html` = **„Moje sprawy”** | każdy uczestnik osobno | osobisty link z maila `#t=…` (kod zostaje w przeglądarce) | prywatne, tylko własne sprawy: Moja karta (karta, mój wyjazd, grupa, dokumenty, kontakty), Formalności (dane, pliki, zgody). Link rodzica `#r=…`: zgody za niepełnoletniego. |
| `admin.html` | Jakub, Artur, Robert, ks. Wojtek | logowanie kontem Google z listy | pełne dane, edycja, status wyjazdu (Jakub i Artur), eksporty, karty zbiorczo, ustawienia, rejestr wglądu |
| `org-j14atsfq5n.html` | organizatorzy | znajomość adresu; zapis wymaga imienia i kodu organizatorów | 12 zakładek: przegląd, Japonia, Korea, decyzje, hotele i kadra, uczestnicy, budżet i wpłaty, checklista, kościoły i noclegi, Śpiew i parafie, Zbiórka, logistyka. Zapis wspólny przez Zapis.gs (od 19.12.2026). |
| `kolbe.html`, `swieci.html`, `tarcza.html` | wszyscy | z menu | treści o patronie, świętych, tarczy |
| `pielgrzym.html` | — | stara wersja, nieużywana | do usunięcia po sprawdzeniu |

## Skrypty Google (Apps Script) i arkusze

| Skrypt | Arkusz | Konto | Kto z niego korzysta | Stan |
|---|---|---|---|---|
| `Portal.gs` | „ŚDM 2027 – dane osobowe (PRYWATNE)” (uczestnicy, kontakty, dokumenty, wpłaty, noclegi, rejestr wglądu) | prywatne Jakuba | portal, panel, karta, widok #spiewanki | **wdrożony** (`…UnHwA7r/exec`) |
| `Portal.gs` (część Śpiewanki) | „ŚDM 2027 — Zbiórka (dane osobowe, NIE udostępniać)” (Parafie, Wydarzenia, Osoby, Darczyńcy, Datki, Kontakty) | prywatne | widok #spiewanki | arkusz założony 19.12.2026; ten sam arkusz ma Zapis.gs (ZBIORKA_ID) |
| `Zapis.gs` | „ŚDM 2027 – dane strony organizatorów” + ten sam arkusz Zbiórka (właściwość ZBIORKA_ID) | prywatne Jakuba, osobny projekt w arkuszu organizatorów | strona organizatorów (zapis wspólny, kod organizatorów), strona główna pyta o zatwierdzone opcje planu | **wdrożony 19.12.2026** (`…CxNUOmp/exec`) |
| `Panel.gs`, `Checklista.gs` | starsze rozwiązania | — | — | zastąpione przez panel i Zapis.gs |

## Dane w repozytorium (publiczne, bez danych osobowych)
`data/data.json` (plan, koszty, adresy skryptów), `data/parafie.json` (402 parafie, bez osób), `data/kompendium.json`, `data/kontakty.json`, `data/org-j14atsfq5n.json`.

## Zasady
- Dane osobowe tylko w prywatnych arkuszach, nigdy w repozytorium.
- Jedna strona dla jadących (`index.html`) z widokami; „Moje sprawy” to wyłącznie własne sprawy uczestnika, także organizatora.
- Strona organizatorów i Śpiewam pracują na tym samym arkuszu Zbiórka. Portal.gs i Zapis.gs to dwa OSOBNE projekty w dwóch arkuszach; nigdy nie wklejać jednego w miejsce drugiego (oba mają doPost).

## Wersja 1.0 (DECYZJA 19.12.2026)

Nazwy rzeczownikowe: **Pielgrzymka · Przygotowanie · Śpiewanki · Kto jedzie · Moje sprawy**, dla organizatorów **Koordynacja**, dla 4 osób **Administracja**. Czasowniki tylko na przyciskach. Dolny pasek na telefonie: Start · Plan · Śpiewanki · Moje sprawy · Więcej; od 25.07.2027 Pomoc zastępuje Śpiewanki. Bez przełącznika ról, bez ról przewodnika i planisty, obecność na zbiórkach na papierze.

| Paczka | Zakres | Stan |
|---|---|---|
| 59 | nazwy, dolny pasek, Śpiewanki z wyszukiwarką na górze, podpis patrona, „To nie ja / wyloguj” w menu | **zrobione** |
| 59b | system wizualny (css/sdm-ui.css, img/ikony.svg), kroje lokalne Source Serif 4 + Lato (css/fonts.css, fonts/), wspólna rama js/shell.js: nagłówek, dolny pasek, górna nawigacja od 1024 px, ekran „Więcej”; na stronach index, portal, kolbe, swieci, tarcza | **zrobione** |
| 59c | krótki Start (otwarcie, pas patrona, „Co warto wiedzieć?”, „Poznaj pielgrzymkę” z Historią tygodnia z data/historie.json, „Razem przygotowujemy wyjazd”, stopka); Start rozpoznanego uczestnika (powitanie, formalności, Koordynacja dla osób z rolą); każdy dział jest widokiem pod własnym adresem (#plan, #mapa, #przygotowanie, #przed, #kompendium, #zwroty, #najwazniejsze, #planeta, #spotkamy, #posluchaj, #awaryjna) z powrotem i przywracaniem przewinięcia (js/start.js); przycisk dźwięku w nagłówku | **zrobione** |
| 59d | „Plan, koszty i decyzje”: cała dotychczasowa strona organizatorów (12 zakładek, koszt na osobę, decyzje, kafelki) jako widok #organizacja tej samej strony, osadzony, wypełnia ekran między nagłówkiem a paskiem; wejście z Startu organizatora i z „Więcej” | **zrobione** |
| 59e | NAWIGACJA (DECYZJA 19.12): 5 miejsc dla wszystkich: Start · Plan · Przygotowanie · Śpiewanki · Moje sprawy; Organizacja tylko z rolą (przycisk w nagłówku i w górnym menu); ≡ tylko pomoc i ustawienia. Każde miejsce ma zakładki: Plan (Dzień po dniu, Mapa, Kogo spotkamy, Patron i święci, Posłuchaj), Przygotowanie (Wszystko, Zasady, Pakowanie, Zachowanie, Zwroty, Inna planeta, Pomoc), Organizacja (Plan koszty i decyzje, Stan grupy, Administracja). Kolbe, Święci, Tarcza podpięte pod Plan. | **zrobione** |
| 59g | POZNAJ JADĄCYCH (DECYZJA 19.12): widok #jadacy (Plan → Kto jedzie, duża karta na Starcie). Widzą tylko osoby „jedzie” z ważnym linkiem; widać tylko tych z „zgoda: widoczny dla jadących” (za niepełnoletnich rodzic, także linki). Druga zgoda: zdjęcia w albumie grupy. Wyłączone przełącznikiem „pokazJadacych” w Administracji do akceptacji ks. Prostki. Historia tygodnia przeniesiona do kafelka. | **zrobione, wyłączone** |
| 59h | ORGANIZACJA (DECYZJA 19.12): jeden rząd zakładek: Przegląd · Trasa (Japonia+Korea) · Na miejscu (hotele i kadra, kościoły i noclegi, logistyka) · Decyzje · Zadania (dawna checklista: grupy po terminie, klik rozwija) · Zbiórka (zbiórka + śpiew i parafie) · Stan grupy · Administracja. Uczestnicy usunięci (są w Stanie grupy). Budżet i wpłaty w Administracji → Finanse. Stare adresy #tab=japonia itd. prowadzą do nowych zakładek. | **zrobione** |
| 59f | mapa z widoku organizatorów (Japonia, Korea) w Planie jadących, bez kosztów; 12 zakładek organizatorów uporządkowane w Organizacji | do zrobienia |
| 60 | odzyskiwanie linku e-mailem i wymiana linku w Administracji już istniały (formularz „Wyślij mi link”, przyciski „Wyślij link” i „Nowy kod”); poprawione treści maili na „Moje sprawy” | **zrobione** (Portal.gs) |
| 61 | strona organizatorów we wspólnej ramie, tożsamość z linku zamiast wspólnego kodu | do zrobienia |
| 62 | plan w zakładce arkusza: status (potwierdzone / planowane / do potwierdzenia) dla wszystkich, szczegóły dla organizatorów, edycja 4 osoby | do zrobienia |
| 63 | Moje sprawy: formalności osobno od listy przygotowań, „Do poprawy”, osobisty start | do zrobienia |
| 64 | koszty i notatki z publicznego pliku organizatorów za skryptem | do zrobienia |
| 65–67 | Koordynacja: Przegląd, Zadania, Stan grupy, Plan i logistyka, Finanse, Zbiórka; zapisy do Zbiórki przez jeden skrypt; zadania „Biorę to / Potrzebuję pomocy / Zrobione” | do zrobienia |
| potem | pilotaż na 5 osobach, potem linki do wszystkich (po akceptacji ks. Prostko) | |

## Układ docelowy (DECYZJA 16.12.2026, wariant B)

Menu dla wszystkich: **Pielgrzymka · Przygotowanie · Śpiewam · Kto jedzie · Jadę**. Dla osób z rolą dodatkowo **Koordynacja**, dla 4 osób **Administracja** (osobno, logowanie Google).

| Paczka | Co | Stan |
|---|---|---|
| 1 | wspólne menu i nazwy; portal = „Jadę”; stan grupy z portalu do widoku Koordynacja | **53** |
| 2 | „Kto jedzie”: katalog ludzi ze zgodą na zdjęcie i kontakt; niepełnoletni nigdy z kontaktem | do zrobienia |
| 3 | zadania w Śpiewam („biorę to”), na istniejącym zapisie Portal.gs | do zrobienia |
| 4 | wspólna rama dla strony organizatorów i Administracji (jedno menu, imię z linku), potem przenoszenie jej zakładek na Portal.gs; dane zostają w tych samych arkuszach | do decyzji (wariant C) |
| 5 | wejście awaryjne bez logowania; rozdzielenie listy przygotowań od formalności | do zrobienia |

Zasady: „Kto jedzie” zawsze pokazuje tylko ludzi, nigdy braków. Uprawnienia sprawdza serwer przy każdym żądaniu, ukrycie pozycji menu to tylko wygoda.
