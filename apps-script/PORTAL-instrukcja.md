# Portal uczestnika: uruchomienie krok po kroku

Całość robisz w swoim poufnym arkuszu „ŚDM 2027, dane osobowe (PRYWATNE)”. Zajmie to około 30 minut.

## 1. Wklej skrypt

1. Otwórz arkusz. W menu wybierz **Rozszerzenia → Apps Script**.
2. Usuń wszystko w pliku `Kod.gs` i wklej całą zawartość pliku `apps-script/Portal.gs`.
3. Kliknij ikonę dyskietki (Zapisz).
4. Wróć do arkusza i odśwież kartę. W menu pojawi się **Portal ŚDM**.

## 2. Przygotuj arkusz

1. **Portal ŚDM → 1. Przygotuj kolumny.** Google poprosi o zgodę. Pojawi się ostrzeżenie „Google nie zweryfikował tej aplikacji”: kliknij **Zaawansowane → Przejdź do projektu** i zezwól. To Twój własny skrypt, a zgoda dotyczy Twojego arkusza, Dysku i wysyłania maili z Twojego konta.
2. Nagłówki muszą być w **1. wierszu** zakładki „Uczestnicy”. Skrypt dopisze brakujące kolumny na końcu, a istniejących nie rusza.
3. Usuń wiersz z przykładem (P-PRZYKŁAD-1).

## 3. Zaimportuj listę Artura

1. Utwórz zakładkę **Import** (albo uruchom import raz, a skrypt sam ją założy).
2. Skopiuj do niej całą listę Artura razem z nagłówkami (Nr, Imię, Nazwisko, Wiek, mail, telefon, parafia).
3. **Portal ŚDM → 2. Importuj listę z zakładki „Import”.** Skrypt doda osoby, których jeszcze nie ma (porównuje imię i nazwisko), nada każdemu numer P-001… i osobisty kod. Wspólny mail rodziny jest w porządku: każda osoba dostanie na niego osobny mail z własnym linkiem. Import można uruchamiać wiele razy, nie tworzy duplikatów, a przy okazji uzupełnia wiek z listy.
4. Dopisz siebie, jeśli Cię nie ma na liście, i uruchom **3. Nadaj kody brakującym**.

## 4. Opublikuj zaplecze

1. W Apps Script: **Wdróż → Nowe wdrożenie**, typ **Aplikacja internetowa**.
2. **Wykonaj jako: Ja**, **Kto ma dostęp: Każdy**. To jest bezpieczne, bo bez osobistego kodu skrypt nie zwraca żadnych danych.
3. Skopiuj adres kończący się na `/exec` i wyślij go mi (albo wpisz w `data/data.json`, pole `meta.portalAppUrl`).
4. Napisz mi też, kto jest administratorem danych (np. parafia albo wspólnota, z adresem i kontaktem). Ten tekst pokaże się przy zgodzie (pole `meta.portalAdministrator`).

Po każdej zmianie kodu skryptu: **Wdróż → Zarządzaj wdrożeniami → ołówek → Wersja: nowa → Wdróż**. Adres `/exec` się nie zmienia.

## 5. Test na sobie

1. **Portal ŚDM → 4. Wyślij link testowo do mnie.**
2. Otwórz maila na telefonie, kliknij link, uzupełnij kilka pól i wgraj zdjęcie.
3. Sprawdź w arkuszu: kolumny się wypełniły, „zmiany uczestnika” pokazują, co zmieniłeś, a plik leży w folderze „ŚDM 2027 · portal · pliki (PRYWATNE)” na Twoim Dysku.
4. Zaznacz swój wiersz i uruchom **Karta wyjazdowa PDF dla zaznaczonych**. Karta trafi do podfolderu „Karty wyjazdowe”.

## 6. Dopiero wtedy wysyłka do wszystkich

Zanim wyślesz:
- Artur zgadza się, że ten arkusz jest główną listą (nowe osoby dopisujecie tylko tutaj),
- tekst o administratorze danych jest wpisany,
- rodzice niepełnoletnich wiedzą, że przyjdzie link i po co.

