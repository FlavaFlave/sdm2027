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
