# Mapa strony ŚDM 2027 (stan 16.12.2026)

Jedno miejsce, z którego wiadomo, co gdzie jest. Aktualizować przy każdej większej zmianie.

## Strony (GitHub Pages, flavaflave.github.io/sdm2027)

| Strona | Dla kogo | Wejście | Co zawiera |
|---|---|---|---|
| `index.html` | jadący, rodzice, publicznie | adres strony | plan dzień po dniu, mapa, kompendium, „Gdzie śpiewamy”, zwroty, muzyka. Ma **widoki** w tej samej stronie (ten sam pasek i menu): strona główna oraz **#spiewanki** (mapa parafii, wyszukiwarka, kto się kontaktuje). Logo „ŚDM 2027” wraca do strony głównej. |
| `portal.html` | każdy uczestnik osobno | osobisty link z maila `#t=…` (kod zostaje w przeglądarce) | Moja pielgrzymka (karta, kontakty, grupa, dokumenty), Formalności (dane, pliki, zgody), Jadący (tylko rola organizator: stan formalności i kontakty). Link rodzica `#r=…`: zgody za niepełnoletniego. |
| `admin.html` | Jakub, Artur, Robert, ks. Wojtek | logowanie kontem Google z listy | pełne dane, edycja, status wyjazdu (Jakub i Artur), eksporty, karty zbiorczo, ustawienia, rejestr wglądu |
| `org-j14atsfq5n.html` | organizatorzy | znajomość adresu; zapis wymaga kodu organizatorów | budżet, raty, wpłaty zbiorcze, checklista, kontakty, Śpiew i parafie, Zbiórka i darczyńcy |
| `kolbe.html`, `swieci.html`, `tarcza.html` | wszyscy | z menu | treści o patronie, świętych, tarczy |
| `pielgrzym.html` | — | stara wersja, nieużywana | do usunięcia po sprawdzeniu |

## Skrypty Google (Apps Script) i arkusze

| Skrypt | Arkusz | Konto | Kto z niego korzysta | Stan |
|---|---|---|---|---|
| `Portal.gs` | „ŚDM 2027 – dane osobowe (PRYWATNE)” (uczestnicy, kontakty, dokumenty, wpłaty, noclegi, rejestr wglądu) | prywatne Jakuba | portal, panel, karta, widok #spiewanki | **wdrożony** (`…UnHwA7r/exec`) |
| `Portal.gs` (część Śpiewanki) | „ŚDM 2027 — Zbiórka (dane osobowe, NIE udostępniać)” (Parafie, Wydarzenia, Osoby, Darczyńcy, Datki, Kontakty) | prywatne | widok #spiewanki | zakłada arkusz sam przy pierwszym użyciu |
| `Zapis.gs` | „ŚDM 2027 – dane strony organizatorów” + ten sam arkusz Zbiórka (właściwość ZBIORKA_ID) | do ustalenia | strona organizatorów (zapis wspólny) | **niewdrożony**: strona organizatorów zapisuje tylko w przeglądarce |
| `Panel.gs`, `Checklista.gs` | starsze rozwiązania | — | — | zastąpione przez panel i Zapis.gs |

## Dane w repozytorium (publiczne, bez danych osobowych)
`data/data.json` (plan, koszty, adresy skryptów), `data/parafie.json` (402 parafie, bez osób), `data/kompendium.json`, `data/kontakty.json`, `data/org-j14atsfq5n.json`.

## Zasady
- Dane osobowe tylko w prywatnych arkuszach, nigdy w repozytorium.
- Jedna strona dla jadących (`index.html`) z widokami; portal to osobiste dane uczestnika, nie miejsce na wspólne narzędzia.
- Strona organizatorów i widok #spiewanki pracują na tym samym arkuszu Zbiórka, gdy Zapis.gs zostanie wdrożony z ZBIORKA_ID tego arkusza.