**Portal ŚDM → 5. Wyślij linki wszystkim, którym jeszcze nie wysłano.** Limit darmowego konta to 100 maili na dzień, a skrypt pokaże, ile zostało. Osobom bez maila wyślij link SMS-em: skopiuj go z kolumny „kod portalu” jako `https://flavaflave.github.io/sdm2027/portal.html#t=KOD`.

## Codzienna obsługa

- **Zgłoszenia** osób spoza listy trafiają do zakładki „Zgłoszenia”. Jeśli osoba jest prawdziwym uczestnikiem, dopisz ją do „Uczestnicy”, nadaj kod i wyślij link poleceniem „Wyślij link do zaznaczonych wierszy”.
- **Kolumna „braki”** przelicza się sama po każdej zmianie uczestnika. Ręcznie: „Przelicz braki”.
- **Telefony:** „Ujednolić telefony i daty” zamienia numery na format +48 600 100 200, a daty na RRRR-MM-DD, i zapisuje je jako tekst, więc plus już nie psuje komórki. Nowe numery (import i portal) zapisują się tak same. Ręcznie wpisując numer z plusem, zacznij od apostrofu: '+48 600 100 200.
- **Zgubiony lub przekazany link:** zaznacz wiersz, „Nowy kod dla zaznaczonych”, potem „Wyślij link do zaznaczonych wierszy”. Stary link przestaje działać.
- **Imiona jak w paszporcie:** uczestnik wpisuje imię, drugie imię i nazwisko dokładnie jak w paszporcie. Kolumna „imię i nazwisko jak w paszporcie” składa się sama. Kolumna „nazwa z listy” pamięta zapis z listy Artura, więc ponowny import nie zrobi duplikatu po poprawce imienia.
- **Rodzic:** cztery osobne kolumny (imię, nazwisko, telefon, e-mail). Pokazują się w portalu tylko osobom, które w dniu wylotu będą mieć mniej niż 18 lat.
- **Zgody niepełnoletnich:** dziecko nie może ich zaznaczyć samo. Klika „Wyślij prośbę o zgodę do rodzica”, rodzic dostaje mail z osobnym linkiem (kolumna „kod rodzica”) i tam zaznacza zgody, pobiera zgodę na wyjazd do podpisu i może ją od razu wgrać. Kolumna „zgoda rodzica: rodzaj pliku” mówi, czy to skan, czy PDF z podpisem elektronicznym. Podpis elektroniczny sprawdź ręcznie w usłudze weryfikacji na gov.pl.
- **Zgody:** trzy osobne kolumny (zgoda RODO, zgoda zdrowie, zgoda przekazanie). Uczestnik zaznacza je w portalu, w arkuszu zapisuje się „TAK” z datą i godziną. Po wklejeniu nowego skryptu uruchom raz „1. Przygotuj kolumny”, żeby dodać dwie nowe kolumny.
- **Bezpieczeństwo:** nie udostępniaj arkusza ani folderu z plikami szerzej niż 2–3 osobom. Po wyjeździe usuń skany paszportów i zdjęcia.


## Część dla zalogowanych („Moja pielgrzymka”)

Po zalogowaniu uczestnik ma dwie zakładki. **Formalności** z czerwoną liczbą braków (otwiera się sama, gdy czegoś brakuje) i **Moja pielgrzymka** (otwiera się, gdy jest komplet). Ta sama liczba pojawia się przy przycisku „Mój portal” na stronie dla jadących.

W „Mojej pielgrzymce” są:

- **Karta wyjazdowa PDF:** uczestnik pobiera ją sam. Organizator nadal może zrobić karty dla zaznaczonych z menu.
- **Moja grupa:** kolumny „grupa”, „opiekun grupy” (lista rozwijana z osób z rolą opiekuna grupy, katechisty, organizatora lub księdza; odświeża się po „Role: ustaw…” i „1. Przygotuj kolumny”) i „pokój / uwagi do zakwaterowania” w zakładce Uczestnicy. Puste: uczestnik widzi „Przydział do grup ogłosimy później”. Opiekuna wpisz tak samo jak w zakładce Kontakty, wtedy pokaże się jego telefon.
- **Moje wpłaty i cena:** domyślnie WYŁĄCZONE. Włącza je osoba z pełnym dostępem w portalu (zakładka „Jadący”, ciemny pasek „Co widzą uczestnicy”) albo w zakładce arkusza „Ustawienia”. Wpłaty to wiersze z zakładki Wpłaty z id tej osoby (np. P-014). Cena to „oficjalna cena na osobę” z Ustawień, wpisywana dopiero po DECYZJI. Komórka „Cena na osobę” w Podsumowaniu nie jest już używana przez portal.
- **Kontakty:** zakładka **Kontakty** (tworzy ją „1. Przygotuj kolumny”). Pokazują się tylko wiersze z „TAK” w ostatniej kolumnie. Telefonów kadry nie wpisujemy już na publiczną stronę. Przed wpisaniem kogoś zapytaj go o zgodę.

## Ważność paszportu

Paszport musi być ważny co najmniej 6 miesięcy od wylotu, czyli do 1.02.2028 (CONFIG.PASSPORT_MIN). Krótsza data: w portalu pole świeci na czerwono z komunikatem „musisz wymienić paszport przed wyjazdem”, w arkuszu komórka „paszport ważny do” też jest czerwona (formatowanie warunkowe zakłada „1. Przygotuj kolumny”), a w kolumnie „braki” jest brak.

## Dokumenty (polisy, bilety)

Zakładka **Dokumenty** (tworzy ją „1. Przygotuj kolumny”). Jeden wiersz to jeden dokument:

1. Wgraj plik (np. polisę PDF) do prywatnego folderu na Dysku. Nie udostępniaj go nikomu, portal sam wyda go zalogowanej osobie.
2. W wierszu: „dla kogo” = WSZYSCY (polisa grupowa) albo id osoby (np. P-014 dla imiennego certyfikatu), rodzaj, nazwa, link do pliku, krótkie podsumowanie prostym językiem (co obejmuje i co zrobić w razie choroby), numer polisy, telefon assistance, daty ważności.
3. W ostatniej kolumnie wpisz TAK. Dopiero wtedy dokument pokaże się w „Mojej pielgrzymce”.

## Role (organizatorzy, katecheci, opiekunowie, medycy)

Kolumna „rola (wpisuje organizator)” w zakładce Uczestnicy. Ustawia ją tylko organizator, uczestnik nie może jej zmienić, więc wpis jest zatwierdzeniem. Nie wpisuj z palca: zaznacz wiersz (albo kilka) i wybierz z menu „Role: ustaw dla zaznaczonych…”. Otworzy się okienko z listą ról, zaznaczasz wszystkie pasujące. Listę ról zmienia się w CONFIG.ROLES. „Przelicz braki” pokaże wiersze z rolą spoza listy. Uczestnik widzi swoją rolę w „Mojej pielgrzymce”.

- **organizator:** w portalu pojawia się link do strony organizatorów. Uwaga: strona organizatorów jest chroniona tylko trudnym do zgadnięcia adresem, nie logowaniem. Nie ma na niej danych osobowych uczestników i niech tak zostanie.
- **w kontaktach dla uczestników (pole wyboru):** ta osoba pokazuje się z telefonem i mailem w zakładce Kontakty u wszystkich zalogowanych. Wpisz TAK dopiero, gdy ta osoba się zgodzi.

## Lista Artura jest nadrzędna

Kolumna „na liście Artura (TAK/NIE)”. NIE oznacza: tej osoby nie ma na bieżącej liście Artura albo jest na jego rezerwie. Skrypt nie wyśle jej linku, ani „Wyślij wszystkim”, ani „do zaznaczonych”. Rezerwą zajmuje się Artur u siebie i nie wpisujemy jej do naszego arkusza.

## Kwalifikacje zgłoszone przez uczestników

W „Bezpieczeństwie i zdrowiu” uczestnik może zaznaczyć (nieobowiązkowo, kilka naraz) swoje kwalifikacje, np. prawo wykonywania zawodu lekarza, uprawnienia ratownika medycznego, kurs pierwszej pomocy, znajomość japońskiego. Trafia to do kolumny „kwalifikacje (zgłoszone przez uczestnika)”. Kwalifikacja to nie rola: rolę na wyjeździe, np. „lekarz grupy” albo „medyk grupy”, nadaje organizator przez okienko ról, po sprawdzeniu.

## Parafie do wyboru

Zakładka **Parafie**: nazwa, warianty pisowni, status. W portalu uczestnik wybiera parafię z listy albo wybiera „Nie ma na liście, wpiszę”. Wpis porównuje się z nazwami i wariantami (bez wielkich liter, polskich znaków i odmiany, więc „św. Zygmunta” i „ZYGMUNT” trafią w „Św. Zygmunt (Warszawa)”). Jeśli nic nie pasuje, nazwa dopisuje się do zakładki ze statusem „nowa, do sprawdzenia” i od razu jest do wyboru dla następnych. Gdy to ta sama parafia pod inną nazwą: dopisz ją jako wariant przy właściwej pozycji i usuń jej wiersz. Numer wspólnoty jest osobnym polem z listą (1–15, post-cresima, neofici, nie jestem we wspólnocie).

## Sortowanie: tylko całe wiersze

Nie sortuj zaznaczonego kawałka kolumn (Dane → Sortuj zakres), bo kody portalu i paszporty zostaną przy cudzych nazwiskach. Sortuj z menu „Sortuj bezpiecznie: po nazwisku / po id” albo przez widok filtra (Dane → Widoki filtra), który niczego nie przestawia innym.

## Karta wyjazdowa i lista jadących

- **Karta:** w „Mojej pielgrzymce” na górze jest podgląd karty (zdjęcie, paszport, telefon, kontakt alarmowy, zdrowie, parafia, grupa) z brakami na czerwono. PDF ma zdjęcie, te dane, kontakty kadry i numery assistance z polis oraz na drugiej stronie kopię paszportu (jeśli skan jest zdjęciem; skan w PDF nie wkleja się do karty).
- **Jadący (tylko rola „organizator”):** zakładka w portalu z podsumowaniem i tabelą: braki, paszport do wymiany, wpłaty, polisa, czy link poszedł i czy ktoś się logował, kontakt. Filtry i wyszukiwarka. Nic tu nikogo nie blokuje.
- **Dane wrażliwe w tej tabeli** (paszport, data urodzenia, zdrowie, kontakt alarmowy, rodzic, pliki) widzą tylko id z CONFIG.SENSITIVE_IDS: P-095 Jakub, P-096 ks. Wojtek, P-099 Robert, P-102 Artur. Zmiana tej listy to zmiana w skrypcie i nowe wdrożenie, celowo.

## PESEL, adres, obywatelstwo

Pola w „Twoich danych”, wymagane (liczą się do braków). PESEL: 11 cyfr, sprawdzana cyfra kontrolna; błędny PESEL nie zapisuje się, uczestnik dostaje komunikat. PESEL niezgodny z datą urodzenia liczy się jako brak. Osoba bez polskiego PESEL wpisuje „brak”. W liście „Jadący” te dane są tylko w kolumnie wrażliwej (Artur, Robert, ks. Wojtek, Jakub). Nie trafiają do karty wyjazdowej.
- PESEL a data urodzenia: portal sprawdza zgodność na bieżąco (czerwony komunikat przy polu). Brak daty urodzenia przy poprawnym PESEL-u: data wpisuje się sama z PESEL-u.
- Karta wyjazdowa dowolnej osoby: w „Jadący” przycisk „karta PDF” w kolumnie danych wrażliwych (tylko pełny dostęp). Każdy organizator ma też swoją kartę w „Mojej pielgrzymce”, jak każdy uczestnik.

## Panel organizatorów (admin.html), logowanie kontem Google

Adres: https://flavaflave.github.io/sdm2027/admin.html. Wchodzą tylko konta z listy dostępu. Lista NIE jest w kodzie (kod leży w publicznym repozytorium): ustawiasz ją w arkuszu menu „Panel organizatorów: kto ma dostęp”, zapisuje się we właściwościach skryptu, które widzi tylko właściciel skryptu. Link z maila do portalu nie daje tu dostępu.

Co jest w panelu: lista wszystkich z filtrami (braki, paszport do wymiany, niepełnoletni, nie logowali się, poza listą Artura), karta osoby z edycją wszystkich pól poza zgodami, wysłanie linku, przypomnienie o brakach, nowy kod, karta PDF, pobranie zdjęcia, skanu paszportu i zgody rodzica, eksporty CSV (linia lotnicza, ubezpieczyciel, lista alarmowa, zakwaterowanie, braki). Zmiana z panelu trafia do kolumny „zmiany uczestnika” z dopiskiem, kto zmienił. Każdy wgląd, zmiana, pobranie i eksport zapisuje się w zakładce „Rejestr wglądu” (powstaje sama).

### Włączenie (raz, około 10 minut)
1. console.cloud.google.com, konto jakub.z.slusarczyk@gmail.com. Utwórz projekt „SDM2027 panel”.
2. „Interfejsy API i usługi” → „Ekran zgody OAuth”: typ Zewnętrzny, nazwa „Pielgrzymka ŚDM 2027”, Twój e-mail. Zakresy: nic nie dodawaj. Użytkownicy testowi: dodaj te same adresy co na liście dostępu (wtedy nie trzeba weryfikacji przez Google).
3. „Dane logowania” → „Utwórz dane logowania” → „Identyfikator klienta OAuth” → typ „Aplikacja internetowa”. Autoryzowane źródła JavaScript: `https://flavaflave.github.io`. Przekierowań nie dodawaj.
4. Skopiuj identyfikator klienta (kończy się na `.apps.googleusercontent.com`; nie jest tajny, sekretu klienta nie potrzebujemy i nikomu go nie podawaj).
5. Wklej go w dwóch miejscach: Portal.gs `OAUTH_CLIENT_ID: "…"` oraz data/data.json `"oauthClientId": "…"`.
6. Apps Script: zapisz, w arkuszu odśwież stronę i uruchom menu „Panel organizatorów: kto ma dostęp” (wpisz: e-mail=imię i nazwisko; kolejny…); przy tym zaakceptuj nowe uprawnienia, w tym i zaakceptuj nowe uprawnienie „łączenie z usługami zewnętrznymi” (sprawdzanie logowania u Google). Potem Wdróż → Zarządzaj wdrożeniami → ołówek → Nowa wersja.
7. Wgraj data.json na GitHub, otwórz admin.html, „Zaloguj przez Google”.

### Kogo dodać lub usunąć
Menu „Panel organizatorów: kto ma dostęp”, wklejasz całą listę na nowo. Działa od razu, bez nowej wersji. Dodaj tę osobę też jako użytkownika testowego w ekranie zgody OAuth.

## Karta uczestnika (A4 składana na cztery)
Portal: Moja pielgrzymka → „Karta do noszenia”. Panel: karta osoby → „Karta uczestnika”. Podgląd czterech stron, „Pobierz PDF do złożenia” (robi PDF w przeglądarce) i „Drukuj”.
- Okładka (4 języki): zdjęcie, imię i nazwisko, „pielgrzym z Polski”, do kogo dzwonić (opiekun grupy, a bez niego pierwszy kontakt kadry).
- Środek, lewa (4 języki): kim jestem, data urodzenia, obywatelstwo, paszport, języki, zdrowie i alergie, grupa.
- Środek, prawa (4 języki): opiekun, kadra z kontaktów (role przetłumaczone), rodzic i kontakt alarmowy w Polsce.
- Tył (po polsku, dla uczestnika): noclegi z adresem dla taksówki, co robić gdy się zgubisz, numery alarmowe, infolinie dla turystów, ambasady RP, polisa i assistance.
Druk: A4 jednostronnie, skala 100%. Złóż na pół poziomo (górna połowa do tyłu), potem na pół pionowo, okładką na wierzch.
Noclegi: zakładka „Noclegi”, na kartę trafiają tylko wiersze z „potwierdzone” = TAK. Adres wpisz w lokalnym języku (dla taksówkarza).
Do sprawdzenia przed drukiem: teksty KO i JA (js/karta.js i KARTA_I18N w Portal.gs), numery ambasad (KARTA_AMBASADY).

## Zakładka „Jadący” w portalu
Organizatorzy widzą stan formalności, grupę i opiekuna, telefon i e-mail osoby, a przy niepełnoletnich także rodzica. Bez wpłat i bez danych wrażliwych. Wpłaty, dane wrażliwe, edycja, eksporty i ustawienia („co widzą uczestnicy”) są tylko w panelu organizatorów.

## Status wyjazdu (zamiast „na liście Artura”)
Kolumna „status wyjazdu”: jedzie / lista rezerwowa / waha się / rezygnacja; puste = do ustalenia. Po wdrożeniu kolumna „na liście Artura (TAK/NIE)” sama zmienia się w „status wyjazdu” (TAK → jedzie, NIE (rezerwa u Artura) → lista rezerwowa, inne NIE → do ustalenia).
Tylko „jedzie” liczy się do statystyk, eksportów, maili i zakładki „Jadący” w portalu. Status ustawiają i osoby spoza „jedzie” widzą tylko decydujący o liście: menu „Panel organizatorów: kto decyduje o liście” (e-maile, zapis we właściwościach skryptu). Zmiana statusu trafia do historii zmian osoby i do „Rejestru wglądu”. Nowe osoby z zakładki Import dostają „jedzie”.

## Śpiewanki (strona jadących, widok #spiewanki) wspólne ze stroną organizatorów
Guzik „Śpiewanki” w pasku strony jadących otwiera widok w tej samej stronie (logo wraca do strony głównej). Bez logowania: mapa i lista parafii do przeglądania. Po wejściu raz osobistym linkiem z maila: mapa i lista parafii (data/parafie.json), wyszukiwarka, filtry, kalendarz śpiewanek. Jadący (status „jedzie”) może przy parafii wpisać: „skontaktuję się”, „znam ich (proboszcza, wspólnotę)” albo „mam kontakt, mogę przekazać”, z notatką; może się wypisać i zaproponować termin (trafia do kalendarza śpiewanek jako „planowane”).
Dane: arkusz „ŚDM 2027 — Zbiórka” (ten sam, którego używa strona organizatorów, zakładka Śpiew i parafie). Zakładka Parafie dostaje kolumny „Zgłoszenia jadących” (zapis maszynowy) i „Kto się kontaktuje” (czytelny). Propozycje terminów lądują w zakładce Wydarzenia.
Arkusz: jeśli żaden nie jest podłączony, Portal.gs sam zakłada „ŚDM 2027 — Zbiórka (dane osobowe, NIE udostępniać)” w folderze ŚDM, z tymi samymi zakładkami co Zapis.gs. Gdy kiedyś wdrożysz Zapis.gs (strona organizatorów), w jego właściwościach skryptu ustaw ZBIORKA_ID na identyfikator tego arkusza, a obie strony będą pracować na tych samych danych. Menu „Śpiewanki: podłącz arkusz zbiórki” pozwala wskazać inny arkusz. Jadący nie widzą kwot, tacy, darczyńców, obecności ani uwag organizatorów; nazwiska innych widzą jako „Jan K.”.
Na stronie organizatorów: kolumna „Kto się kontaktuje” w liście parafii i w okienku parafii pole „Mój wpis” (organizator też może się zapisać).
