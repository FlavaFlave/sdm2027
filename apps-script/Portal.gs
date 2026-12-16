/**
 * PORTAL UCZESTNIKA · ŚDM 2027 (Japonia i Korea)
 *
 * Zaplecze dla strony portal.html. Działa w arkuszu z danymi uczestników
 * (zakładka „Uczestnicy”). Strona na GitHubie nie przechowuje żadnych danych:
 * pyta ten skrypt, a skrypt odpowiada tylko właścicielowi osobistego linku.
 *
 * Uruchomienie: zobacz apps-script/PORTAL-instrukcja.md
 *
 * Bezpieczeństwo:
 * - każdy uczestnik ma losowy kod (kolumna „kod portalu”); bez kodu nie ma danych,
 * - prośba o link zawsze odpowiada tak samo, więc nie da się sprawdzić, kto jest na liście,
 * - pliki trafiają do prywatnego folderu na Dysku właściciela skryptu,
 * - uczestnik może zmienić tylko pola z listy FIELDS oznaczone edit: true.
 */

const CONFIG = {
  SHEET: "Uczestnicy",
  SHEET_IMPORT: "Import",
  SHEET_ZGLOSZENIA: "Zgłoszenia",
  SHEET_KONTAKTY: "Kontakty",        // kadra, przewodnicy, opiekunowie grup: widoczne tylko po zalogowaniu
  SHEET_WPLATY: "Wpłaty",
  SHEET_DOKUMENTY: "Dokumenty",
  SHEET_NOCLEGI: "Noclegi",
  SHEET_USTAWIENIA: "Ustawienia",    // przełączniki: co widzą uczestnicy
  SHEET_PARAFIE: "Parafie",          // lista do wyboru w portalu; nowe wpisy dopisują się same ze statusem „nowa”
  ROLES: ["organizator", "katechista", "ksiądz", "kleryk", "siostra zakonna", "opiekun grupy", "lekarz grupy", "medyk grupy (pielęgniarka, ratownik)", "tłumacz", "kantor / schola"],
  // Pełny wgląd w dane wrażliwe (paszport, zdrowie, data urodzenia, kontakt alarmowy, pliki) mają tylko te id:
  SENSITIVE_IDS: ["P-095", "P-096", "P-099", "P-102"], // Jakub Ślusarczyk, ks. Wojciech Prostko, Robert Sakiewicz, Artur Jastrzębski
  // Panel zarządczy: logowanie kontem Google. Identyfikator klienta OAuth (nie jest tajny) wkleja Jakub.
  OAUTH_CLIENT_ID: "162367201864-5th320l5ushs5vlfc5e9daksqiq4p56l.apps.googleusercontent.com",
  // Lista kont z dostępem do panelu NIE jest w kodzie (kod leży w publicznym repozytorium).
  // Trzyma ją właściwość skryptu ADMINS, ustawiana z menu „Panel organizatorów: kto ma dostęp”.
  SHEET_REJESTR: "Rejestr wglądu",
  ORG_URL: "https://flavaflave.github.io/sdm2027/org-j14atsfq5n.html", // pokazywany w portalu tylko osobom z rolą „organizator”      // polisy, bilety itp.: widoczne po zalogowaniu
  SHEET_PODSUM: "Podsumowanie",
  FOLDER_NAME: "ŚDM 2027 · portal · pliki (PRYWATNE)",
  PORTAL_URL: "https://flavaflave.github.io/sdm2027/portal.html",
  FROM_NAME: "Pielgrzymka ŚDM 2027",
  REPLY_TO: "", // np. oficjalny adres pielgrzymki; puste = Twój adres
  TRIP_START: "2027-08-01", // do wyliczenia, kto jest niepełnoletni w dniu wylotu
  PASSPORT_MIN: "2028-02-01", // paszport ważny co najmniej 6 miesięcy od wylotu (1.08.2027)
  MAX_FILE_MB: 6,
  LINK_COOLDOWN_MIN: 5,
};

// Pola uczestnika. header = nagłówek kolumny w arkuszu (dokładnie).
// req: "all" wymagane od wszystkich, "minor" tylko od niepełnoletnich, "" opcjonalne.
const FIELDS = [
  { key: "imie", header: "imię", label: "Imię (jak w paszporcie)", edit: true, req: "all", group: "dane" },
  { key: "drugie_imie", header: "drugie imię", label: "Drugie imię (jeśli jest w paszporcie)", edit: true, req: "", group: "dane" },
  { key: "nazwisko", header: "nazwisko", label: "Nazwisko (jak w paszporcie)", edit: true, req: "all", group: "dane" },
  { key: "email", header: "email", label: "E-mail", edit: true, req: "all", group: "dane" },
  { key: "telefon", header: "telefon", label: "Telefon", edit: true, req: "all", group: "dane" },
  { key: "wspolnota", header: "wspólnota/miasto", label: "Parafia", edit: true, req: "all", group: "dane", type: "pick" },
  { key: "wspolnota_nr", header: "numer wspólnoty", label: "Numer wspólnoty (jeśli jesteś we wspólnocie)", edit: true, req: "", group: "dane", type: "select", options: ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "13", "14", "15", "post-cresima", "neofici", "nie jestem we wspólnocie"] },
  { key: "data_ur", header: "data urodzenia", label: "Data urodzenia", edit: true, req: "all", group: "dane", type: "date" },
  { key: "pesel", header: "PESEL", label: "PESEL (do ubezpieczenia; jeśli nie masz polskiego PESEL, wpisz „brak”)", edit: true, req: "all", group: "dane", type: "pesel", sens: true },
  { key: "obywatelstwo", header: "obywatelstwo", label: "Obywatelstwo (jak w paszporcie, którym lecisz)", edit: true, req: "all", group: "dane" },
  { key: "adres", header: "adres zamieszkania", label: "Adres zamieszkania (ulica i numer)", edit: true, req: "all", group: "dane", sens: true },
  { key: "kod", header: "kod pocztowy", label: "Kod pocztowy", edit: true, req: "all", group: "dane", sens: true },
  { key: "miasto", header: "miejscowość", label: "Miejscowość", edit: true, req: "all", group: "dane", sens: true },
  { key: "paszport_nr", header: "numer paszportu", label: "Numer paszportu", edit: true, req: "all", group: "paszport" },
  { key: "paszport_do", header: "paszport ważny do", label: "Paszport ważny do", edit: true, req: "all", group: "paszport", type: "date" },
  { key: "kontakt_alarmowy", header: "kontakt alarmowy", label: "Kontakt alarmowy w Polsce (imię, telefon)", edit: true, req: "all", group: "bezp" },
  { key: "opiekun_imie", header: "rodzic: imię", label: "Rodzic lub opiekun prawny: imię", edit: true, req: "minor", group: "bezp" },
  { key: "opiekun_nazwisko", header: "rodzic: nazwisko", label: "Rodzic lub opiekun prawny: nazwisko", edit: true, req: "minor", group: "bezp" },
  { key: "opiekun_telefon", header: "rodzic: telefon", label: "Rodzic lub opiekun prawny: telefon", edit: true, req: "minor", group: "bezp" },
  { key: "opiekun_email", header: "rodzic: e-mail", label: "Rodzic lub opiekun prawny: e-mail", edit: true, req: "minor", group: "bezp" },
  { key: "dieta", header: "uwagi zdrowotne/dieta", label: "Zdrowie, alergie, dieta, stałe leki", edit: true, req: "all", group: "bezp", type: "textarea", none: "brak" },
  { key: "kwalifikacje", header: "kwalifikacje (zgłoszone przez uczestnika)", label: "Twoje kwalifikacje i umiejętności (nieobowiązkowe, zaznacz wszystkie pasujące). To nie jest rola na wyjeździe: role, np. opiekuna albo medyka grupy, przydzielają organizatorzy", edit: true, req: "", group: "bezp", type: "multi", options: ["zaświadczenie z kursu na kierownika wypoczynku", "zaświadczenie z kursu na wychowawcę wypoczynku", "jestem nauczycielem", "czynny instruktor harcerski", "prawo wykonywania zawodu lekarza", "prawo wykonywania zawodu pielęgniarki / pielęgniarza", "uprawnienia ratownika medycznego", "aktualne zaświadczenie z kursu pierwszej pomocy", "uprawnienia ratownika wodnego", "wykształcenie psychologiczne", "znam japoński", "znam koreański", "swobodnie mówię po angielsku", "śpiewam lub gram na instrumencie (liturgia)"] },
  { key: "koszulka", header: "rozmiar koszulki", label: "Rozmiar koszulki / bluzy", edit: true, req: "all", group: "inne", type: "select", options: ["XS", "S", "M", "L", "XL", "XXL", "3XL"] },
  { key: "rodo", header: "zgoda RODO", label: "Przeczytałem/am informację o danych osobowych i zgadzam się na przetwarzanie moich danych w celu organizacji pielgrzymki ŚDM 2027", edit: true, req: "all", group: "zgody", type: "check" },
  { key: "zgoda_zdrowie", header: "zgoda zdrowie", label: "Zgadzam się na przetwarzanie informacji o moim zdrowiu, alergiach, lekach i diecie oraz na przekazanie ich, w niezbędnym zakresie, hotelom, przewoźnikom i służbom medycznym, także w Japonii i Korei", edit: true, req: "all", group: "zgody", type: "check" },
  { key: "zgoda_przekazanie", header: "zgoda przekazanie", label: "Zgadzam się na przekazanie moich danych liniom lotniczym, hotelom, przewoźnikom, przewodnikom i ubezpieczycielowi, także w Japonii i Korei Południowej", edit: true, req: "all", group: "zgody", type: "check" },
  // Pliki (wartość w arkuszu = link do pliku na Dysku)
  { key: "f_zdjecie", header: "zdjęcie (plik)", label: "Zdjęcie twarzy (jak do dokumentu, jasne tło)", edit: true, req: "all", group: "pliki", type: "file", accept: "image/*" },
  { key: "f_paszport", header: "skan paszportu (plik)", label: "Zdjęcie lub skan strony paszportu ze zdjęciem", edit: true, req: "all", group: "pliki", type: "file", accept: "image/*,application/pdf" },
  { key: "f_zgoda", header: "zgoda rodzica (plik)", label: "Zgoda rodzica na wyjazd, podpisana", edit: true, req: "minor", group: "pliki", type: "file", accept: "image/*,application/pdf" },
  // Tylko do wglądu (wypełniają organizatorzy)
  { key: "keta", header: "K-ETA", label: "K-ETA (Korea)", edit: false, req: "", group: "org" },
  { key: "status", header: "status", label: "Status u organizatorów", edit: false, req: "", group: "org" },
];

// Kolumny techniczne, dodawane automatycznie, jeśli ich brakuje.
const TECH = {
  id: "id",
  token: "kod portalu",
  sent: "link wysłany",
  last: "ostatnie wejście",
  changes: "zmiany uczestnika",
  braki: "braki",
  minor: "niepełnoletni",
  wiek: "wiek (z listy)",
  listName: "nazwa z listy",           // imię i nazwisko z listy Artura: po poprawce imienia import nie zrobi duplikatu
  passName: "imię i nazwisko jak w paszporcie", // składane samo z imienia, drugiego imienia i nazwiska
  parentToken: "kod rodzica",
  parentAsked: "prośba do rodzica wysłana",
  zgodaPlik: "zgoda rodzica: rodzaj pliku",
  grupa: "grupa",                       // wypełnia organizator, gdy przydzieli grupy
  opiekunGrupy: "opiekun grupy",        // imię i nazwisko jak w zakładce Kontakty
  pokoj: "pokój / uwagi do zakwaterowania",
  rola: "rola (wpisuje organizator)",   // np. organizator, katechista, opiekun, ratownik medyczny, lekarz, ksiądz
  rolaKontakt: "w kontaktach dla uczestników (TAK/NIE)",
  naLiscie: "status wyjazdu",  // jedzie / lista rezerwowa / waha się / rezygnacja; puste = do ustalenia. Ustawiają tylko osoby z listy „decyduje o liście”.
};

const DOC_COLS = ["dla kogo (WSZYSCY albo id, np. P-014)", "rodzaj (polisa, bilet, inne)", "nazwa", "plik (link z Dysku)", "podsumowanie (2–4 zdania prostym językiem)", "numer (np. polisy, rezerwacji)", "telefon alarmowy (np. assistance)", "ważne od", "ważne do", "pokazywać (TAK/NIE)"];

// Zgody, które za niepełnoletniego wyraża rodzic (klik w linku z maila).
const CONSENTS = ["rodo", "zgoda_zdrowie", "zgoda_przekazanie"];

/* ───────────── menu w arkuszu ───────────── */

function onOpen() {
  SpreadsheetApp.getUi().createMenu("Portal ŚDM")
    .addItem("1. Przygotuj kolumny", "menuPrepare")
    .addItem("2. Importuj listę z zakładki „Import”", "menuImport")
    .addItem("3. Nadaj kody brakującym", "menuTokens")
    .addSeparator()
    .addItem("4. Wyślij link testowo do mnie", "menuSendTest")
    .addItem("5. Wyślij linki wszystkim, którym jeszcze nie wysłano", "menuSendAll")
    .addItem("Wyślij link do zaznaczonych wierszy", "menuSendSelected")
    .addItem("Nowy kod dla zaznaczonych (stary link przestaje działać)", "menuRevoke")
    .addSeparator()
    .addItem("Przelicz braki", "menuBraki")
    .addItem("Role: ustaw dla zaznaczonych…", "menuRoles")
    .addItem("Sortuj bezpiecznie: po nazwisku", "menuSortName")
    .addItem("Sortuj bezpiecznie: po id", "menuSortId")
    .addItem("Ujednolić telefony i daty", "menuPhones")
    .addItem("Karta wyjazdowa PDF dla zaznaczonych", "menuKarta")
    .addItem("Panel organizatorów: kto ma dostęp", "menuAdmins")
    .addItem("Panel organizatorów: kto decyduje o liście", "menuDeciders")
    .addItem("Śpiewanki: podłącz arkusz zbiórki", "menuZbiorka")
    .addToUi();
}

function sheet_() {
  const ss = SpreadsheetApp.getActive();
  return ss.getSheetByName(CONFIG.SHEET) || ss.insertSheet(CONFIG.SHEET);
}

function headers_(sh) {
  const lastCol = Math.max(1, sh.getLastColumn());
  return sh.getRange(1, 1, 1, lastCol).getValues()[0].map((h) => String(h).trim());
}

// Status wyjazdu. Tylko „jedzie” liczy się do statystyk, eksportów, maili i zakładki „Jadący” w portalu.
const STATUSY = ["jedzie", "lista rezerwowa", "waha się", "rezygnacja"];
const OLD_NA_LISCIE = "na liście Artura (TAK/NIE)";
function statusOf_(r, col) { const v = String(get_(r, col, TECH.naLiscie) == null ? "" : get_(r, col, TECH.naLiscie)).trim().toLowerCase(); return STATUSY.includes(v) ? v : ""; }
function jedzie_(r, col) { return statusOf_(r, col) === "jedzie"; }

// Jednorazowo: kolumna „na liście Artura (TAK/NIE)” staje się „status wyjazdu”.
// TAK → jedzie, NIE (rezerwa u Artura) → lista rezerwowa, pozostałe NIE → puste (do ustalenia z Arturem).
function migrateStatus_(sh, h) {
  const oi = h.indexOf(OLD_NA_LISCIE);
  if (oi < 0 || h.includes(TECH.naLiscie)) return h;
  const last = sh.getLastRow();
  if (last > 1) {
    const rng = sh.getRange(2, oi + 1, last - 1, 1);
    rng.setValues(rng.getValues().map(([v]) => { const t = String(v || "").trim(); return [STATUSY.includes(t.toLowerCase()) ? t.toLowerCase() : /^tak/i.test(t) ? "jedzie" : /rezerw/i.test(t) ? "lista rezerwowa" : ""]; })); // bezpieczne przy dwóch wywołaniach naraz
  }
  sh.getRange(1, oi + 1).setValue(TECH.naLiscie);
  return headers_(sh);
}

function ensureColumns_(sh) {
  const want = [TECH.id, ...FIELDS.map((f) => f.header), TECH.passName, TECH.minor, TECH.wiek, TECH.listName, TECH.braki, TECH.token, TECH.sent, TECH.last, TECH.changes, TECH.parentToken, TECH.parentAsked, TECH.zgodaPlik, TECH.grupa, TECH.opiekunGrupy, TECH.pokoj, TECH.rola, TECH.rolaKontakt, TECH.naLiscie];
  let h = headers_(sh);
  if (h.length === 1 && h[0] === "") h = [];
  h = migrateStatus_(sh, h);
  const missing = want.filter((w) => !h.includes(w));
  if (missing.length) {
    const need = h.length + missing.length - sh.getMaxColumns();
    if (need > 0) sh.insertColumnsAfter(sh.getMaxColumns(), need);
    sh.getRange(1, h.length + 1, 1, missing.length).setValues([missing]);
    sh.getRange(1, 1, 1, h.length + missing.length).setFontWeight("bold");
    sh.setFrozenRows(1);
    h = headers_(sh);
  }
  ["telefon", "rodzic: telefon"].forEach((name) => {
    const ph = h.indexOf(name);
    if (ph >= 0) sh.getRange(2, ph + 1, Math.max(1, sh.getMaxRows() - 1), 1).setNumberFormat("@");
  });
  return h;
}

function menuPrepare() {
  ensureColumns_(sheet_());
  settingsSheet_();
  parafieSheet_();
  sheet_().getRange(1, 1).setNote("NIE sortuj zaznaczonych kolumn (Dane → Sortuj zakres). Rozjedzie to kody portalu i dane. Sortuj z menu Portal ŚDM → „Sortuj bezpiecznie”, albo użyj widoku filtra.");
  rolesValidation_();
  const ssK = SpreadsheetApp.getActive();
  if (!ssK.getSheetByName(CONFIG.SHEET_DOKUMENTY)) {
    const dk = ssK.insertSheet(CONFIG.SHEET_DOKUMENTY);
    dk.getRange(1, 1, 1, DOC_COLS.length).setValues([DOC_COLS]).setFontWeight("bold");
    dk.getRange(2, 7, 200, 1).setNumberFormat("@");
    dk.setFrozenRows(1);
  }
  noclegiSheet_();
  if (!ssK.getSheetByName(CONFIG.SHEET_KONTAKTY)) {
    const k = ssK.insertSheet(CONFIG.SHEET_KONTAKTY);
    k.getRange(1, 1, 1, 6).setValues([["rola", "imię i nazwisko", "telefon", "e-mail", "kiedy (np. cały wyjazd, 12–21.08)", "pokazywać uczestnikom (TAK/NIE)"]]).setFontWeight("bold");
    k.getRange(2, 3, 200, 1).setNumberFormat("@");
    k.setFrozenRows(1);
  }
  const d = rows_(); let n = 0;
  d.values.forEach((r, i) => {
    if (!get_(r, d.col, TECH.listName) && (get_(r, d.col, "imię") || get_(r, d.col, "nazwisko"))) {
      d.sh.getRange(i + 2, d.col[TECH.listName] + 1).setValue((String(get_(r, d.col, "imię")).trim() + " " + String(get_(r, d.col, "nazwisko")).trim()).trim()); n++;
    }
  });
  folder_();
  SpreadsheetApp.getUi().alert("Kolumny są gotowe, folder na pliki też.\nDane osobowe widzisz tylko Ty i osoby, którym udostępnisz arkusz.");
}

/* ───────────── dane ───────────── */

let ROWS_MEMO = null; // ustawiane na czas jednego wywołania zbiorczego (karty dla wielu osób)
function rows_() {
  if (ROWS_MEMO) return ROWS_MEMO;
  const sh = sheet_();
  const h = ensureColumns_(sh);
  const last = sh.getLastRow();
  const all = last > 1 ? sh.getRange(2, 1, last - 1, h.length).getValues() : [];
  const col = {}; h.forEach((name, i) => (col[name] = i));
  // Pola wyboru w kolumnie „w kontaktach…” sięgają do końca arkusza, więc getLastRow() pokazuje ~1000.
  // Liczą się tylko wiersze do ostatniego, w którym jest id, imię, nazwisko albo e-mail.
  const key = ["id", "imię", "nazwisko", "email"].map((k) => col[k]).filter((x) => x != null);
  let n = all.length;
  while (n > 0 && key.every((k) => String(all[n - 1][k] == null ? "" : all[n - 1][k]).trim() === "")) n--;
  const values = all.slice(0, n);
  return { sh, h, col, values };
}

function get_(r, col, header) { const i = col[header]; return i == null ? "" : r[i]; }

function asText_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, "Europe/Warsaw", "yyyy-MM-dd");
  return v == null ? "" : String(v).trim();
}

// Data zawsze jako tekst RRRR-MM-DD. Arkusz potrafi zamienić datę na liczbę (np. 27867)
// albo zostawić „8.12.2013” jako tekst. Tu sprowadzamy każdy z tych zapisów do jednego.
function isDate_(v) { return v instanceof Date || Object.prototype.toString.call(v) === "[object Date]"; }

function normDate_(v) {
  if (isDate_(v)) return Utilities.formatDate(v, "Europe/Warsaw", "yyyy-MM-dd");
  if (typeof v === "number" || /^\d{4,5}(\.0+)?$/.test(String(v).trim())) {
    const n = Number(v);
    if (n > 1000 && n < 80000) return new Date(Date.UTC(1899, 11, 30) + Math.round(n) * 86400000).toISOString().slice(0, 10);
  }
  const t = String(v == null ? "" : v).trim();
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = t.match(/^(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return t;
}

function normEmail_(e) { return String(e || "").trim().toLowerCase(); }

// Telefon w jednym formacie: +48 600 100 200 (polskie 9 cyfr), inne kraje: +kod i reszta cyframi.
// Zapisywany jako tekst, więc plus na początku nie psuje arkusza.
function normPhone_(p) {
  let s = String(p == null ? "" : p).trim();
  if (!s) return "";
  s = s.replace(/^'+/, "");
  let d = s.replace(/[^0-9+]/g, "");
  if (d.startsWith("00")) d = "+" + d.slice(2);
  if (!d.startsWith("+")) {
    if (d.length === 9) d = "+48" + d;
    else if (d.length === 11 && d.startsWith("48")) d = "+" + d;
    else return s; // nie zgadujemy: zostawiamy tak, jak wpisano
  }
  const digits = d.slice(1).replace(/\D/g, "");
  if (digits.startsWith("48") && digits.length === 11) return "+48 " + digits.slice(2, 5) + " " + digits.slice(5, 8) + " " + digits.slice(8);
  if (digits.startsWith("81") && digits.length >= 11) return "+81 " + digits.slice(2);
  if (digits.startsWith("82") && digits.length >= 10) return "+82 " + digits.slice(2);
  return "+" + digits;
}

function setText_(sh, row, colIdx, val) {
  const r = sh.getRange(row, colIdx + 1);
  r.setNumberFormat("@");
  r.setValue(val);
}

function isMinor_(dateStr) {
  if (!dateStr) return null;
  const b = new Date(dateStr), t = new Date(CONFIG.TRIP_START);
  if (isNaN(b)) return null;
  let age = t.getFullYear() - b.getFullYear();
  if (t.getMonth() < b.getMonth() || (t.getMonth() === b.getMonth() && t.getDate() < b.getDate())) age--;
  return age < 18;
}

// Niepełnoletni: z daty urodzenia, a gdy jej brak, z wieku z listy (wiek z grudnia 2026).
function minorOf_(rec) {
  const m = isMinor_(rec.data_ur);
  if (m != null) return m;
  const w = parseInt(rec._wiek, 10);
  if (!isNaN(w)) { if (w >= 18) return false; if (w <= 16) return true; }
  return null;
}

function braki_(rec) {
  const minor = minorOf_(rec);
  const pn = passportNote_(rec);
  return FIELDS.filter((f) => f.req === "all" || (f.req === "minor" && minor === true))
    .filter((f) => f.type === "check" ? rec[f.key] !== true : !rec[f.key] || (f.key === "paszport_do" && pn && pn.level === "blad") || (f.key === "pesel" && peselMismatch_(rec)))
    .map((f) => (f.key === "pesel" && rec[f.key] && peselMismatch_(rec) ? "PESEL nie zgadza się z datą urodzenia: sprawdź oba pola" : f.key === "paszport_do" && rec[f.key] ? (pn && pn.expired ? "Paszport nieważny (stracił ważność), potrzebny nowy" : "Paszport do wymiany (ważny krócej niż 6 miesięcy od wylotu)") : f.label));
}

// PESEL poprawny, ale wskazuje inną datę urodzenia niż wpisana.
function peselMismatch_(rec) {
  return /^\d{11}$/.test(rec.pesel || "") && !!rec.data_ur && peselDate_(rec.pesel) !== normDate_(rec.data_ur);
}

// Ważność paszportu: co najmniej 6 miesięcy od wylotu. Krócej = brak, trzeba wymienić paszport przed wyjazdem.
function passportNote_(rec) {
  const d = normDate_(rec.paszport_do);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return null;
  const dzis = Utilities.formatDate(new Date(), "Europe/Warsaw", "yyyy-MM-dd");
  if (d < dzis) return { level: "blad", expired: true, text: `Paszport był ważny do ${d}, czyli już stracił ważność. Z nieważnym paszportem nie polecisz. Złóż wniosek o nowy jak najszybciej, a gdy go dostaniesz, wpisz tu jego numer i datę i wgraj nowy skan.` };
  if (d < CONFIG.PASSPORT_MIN) return { level: "blad", text: `Paszport jest ważny do ${d}. Musi być ważny co najmniej 6 miesięcy od wylotu, czyli do 1 lutego 2028. Musisz wymienić paszport przed wyjazdem. Gdy dostaniesz nowy, wpisz tu jego numer i datę i wgraj nowy skan.` };
  return null;
}

function record_(r, col) {
  const rec = {};
  FIELDS.forEach((f) => {
    const v = get_(r, col, f.header);
    rec[f.key] = f.type === "check" ? (v === true || /^TAK/i.test(String(v))) : f.type === "date" ? normDate_(v) : asText_(v);
  });
  rec._wiek = asText_(get_(r, col, TECH.wiek));
  return rec;
}

function findByToken_(token) {
  if (!token || String(token).length < 20) return null;
  const d = rows_();
  const i = d.values.findIndex((r) => String(get_(r, d.col, TECH.token)) === String(token));
  return i < 0 ? null : { ...d, i, row: i + 2, r: d.values[i] };
}

function findAllByEmail_(email) {
  const e = normEmail_(email);
  if (!e) return null;
  const d = rows_();
  const idx = d.values.map((r, i) => (normEmail_(get_(r, d.col, "email")) === e ? i : -1)).filter((i) => i >= 0);
  return idx.length ? { ...d, idx } : null;
}

function newToken_() {
  return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, "").slice(0, 32);
}

/* ───────────── import, kody, braki ───────────── */

// Zakładka „Import”: wklej listę Artura (nagłówki: Nr, Imię, Nazwisko, Wiek, mail, telefon, parafia).
function menuImport() {
  const ss = SpreadsheetApp.getActive();
  const imp = ss.getSheetByName(CONFIG.SHEET_IMPORT);
  const ui = SpreadsheetApp.getUi();
  if (!imp) { ss.insertSheet(CONFIG.SHEET_IMPORT); ui.alert("Utworzyłem zakładkę „Import”. Wklej do niej listę (z nagłówkami) i uruchom import jeszcze raz."); return; }
  const v = imp.getDataRange().getValues();
  if (v.length < 2) { ui.alert("Zakładka „Import” jest pusta."); return; }
  const H = v[0].map((x) => String(x).trim().toLowerCase());
  const ix = (names) => H.findIndex((x) => names.includes(x));
  const iI = ix(["imię", "imie"]), iN = ix(["nazwisko"]), iM = ix(["mail", "email", "e-mail"]), iT = ix(["telefon", "tel"]), iP = ix(["parafia", "wspólnota", "wspólnota/miasto"]);
  if (iI < 0 || iN < 0) { ui.alert("W zakładce „Import” brakuje kolumn Imię i Nazwisko."); return; }
  const iW = ix(["wiek"]);
  const d = rows_();
  const nameKey = (a, b) => (String(a || "").trim() + " " + String(b || "").trim()).toLowerCase().replace(/\s+/g, " ").trim();
  const byName = {};
  d.values.forEach((r, i) => {
    byName[nameKey(get_(r, d.col, "imię"), get_(r, d.col, "nazwisko"))] = i;
    const ln = String(get_(r, d.col, TECH.listName) || "").trim();
    if (ln) byName[nameKey(ln, "")] = i;
  });
  let n = d.values.length, added = 0, skipped = 0, ages = 0;
  const out = [];
  v.slice(1).forEach((r) => {
    const imie = String(r[iI] || "").trim(), nazw = String(r[iN] || "").trim();
    if (!imie && !nazw) return;
    const email = iM >= 0 ? normEmail_(r[iM]) : "";
    const wiek = iW >= 0 ? String(r[iW] || "").trim().replace(/[^0-9]/g, "") : "";
    const k = nameKey(imie, nazw);
    // Ta sama osoba = to samo imię i nazwisko. Wspólny mail rodziny jest dozwolony.
    if (k in byName) {
      skipped++;
      const i = byName[k];
      if (i != null && i < d.values.length && wiek && !get_(d.values[i], d.col, TECH.wiek)) { d.sh.getRange(i + 2, d.col[TECH.wiek] + 1).setValue(wiek); ages++; }
      return;
    }
    const row = new Array(d.h.length).fill("");
    n++;
    row[d.col[TECH.id]] = "P-" + String(n).padStart(3, "0");
    row[d.col["imię"]] = imie; row[d.col["nazwisko"]] = nazw;
    row[d.col[TECH.listName]] = (imie + " " + nazw).trim();
    if (email) row[d.col["email"]] = email;
    if (iT >= 0) row[d.col["telefon"]] = normPhone_(r[iT]);
    if (iP >= 0) row[d.col["wspólnota/miasto"]] = String(r[iP] || "").trim();
    if (wiek) row[d.col[TECH.wiek]] = wiek;
    row[d.col[TECH.token]] = newToken_();
    row[d.col[TECH.naLiscie]] = "jedzie"; // zakładka Import = lista Artura
    out.push(row); added++;
    byName[k] = null;
  });
  if (out.length) d.sh.getRange(d.values.length + 2, 1, out.length, d.h.length).setValues(out);
  menuBraki(true);
  ui.alert(`Dodano: ${added}. Pominięto (już są na liście): ${skipped}. Uzupełniony wiek: ${ages}.`);
}

function menuRevoke() {
  const d = rows_(); const ui = SpreadsheetApp.getUi();
  const rl = d.sh.getActiveRangeList(); if (!rl) return ui.alert("Zaznacz wiersze uczestników.");
  const rowsSel = [];
  rl.getRanges().forEach(r => { for (let k = r.getRow(); k < r.getRow() + r.getNumRows(); k++) if (k >= 2) rowsSel.push(k); });
  if (!rowsSel.length) return ui.alert("Zaznacz wiersze uczestników.");
  if (ui.alert(`Nadać nowy kod ${rowsSel.length} osobom? Ich obecne linki przestaną działać.`, ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  rowsSel.forEach(k => {
    d.sh.getRange(k, d.col[TECH.token] + 1).setValue(newToken_());
    d.sh.getRange(k, d.col[TECH.sent] + 1).setValue("");
  });
  ui.alert(`Gotowe. Wyślij im nowe linki: „Wyślij link do zaznaczonych wierszy”.`);
}

function menuTokens() {
  const d = rows_(); let n = 0;
  d.values.forEach((r, i) => {
    if (!get_(r, d.col, TECH.token) && (get_(r, d.col, "imię") || get_(r, d.col, "email"))) {
      d.sh.getRange(i + 2, d.col[TECH.token] + 1).setValue(newToken_()); n++;
    }
  });
  SpreadsheetApp.getUi().alert(`Nadano kody: ${n}.`);
}

function menuPhones() {
  const d = rows_(); let n = 0;
  const c = d.col["telefon"];
  d.values.forEach((r, i) => {
    const v = r[c]; const nv = normPhone_(v);
    if (nv && String(v) !== nv) { setText_(d.sh, i + 2, c, nv); n++; }
  });
  FIELDS.filter((f) => f.type === "date").forEach((f) => {
    const dc = d.col[f.header];
    d.values.forEach((r, i) => {
      const v = r[dc]; if (v === "" || v == null) return;
      const nv = normDate_(v);
      if (/^\d{4}-\d{2}-\d{2}$/.test(nv) && String(v) !== nv) { setText_(d.sh, i + 2, dc, nv); n++; }
    });
  });
  menuBraki(true);
  SpreadsheetApp.getUi().alert(`Ujednolicone wpisy: ${n}. Telefony: +48 600 100 200, daty: RRRR-MM-DD.`);
}

function menuBraki(silent) {
  const d = rows_();
  d.values.forEach((r, i) => {
    const rec = record_(r, d.col);
    const b = braki_(rec);
    const m = minorOf_(rec);
    d.sh.getRange(i + 2, d.col[TECH.braki] + 1).setValue(b.length ? b.join("; ") : "komplet");
    d.sh.getRange(i + 2, d.col[TECH.minor] + 1).setValue(m == null ? "?" : m ? "TAK" : "NIE");
  });
  if (silent !== true) {
    const bad = d.values.map((r, i) => [i + 2, badRoles_(get_(r, d.col, TECH.rola))]).filter((x) => x[1].length);
    SpreadsheetApp.getUi().alert("Braki przeliczone." + (bad.length ? `\n\nRole spoza listy (popraw przez „Role: ustaw dla zaznaczonych…”): ${bad.map((x) => `wiersz ${x[0]}: ${x[1].join(", ")}`).join("; ")}` : ""));
  }
}

/* ───────────── maile ───────────── */

function link_(token) { return CONFIG.PORTAL_URL + "#t=" + token; }

function mailBody_(imie, token, nazwisko) {
  const url = link_(token);
  const html = `
  <div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#101929;max-width:560px">
    <p>Cześć${imie ? " " + imie : ""}!</p>
    <p>To osobisty link do portalu pielgrzymki do Japonii i Korei na ŚDM w Seulu (1–21 sierpnia 2027)${imie ? `, przeznaczony dla: <b>${imie} ${nazwisko || ""}</b>` : ""}.
       Sprawdzisz w nim, jakich danych i dokumentów jeszcze potrzebujemy, i od razu je uzupełnisz.</p>
    <p style="font-size:13px;color:#555">Jeśli ten adres jest wspólny dla kilku osób z rodziny, każda osoba dostaje osobny mail z własnym linkiem.</p>
    <p style="margin:24px 0"><a href="${url}" style="background:#101929;color:#fff8ea;padding:13px 22px;border-radius:999px;text-decoration:none;font-weight:bold">Otwórz mój portal</a></p>
    <p style="font-size:13px;color:#555">Link jest tylko dla Ciebie, nie przekazuj go dalej. Jeśli to nie Ty jesteś adresatem, po prostu zignoruj tę wiadomość.</p>
    <p>Z Panem Bogiem,<br>organizatorzy pielgrzymki</p>
  </div>`;
  const text = `Cześć${imie ? " " + imie : ""}!\n\nOsobisty link do portalu pielgrzymki ŚDM 2027${imie ? " dla: " + imie + " " + (nazwisko || "") : ""}:\n${url}\n\nLink jest tylko dla Ciebie, nie przekazuj go dalej.\n\nZ Panem Bogiem,\norganizatorzy pielgrzymki`;
  return { html, text };
}

function sendRow_(d, i) {
  const r = d.values[i];
  const email = normEmail_(get_(r, d.col, "email"));
  if (!email) return "brak maila";
  let token = String(get_(r, d.col, TECH.token) || "");
  if (token.length < 20) { token = newToken_(); d.sh.getRange(i + 2, d.col[TECH.token] + 1).setValue(token); }
  const b = mailBody_(asText_(get_(r, d.col, "imię")), token, asText_(get_(r, d.col, "nazwisko")));
  const opt = { htmlBody: b.html, name: CONFIG.FROM_NAME };
  if (CONFIG.REPLY_TO) opt.replyTo = CONFIG.REPLY_TO;
  MailApp.sendEmail(email, `Link do portalu pielgrzymki ŚDM 2027: ${asText_(get_(r, d.col, "imię"))} ${asText_(get_(r, d.col, "nazwisko"))}`.trim(), b.text, opt);
  d.sh.getRange(i + 2, d.col[TECH.sent] + 1).setValue(new Date());
  return "ok";
}

function menuSendTest() {
  const me = Session.getActiveUser().getEmail() || Session.getEffectiveUser().getEmail();
  const d = rows_();
  const i = d.values.findIndex((r) => normEmail_(get_(r, d.col, "email")) === normEmail_(me));
  const ui = SpreadsheetApp.getUi();
  if (i < 0) { ui.alert(`Nie ma Cię na liście (${me}). Dodaj wiersz ze swoim mailem i spróbuj jeszcze raz.`); return; }
  sendRow_(d, i);
  ui.alert(`Wysłałem link na ${me}. Otwórz go na telefonie i sprawdź cały portal.`);
}

function menuSendAll() {
  const ui = SpreadsheetApp.getUi();
  const d = rows_();
  const off = (i) => !jedzie_(d.values[i], d.col);
  const skipped = d.values.filter((r, i) => off(i)).length;
  const todo = d.values.map((r, i) => i).filter((i) => !off(i) && !get_(d.values[i], d.col, TECH.sent) && normEmail_(get_(d.values[i], d.col, "email")));
  const quota = MailApp.getRemainingDailyQuota();
  if (!todo.length) { ui.alert("Wszyscy z mailem już dostali link."); return; }
  const ok = ui.alert(`Wyślę ${Math.min(todo.length, quota)} z ${todo.length} maili (dzisiejszy limit konta: ${quota}). Pomijam ${skipped} osób z „NIE” w kolumnie „${TECH.naLiscie}”. Kontynuować?`, ui.ButtonSet.YES_NO);
  if (ok !== ui.Button.YES) return;
  let n = 0;
  for (const i of todo) { if (n >= quota) break; if (sendRow_(d, i) === "ok") n++; }
  ui.alert(`Wysłano: ${n}.${todo.length > n ? " Resztę wyślij jutro tym samym poleceniem." : ""}`);
}

function menuSendSelected() {
  const sh = sheet_(); const sel = sh.getActiveRange(); const d = rows_(); let n = 0;
  for (let row = sel.getRow(); row < sel.getRow() + sel.getNumRows(); row++) {
    if (row < 2) continue;
    if (!jedzie_(d.values[row - 2] || [], d.col)) continue;
    if (sendRow_(d, row - 2) === "ok") n++;
  }
  SpreadsheetApp.getUi().alert(`Wysłano: ${n}.`);
}

/* ───────────── pliki ───────────── */

function folder_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty("FOLDER_ID");
  if (id) { try { return DriveApp.getFolderById(id); } catch (_) {} }
  const f = DriveApp.createFolder(CONFIG.FOLDER_NAME);
  props.setProperty("FOLDER_ID", f.getId());
  return f;
}

function personFolder_(pid) {
  const root = folder_();
  const it = root.getFoldersByName(pid);
  return it.hasNext() ? it.next() : root.createFolder(pid);
}

/* ───────────── strona: zapytania ───────────── */

function doGet() {
  return json_({ ok: true, info: "Portal ŚDM 2027 działa." });
}

function doPost(e) {
  let q = {};
  try { q = JSON.parse(e.postData.contents || "{}"); } catch (_) { return json_({ ok: false, error: "zły format" }); }
  // Klucze zaczynające się od „_” są tylko do użytku wewnętrznego skryptu, nigdy z zewnątrz.
  Object.keys(q).forEach((k) => { if (k.charAt(0) === "_") delete q[k]; });
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    switch (q.action) {
      case "me": return json_(apiMe_(q));
      case "save": return json_(apiSave_(q));
      case "upload": return json_(apiUpload_(q));
      case "link": return json_(apiLink_(q));
      case "register": return json_(apiRegister_(q));
      case "parentAsk": return json_(apiParentAsk_(q));
      case "parentMe": return json_(apiParentMe_(q));
      case "parentConsent": return json_(apiParentConsent_(q));
      case "consentPdf": return json_(apiConsentPdf_(q));
      case "karta": return json_(apiKarta_(q));
      case "kartaDane": return json_(apiKartaDane_(q));
      case "spiew": return json_(apiSpiew_(q));
      case "spiewZglos": return json_(apiSpiewZglos_(q));
      case "spiewWypisz": return json_(apiSpiewWypisz_(q));
      case "spiewPlan": return json_(apiSpiewPlan_(q));
      case "dok": return json_(apiDok_(q));
      case "foto": return json_(apiFoto_(q));
      case "orgList": return json_(apiOrgList_(q));
      case "setSetting": return json_(apiSetSetting_(q));
      case "admin": return json_(apiAdmin_(q));
      default: return json_({ ok: false, error: "nieznane polecenie" });
    }
  } catch (err) {
    return json_({ ok: false, error: "błąd serwera: " + err.message });
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function publicFields_() {
  const par = FIELDS.some((f) => f.type === "pick") ? parafieList_().map((p) => p.nazwa).sort((a, b) => a.localeCompare(b, "pl")) : [];
  return FIELDS.map((f) => ({ key: f.key, label: f.label, edit: f.edit, req: f.req, group: f.group, type: f.type || "text", none: f.none || null, options: f.type === "pick" ? par : (f.options || null), accept: f.accept || null }));
}

// Kiedy i kto wyraził każdą zgodę. Komórka: „TAK, 2026-12-08 21:12” albo „TAK, …, rodzic: e-mail”.
// Zgody przeniesione z wcześniejszych list mają samo „TAK”: wtedy data jest nieznana.
function zgodyInfo_(r, col) {
  const out = {};
  CONSENTS.forEach((k) => {
    const f = FIELDS.find((x) => x.key === k);
    const raw = String(get_(r, col, f.header) == null ? "" : get_(r, col, f.header)).trim();
    if (!/^TAK/i.test(raw) && get_(r, col, f.header) !== true) { out[k] = null; return; }
    const m = raw.match(/(\d{4}-\d{2}-\d{2})(?:[ T](\d{1,2}:\d{2}))?/);
    const rp = raw.match(/rodzic:\s*(.+)$/i);
    out[k] = { data: m ? m[1] : "", godz: m && m[2] ? m[2] : "", rodzic: rp ? rp[1].trim() : "" };
  });
  return out;
}

function apiMe_(q) {
  const p = findByToken_(q.t);
  if (!p) return { ok: false, error: "nieznany link" };
  p.sh.getRange(p.row, p.col[TECH.last] + 1).setValue(new Date());
  const rec = record_(p.r, p.col);
  // pliki: zwracamy tylko informację, że są, nie link
  FIELDS.filter((f) => f.type === "file").forEach((f) => (rec[f.key] = rec[f.key] ? "wgrany" : ""));
  const full = record_(p.r, p.col);
  delete rec._wiek;
  return { ok: true, id: asText_(get_(p.r, p.col, TECH.id)), data: rec, fields: publicFields_(), braki: braki_(full), minor: minorOf_(full), parent: parentState_(p), moje: privateFor_(p), paszport: passportNote_(full), zgody: zgodyInfo_(p.r, p.col) };
}

/* ───────────── część dla zalogowanych ─────────────
 * Wszystko, co ma widzieć tylko uczestnik z linkiem, przychodzi stąd, a nie z publicznej strony.
 */
function privateFor_(p) {
  const ss = SpreadsheetApp.getActive();
  const pid = asText_(get_(p.r, p.col, TECH.id));
  // kontakty kadry
  const kontakty = [];
  const ks = ss.getSheetByName(CONFIG.SHEET_KONTAKTY);
  if (ks && ks.getLastRow() > 1) {
    ks.getRange(2, 1, ks.getLastRow() - 1, 6).getValues().forEach((r) => {
      if (!r[1] || !/^tak/i.test(String(r[5]).trim())) return;
      kontakty.push({ rola: asText_(r[0]), kto: asText_(r[1]), tel: normPhone_(r[2]), email: asText_(r[3]), kiedy: asText_(r[4]) });
    });
  }
  // kadra z listy uczestników: osoby z rolą i zgodą na pokazanie kontaktu
  const all = rows_();
  all.values.forEach((r) => {
    const rola = asText_(get_(r, all.col, TECH.rola)).trim();
    const kon = get_(r, all.col, TECH.rolaKontakt);
    if (!rola || !(kon === true || /^(tak|true)/i.test(String(kon).trim()))) return;
    const kto = `${asText_(get_(r, all.col, "imię")).trim()} ${asText_(get_(r, all.col, "nazwisko")).trim()}`.trim();
    if (kontakty.some((k) => k.kto.toLowerCase() === kto.toLowerCase())) return;
    kontakty.push({ rola, kto, tel: normPhone_(get_(r, all.col, "telefon")), email: asText_(get_(r, all.col, "email")), kiedy: "" });
  });
  const mojaRola = asText_(get_(p.r, p.col, TECH.rola)).trim();
  // grupa i opiekun
  const opiekunName = asText_(get_(p.r, p.col, TECH.opiekunGrupy)).trim();
  const opiekun = opiekunName ? (kontakty.find((k) => k.kto.toLowerCase() === opiekunName.toLowerCase()) || { kto: opiekunName }) : null;
  const grupa = { nazwa: asText_(get_(p.r, p.col, TECH.grupa)), opiekun, pokoj: asText_(get_(p.r, p.col, TECH.pokoj)) };
  // wpłaty: tylko imienne, przypisane do id uczestnika
  const wplaty = [];
  const ws = ss.getSheetByName(CONFIG.SHEET_WPLATY);
  if (ws && ws.getLastRow() > 1 && pid) {
    ws.getRange(2, 1, ws.getLastRow() - 1, 5).getValues().forEach((r) => {
      if (String(r[2]).trim().toUpperCase() !== pid.toUpperCase()) return;
      const kw = Number(String(r[3]).replace(/\s/g, "").replace(",", "."));
      if (!isFinite(kw) || !kw) return;
      wplaty.push({ data: normDate_(r[0]), kwota: kw, rata: asText_(r[4]) });
    });
  }
  const st = settings_();
  const cena = st.pokazCene ? cenaOficjalna_() : null;
  const wplacono = wplaty.reduce((a, w) => a + w.kwota, 0);
  const dokumenty = docsFor_(pid).map((x) => x.pub);
  return { rola: mojaRola, organizator: /organizator/i.test(mojaRola), orgUrl: /organizator/i.test(mojaRola) ? CONFIG.ORG_URL : "", kontakty, grupa, dokumenty, wplaty: st.pokazWplaty || st.pokazCene ? { lista: st.pokazWplaty ? wplaty : [], wplacono: st.pokazWplaty ? wplacono : null, cena, zostalo: cena == null || !st.pokazWplaty ? null : Math.max(0, cena - wplacono) } : null };
}

function docsFor_(pid) {
  const ds = SpreadsheetApp.getActive().getSheetByName(CONFIG.SHEET_DOKUMENTY);
  if (!ds || ds.getLastRow() < 2) return [];
  const out = [];
  ds.getRange(2, 1, ds.getLastRow() - 1, DOC_COLS.length).getValues().forEach((r, i) => {
    const kto = String(r[0]).trim().toUpperCase();
    if (!r[2] || !/^tak/i.test(String(r[9]).trim())) return;
    if (kto !== "WSZYSCY" && (!pid || kto !== pid.toUpperCase())) return;
    const m = String(r[3]).match(/\/d\/([-\w]+)|[?&]id=([-\w]+)/);
    out.push({
      fileId: m ? (m[1] || m[2]) : "",
      pub: { n: i + 2, osobisty: kto !== "WSZYSCY", rodzaj: asText_(r[1]), nazwa: asText_(r[2]), opis: asText_(r[4]), numer: asText_(r[5]), tel: asText_(r[6]).replace(/^'/, ""), od: normDate_(r[7]), do: normDate_(r[8]), plik: !!m },
    });
  });
  return out;
}

function apiDok_(q) {
  const p = findByToken_(q.t);
  if (!p) return { ok: false, error: "nieznany link" };
  const d = docsFor_(asText_(get_(p.r, p.col, TECH.id))).find((x) => x.pub.n === Number(q.n));
  if (!d || !d.fileId) return { ok: false, error: "nie ma takiego dokumentu" };
  const blob = DriveApp.getFileById(d.fileId).getBlob();
  return { ok: true, name: blob.getName(), mime: blob.getContentType(), data: Utilities.base64Encode(blob.getBytes()) };
}

function apiKarta_(q) {
  let p = findByToken_(q.t);
  if (!p) return { ok: false, error: "nieznany link" };
  if (q.id) {
    // Karta innej osoby: tylko pełny dostęp (zawiera paszport, zdrowie, kontakt alarmowy).
    if (!CONFIG.SENSITIVE_IDS.includes(asText_(get_(p.r, p.col, TECH.id)))) return { ok: false, error: "tylko dla osób z pełnym dostępem" };
    const d = rows_(); const i = d.values.findIndex((r) => asText_(get_(r, d.col, TECH.id)) === String(q.id));
    if (i < 0) return { ok: false, error: "nie ma takiej osoby" };
    p = { ...d, i, row: i + 2, r: d.values[i] };
  }
  const pdf = kartaPdf_(p.r, p.col, p.row);
  return { ok: true, name: pdf.getName(), data: Utilities.base64Encode(pdf.getBytes()) };
}

function apiSave_(q) {
  const p = findByToken_(q.t);
  if (!p) return { ok: false, error: "nieznany link" };
  const before = record_(p.r, p.col);
  const changed = [];
  const minorNow = minorOf_({ ...before, data_ur: (q.data && q.data.data_ur) || before.data_ur });
  let peselErr = "";
  Object.entries(q.data || {}).forEach(([k, v]) => {
    const f = FIELDS.find((x) => x.key === k && (x.edit || q._actor) && x.type !== "file"); // organizator w panelu poprawia też pola organizacyjne
    if (!f) return;
    if (CONSENTS.includes(k) && minorNow === true) return; // za niepełnoletniego zgadza się rodzic z linku w mailu
    // Zgoda zapisuje się z datą: „TAK, 2027-03-01 18:20”.
    if (f.type === "check" && (v === true) === (before[k] === true)) return;
    let val = f.type === "check" ? (v === true ? "TAK, " + Utilities.formatDate(new Date(), "Europe/Warsaw", "yyyy-MM-dd HH:mm") : "") : String(v == null ? "" : v).slice(0, 1000).trim();
    if (f.key === "email") val = normEmail_(val);
    if (f.key === "telefon" || f.key === "opiekun_telefon") val = normPhone_(val);
    if (f.key === "opiekun_email") val = normEmail_(val);
    if (f.type === "date") val = normDate_(val);
    if (f.type === "pick") val = canonParafia_(val, true);
    if (f.type === "pesel") { const pv = peselCheck_(val); if (pv.err) { peselErr = pv.err; return; } val = pv.val; }
    if (f.type === "select" && val && !(f.options || []).includes(val)) return;
    if (f.type === "multi") val = (Array.isArray(v) ? v : String(v || "").split(/\s*,\s*/)).filter((o) => (f.options || []).includes(o)).join(", ");
    const old = f.type === "check" ? (before[k] ? "TAK" : "") : before[k];
    if (String(old) === String(val)) return;
    if (/telefon/.test(f.key) || f.type === "date" || f.type === "pesel" || f.key === "kod") setText_(p.sh, p.row, p.col[f.header], val); else p.sh.getRange(p.row, p.col[f.header] + 1).setValue(val);
    changed.push(f.header);
  });
  if (changed.length) {
    const prev = String(get_(p.r, p.col, TECH.changes) || "");
    const stamp = Utilities.formatDate(new Date(), "Europe/Warsaw", "yyyy-MM-dd HH:mm") + (q._actor ? ` [zmienił organizator: ${q._actor}]` : "") + ": " + changed.join(", ");
    p.sh.getRange(p.row, p.col[TECH.changes] + 1).setValue((stamp + (prev ? "\n" + prev : "")).slice(0, 4000));
  }
  let fresh = findByToken_(q.t);
  let rec = record_(fresh.r, fresh.col);
  if (!rec.data_ur && /^\d{11}$/.test(rec.pesel || "")) {
    setText_(fresh.sh, fresh.row, fresh.col["data urodzenia"], peselDate_(rec.pesel));
    fresh = findByToken_(q.t); rec = record_(fresh.r, fresh.col);
  }
  const pn = [rec.imie, rec.drugie_imie, rec.nazwisko].filter(Boolean).join(" ");
  if (pn && pn !== asText_(get_(fresh.r, fresh.col, TECH.passName))) fresh.sh.getRange(fresh.row, fresh.col[TECH.passName] + 1).setValue(pn);
  const b = braki_(rec);
  fresh.sh.getRange(fresh.row, fresh.col[TECH.braki] + 1).setValue(b.length ? b.join("; ") : "komplet");
  const m = minorOf_(rec);
  fresh.sh.getRange(fresh.row, fresh.col[TECH.minor] + 1).setValue(m == null ? "?" : m ? "TAK" : "NIE");
  return { ok: true, changed: changed.length, braki: b, minor: m, parent: parentState_(fresh), paszport: passportNote_(rec), warn: peselErr || "", zgody: zgodyInfo_(fresh.r, fresh.col) };
}

function apiUpload_(q) {
  // Rodzic z linku #r może wgrać tylko podpisaną zgodę na wyjazd.
  const p = findByToken_(q.t) || (q.key === "f_zgoda" ? findByParent_(q.r) : null);
  if (!p) return { ok: false, error: "nieznany link" };
  const f = FIELDS.find((x) => x.key === q.key && x.type === "file");
  if (!f) return { ok: false, error: "nieznany rodzaj pliku" };
  const mime = String(q.mime || "");
  if (!/^image\/(jpeg|png|webp|heic|heif)$/.test(mime) && mime !== "application/pdf") return { ok: false, error: "dozwolone są zdjęcia (JPG, PNG) i PDF" };
  const bytes = Utilities.base64Decode(String(q.data || ""));
  if (bytes.length > CONFIG.MAX_FILE_MB * 1024 * 1024) return { ok: false, error: `plik większy niż ${CONFIG.MAX_FILE_MB} MB` };
  const pid = asText_(get_(p.r, p.col, TECH.id)) || ("wiersz-" + p.row);
  const ext = mime === "application/pdf" ? "pdf" : mime.split("/")[1].replace("jpeg", "jpg");
  const name = `${pid} ${f.header.replace(/ \(plik\)/, "")} ${Utilities.formatDate(new Date(), "Europe/Warsaw", "yyyy-MM-dd HHmm")}.${ext}`;
  const file = personFolder_(pid).createFile(Utilities.newBlob(bytes, mime, name));
  p.sh.getRange(p.row, p.col[f.header] + 1).setValue(file.getUrl());
  if (f.key === "f_zgoda") p.sh.getRange(p.row, p.col[TECH.zgodaPlik] + 1).setValue(signKind_(bytes, mime));
  const prev = String(get_(p.r, p.col, TECH.changes) || "");
  const stamp = Utilities.formatDate(new Date(), "Europe/Warsaw", "yyyy-MM-dd HH:mm") + ": plik " + f.header;
  p.sh.getRange(p.row, p.col[TECH.changes] + 1).setValue((stamp + (prev ? "\n" + prev : "")).slice(0, 4000));
  const fresh = findByToken_(q.t) || findByParent_(q.r);
  const b = braki_(record_(fresh.r, fresh.col));
  fresh.sh.getRange(fresh.row, fresh.col[TECH.braki] + 1).setValue(b.length ? b.join("; ") : "komplet");
  return { ok: true, braki: b };
}

const GENERIC_LINK_ANSWER = "Jeśli ten adres jest na naszej liście, za chwilę dostaniesz na niego maila z linkiem. Sprawdź też folder „Oferty” i „Spam”.";

function apiLink_(q) {
  const p = findAllByEmail_(q.email);
  if (p) p.idx.forEach((i) => {
    const sent = get_(p.values[i], p.col, TECH.sent);
    const recent = sent instanceof Date && (Date.now() - sent.getTime()) < CONFIG.LINK_COOLDOWN_MIN * 60000;
    if (!recent) sendRow_(p, i);
  });
  return { ok: true, info: GENERIC_LINK_ANSWER };
}

function apiRegister_(q) {
  const ss = SpreadsheetApp.getActive();
  const sh = ss.getSheetByName(CONFIG.SHEET_ZGLOSZENIA) || ss.insertSheet(CONFIG.SHEET_ZGLOSZENIA);
  if (sh.getLastRow() === 0) sh.appendRow(["data", "imię", "nazwisko", "email", "telefon", "wspólnota", "wiadomość", "zatwierdzone (TAK)"]);
  const clean = (x, n) => String(x == null ? "" : x).slice(0, n).trim();
  if (!clean(q.imie, 80) || !clean(q.email, 120)) return { ok: false, error: "podaj imię i e-mail" };
  sh.appendRow([new Date(), clean(q.imie, 80), clean(q.nazwisko, 80), normEmail_(q.email), clean(q.telefon, 40), clean(q.wspolnota, 120), clean(q.wiadomosc, 1000), ""]);
  return { ok: true, info: "Dziękujemy! Organizatorzy sprawdzą zgłoszenie i wyślą Ci link na podany adres." };
}

/* ───────────── karta wyjazdowa PDF ───────────── */

function fileIdOf_(url) { const m = String(url || "").match(/\/d\/([-\w]+)|[?&]id=([-\w]+)/); return m ? (m[1] || m[2]) : ""; }

/* ═════════════ KARTA UCZESTNIKA W 4 JĘZYKACH ═════════════
 * Jedno źródło danych dla podglądu w portalu, panelu i PDF.
 * Karta jest dla osoby postronnej (policja, lekarz, pracownik hotelu): kim jest ta osoba, do jakiej grupy należy, do kogo dzwonić.
 * Teksty po koreańsku i japońsku: do sprawdzenia przez osobę znającą język przed drukiem.
 */
const KARTA_I18N = {
  tytul: ["Karta uczestnika", "Participant card", "참가자 카드", "参加者カード"],
  intro: [
    "Ta osoba jest uczestnikiem katolickiej pielgrzymki z Polski na Światowe Dni Młodzieży w Seulu (1–21 sierpnia 2027, Japonia i Korea Południowa). Jeśli potrzebuje pomocy, zgubiła się albo nie może się porozumieć, prosimy o telefon do opiekuna grupy lub organizatorów podanych niżej.",
    "This person is a member of a Catholic pilgrimage group from Poland travelling to World Youth Day Seoul (1–21 August 2027, Japan and South Korea). If they need help, are lost or cannot communicate, please call the group leader or the organisers listed below.",
    "이 사람은 서울 세계청년대회(2027년 8월 1일–21일, 일본 및 대한민국)에 참가하는 폴란드 가톨릭 순례단의 일원입니다. 도움이 필요하거나 길을 잃었거나 의사소통이 어려운 경우, 아래의 그룹 인솔자 또는 주최자에게 전화해 주십시오.",
    "この方は、ソウルで開催されるワールドユースデー（2027年8月1日〜21日、日本・韓国）に参加するポーランドのカトリック巡礼団の一員です。助けが必要な場合、迷子になった場合、または言葉が通じない場合は、下記のグループリーダーまたは主催者にお電話ください。",
  ],
  imie: ["Imię i nazwisko", "Name", "성명", "氏名"],
  dataUr: ["Data urodzenia", "Date of birth", "생년월일", "生年月日"],
  obyw: ["Obywatelstwo", "Nationality", "국적", "国籍"],
  paszport: ["Paszport", "Passport", "여권", "パスポート"],
  telefon: ["Telefon uczestnika", "Participant's phone", "본인 전화번호", "本人の電話番号"],
  jezyki: ["Mówi po", "Speaks", "사용 언어", "話せる言語"],
  grupa: ["Grupa", "Group", "그룹", "グループ"],
  opiekun: ["Opiekun grupy", "Group leader", "그룹 인솔자", "グループリーダー"],
  zdrowie: ["Zdrowie, alergie, leki", "Health, allergies, medication", "건강, 알레르기, 복용 약", "健康・アレルギー・服用薬"],
  alarm: ["Kontakt alarmowy w Polsce", "Emergency contact in Poland", "폴란드 비상 연락처", "ポーランドの緊急連絡先"],
  rodzic: ["Rodzic / opiekun prawny", "Parent / legal guardian", "부모 / 법정 보호자", "親・法定保護者"],
  maloletni: ["Osoba niepełnoletnia", "Minor (under 18)", "미성년자 (18세 미만)", "未成年者（18歳未満）"],
  organizatorzy: ["Organizatorzy wyjazdu", "Trip organisers", "순례 주최자", "巡礼の主催者"],
  alarmowe: ["Numery alarmowe", "Emergency numbers", "긴급 전화", "緊急電話"],
  policja: ["policja", "police", "경찰", "警察"],
  pogotowie: ["pogotowie i straż", "ambulance & fire", "구급·소방", "救急・消防"],
  dyzur: ["telefon dyżurny 24 h", "24 h duty phone", "24시간 긴급", "24時間緊急"],
  ambasady: ["Ambasady RP", "Embassies of Poland", "주재 폴란드 대사관", "ポーランド大使館"],
};
const KARTA_KRAJE = [
  { kraj: ["Japonia", "Japan", "일본", "日本"], policja: "110", pogotowie: "119" },
  { kraj: ["Korea Płd.", "South Korea", "대한민국", "韓国"], policja: "112", pogotowie: "119" },
];
// [do sprawdzenia przed wyjazdem na gov.pl/web/japonia i gov.pl/web/republikakorei]
const KARTA_AMBASADY = [
  { gdzie: ["Tokio", "Tokyo", "도쿄", "東京"], tel: "+81 3 5794 7020", dyzur: "+81 80 4610 7020" },
  { gdzie: ["Seul", "Seoul", "서울", "ソウル"], tel: "+82 2 723 9681", dyzur: "+82 10 3840 9681" },
];
// Infolinie dla turystów (24 h, po angielsku). Japonia: JNTO Japan Visitor Hotline. Korea: 1330 (z komórki: 02-1330).
const KARTA_INFOLINIE = [
  { kraj: "Japonia", nazwa: "Japan Visitor Hotline (24 h, angielski)", tel: "050-3816-2787" },
  { kraj: "Korea", nazwa: "Korea Travel Hotline (24 h, angielski)", tel: "1330 (z komórki 02-1330)" },
];
const KARTA_JEZYKI = [["polski", "Polish", "폴란드어", "ポーランド語"], ["angielski", "English", "영어", "英語"], ["japoński", "Japanese", "일본어", "日本語"], ["koreański", "Korean", "한국어", "韓国語"]];
// Role kadry w 4 językach (dla osoby postronnej).
const ROLE_I18N = {
  "organizator": ["organizator", "organiser", "주최자", "主催者"],
  "opiekun grupy": ["opiekun grupy", "group leader", "그룹 인솔자", "グループリーダー"],
  "przewodnik": ["przewodnik", "tour guide", "가이드", "ガイド"],
  "ksiądz": ["ksiądz", "priest", "신부", "神父"],
  "katechista": ["katechista", "catechist", "교리교사", "カテキスタ"],
  "kleryk": ["kleryk", "seminarian", "신학생", "神学生"],
  "siostra zakonna": ["siostra zakonna", "religious sister", "수녀", "修道女"],
  "lekarz grupy": ["lekarz grupy", "group doctor", "그룹 의사", "グループの医師"],
  "medyk grupy": ["medyk grupy", "group medic", "의료 담당", "医療担当"],
  "tłumacz": ["tłumacz", "interpreter", "통역사", "通訳"],
  "kierowca": ["kierowca", "driver", "운전기사", "運転手"],
};
function roleI18n_(rola) {
  const parts = String(rola || "").toLowerCase().split(/\s*[,;/]\s*/).filter(Boolean);
  for (const k of ["opiekun grupy", "lekarz grupy", "medyk grupy", "przewodnik", "tłumacz", "ksiądz", "organizator", "siostra zakonna", "kleryk", "katechista", "kierowca"]) {
    if (parts.some((p) => p.startsWith(k.split(" ")[0]) && (k.indexOf(" ") < 0 || p.indexOf(k.split(" ")[1]) >= 0))) return ROLE_I18N[k];
  }
  return rola ? [rola, rola, rola, rola] : null;
}

// Zakładka „Noclegi”: na kartę trafiają tylko wiersze z „potwierdzone” = TAK.
const NOCLEGI_COLS = ["od (data)", "do (data)", "miasto", "nazwa noclegu", "adres w lokalnym języku (dla taksówki)", "telefon", "potwierdzone (TAK)"];
function noclegiSheet_() {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(CONFIG.SHEET_NOCLEGI);
  if (!sh) {
    sh = ss.insertSheet(CONFIG.SHEET_NOCLEGI);
    sh.getRange(1, 1, 1, NOCLEGI_COLS.length).setValues([NOCLEGI_COLS]).setFontWeight("bold");
    sh.getRange(2, 1, 200, 2).setNumberFormat("@"); sh.getRange(2, 6, 200, 1).setNumberFormat("@");
    sh.setFrozenRows(1);
  }
  return sh;
}
function noclegi_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(CONFIG.SHEET_NOCLEGI);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, NOCLEGI_COLS.length).getValues()
    .filter((r) => /^tak/i.test(String(r[6]).trim()) && String(r[3]).trim())
    .map((r) => ({ od: normDate_(r[0]), do: normDate_(r[1]), miasto: asText_(r[2]), nazwa: asText_(r[3]), adres: asText_(r[4]), tel: asText_(r[5]).replace(/^'/, "") }));
}

function kartaDane_(p) {
  const rec = record_(p.r, p.col);
  const minor = minorOf_(rec);
  const priv = privateFor_(p) || {};
  const d = rows_();
  const findPerson = (name) => { const n = String(name || "").trim().toLowerCase(); if (!n) return null; const r = d.values.find((x) => `${asText_(get_(x, d.col, "imię"))} ${asText_(get_(x, d.col, "nazwisko"))}`.trim().toLowerCase() === n); return r ? { tel: normPhone_(get_(r, d.col, "telefon")) } : null; };
  const opName = asText_(get_(p.r, p.col, TECH.opiekunGrupy)).trim();
  let opiekun = null;
  if (opName) { const k = (priv.kontakty || []).find((x) => x.kto.toLowerCase() === opName.toLowerCase()); const f = findPerson(opName); opiekun = { kto: opName, tel: (k && k.tel) || (f && f.tel) || "", rola: ROLE_I18N["opiekun grupy"] }; }
  const kw = String(rec.kwalifikacje || "");
  const jezyki = [0, ...(/angielsku/.test(kw) ? [1] : []), ...(/japoński/.test(kw) ? [2] : []), ...(/koreański/.test(kw) ? [3] : [])].map((i) => KARTA_JEZYKI[i]);
  const pn = passportNote_(rec);
  const polisy = (priv.dokumenty || []).filter((x) => /polis|ubezp/i.test(x.rodzaj + " " + x.nazwa)).map((x) => ({ nazwa: x.nazwa, numer: x.numer, tel: x.tel }));
  return {
    ok: true, i18n: KARTA_I18N, kraje: KARTA_KRAJE, ambasady: KARTA_AMBASADY, infolinie: KARTA_INFOLINIE,
    osoba: {
      id: asText_(get_(p.r, p.col, TECH.id)), imie: [rec.imie, rec.drugie_imie, rec.nazwisko].filter(Boolean).join(" "),
      dataUr: rec.data_ur, obywatelstwo: rec.obywatelstwo, paszportNr: rec.paszport_nr, paszportDo: rec.paszport_do, paszportWymiana: !!pn,
      telefon: rec.telefon, jezyki, zdrowie: rec.dieta, alarm: rec.kontakt_alarmowy, niepelnoletni: minor === true,
      rodzic: minor === true ? { kto: [rec.opiekun_imie, rec.opiekun_nazwisko].filter(Boolean).join(" "), tel: rec.opiekun_telefon } : null,
      grupa: asText_(get_(p.r, p.col, TECH.grupa)), opiekun, parafia: rec.wspolnota,
      zdjecie: !!fileIdOf_(get_(p.r, p.col, "zdjęcie (plik)")),
    },
    kontakty: (priv.kontakty || []).filter((k) => k.tel && (!opiekun || k.kto.toLowerCase() !== opiekun.kto.toLowerCase())).map((k) => ({ kto: k.kto, rola: roleI18n_(k.rola), tel: k.tel })).slice(0, 6),
    noclegi: noclegi_(), polisy,
  };
}

function apiKartaDane_(q) {
  const p = findByToken_(q.t);
  if (!p) return { ok: false, error: "nieznany link" };
  return kartaDane_(p);
}

function kartaPdf_(r, col, row) {
  const p = { ...rows_(), i: row - 2, row, r, col };
  const K = kartaDane_(p), o = K.osoba, T = K.i18n;
  const pid = o.id || ("wiersz-" + row);
  const doc = DocumentApp.create(`Karta uczestnika ${pid} ${o.imie}`);
  const body = doc.getBody();
  body.setMarginTop(28).setMarginBottom(28).setMarginLeft(36).setMarginRight(36);
  const lab = (k) => T[k].join("\n");
  body.appendParagraph(T.tytul.join(" · ") + " · ŚDM / WYD Seoul 2027").setFontSize(10).setBold(true).setForegroundColor("#a3303a");
  body.appendParagraph(o.imie || "(brak imienia)").setHeading(DocumentApp.ParagraphHeading.HEADING1);
  T.intro.forEach((t) => body.appendParagraph(t).setFontSize(8.5).setBold(false).setForegroundColor("#333333"));
  const t = body.appendTable([["", ""]]);
  t.setBorderWidth(0);
  const left = t.getCell(0, 0), right = t.getCell(0, 1);
  left.setWidth(130);
  const ph = fileIdOf_(get_(r, col, "zdjęcie (plik)"));
  if (ph) { try { const img = left.appendImage(DriveApp.getFileById(ph).getBlob()); const w = 115; img.setHeight(Math.round(img.getHeight() * w / img.getWidth())).setWidth(w); } catch (_) { left.appendParagraph("(zdjęcie niedostępne)"); } }
  else left.appendParagraph("(brak zdjęcia)");
  const kv = [
    ["imie", o.imie], ["dataUr", o.dataUr], ["obyw", o.obywatelstwo],
    ["paszport", [o.paszportNr, o.paszportDo ? "→ " + o.paszportDo : ""].filter(Boolean).join(" ")],
    ["telefon", o.telefon], ["jezyki", o.jezyki.map((j) => j[1]).join(", ")],
    ["grupa", [o.grupa, o.parafia].filter(Boolean).join(" · ")],
    ["opiekun", o.opiekun ? [o.opiekun.kto, o.opiekun.tel].filter(Boolean).join(", ") : ""],
    ["zdrowie", o.zdrowie], ["alarm", o.alarm],
  ];
  if (o.niepelnoletni) kv.push(["rodzic", o.rodzic ? [o.rodzic.kto, o.rodzic.tel].filter(Boolean).join(", ") : ""], ["maloletni", "✓"]);
  const kt = right.appendTable(kv.map(([k, v]) => [lab(k), v || "—"]));
  kt.setBorderColor("#d8cfbf");
  for (let i = 0; i < kt.getNumRows(); i++) { kt.getCell(i, 0).setWidth(150).editAsText().setBold(true).setFontSize(7.5); kt.getCell(i, 1).editAsText().setFontSize(10.5).setBold(false); }
  body.appendParagraph(T.organizatorzy.join(" · ")).setHeading(DocumentApp.ParagraphHeading.HEADING3);
  const kl = K.kontakty.length ? K.kontakty.map((k) => `${k.kto}${k.rola ? " (" + k.rola[0] + " / " + k.rola[1] + ")" : ""}: ${k.tel}`) : ["Telefony kadry pojawią się tu przed wyjazdem. / Staff phone numbers will be added before departure."];
  kl.forEach((l) => body.appendListItem(l).setFontSize(10));
  body.appendParagraph(T.alarmowe.join(" · ")).setHeading(DocumentApp.ParagraphHeading.HEADING3);
  K.kraje.forEach((k) => body.appendListItem(`${k.kraj.join(" / ")}: ${k.policja} (${T.policja.join(" / ")}) · ${k.pogotowie} (${T.pogotowie.join(" / ")})`).setFontSize(9.5));
  body.appendParagraph(T.ambasady.join(" · ")).setHeading(DocumentApp.ParagraphHeading.HEADING3);
  K.ambasady.forEach((a) => body.appendListItem(`${a.gdzie.join(" / ")}: ${a.tel} · ${T.dyzur.join(" / ")}: ${a.dyzur}`).setFontSize(9.5));
  // skan paszportu na drugiej stronie
  const sc = fileIdOf_(get_(r, col, "skan paszportu (plik)"));
  if (sc) {
    try {
      const f = DriveApp.getFileById(sc);
      if (/^image\//.test(f.getMimeType())) {
        body.appendPageBreak();
        body.appendParagraph("Kopia paszportu (strona ze zdjęciem)").setHeading(DocumentApp.ParagraphHeading.HEADING3);
        const im = body.appendImage(f.getBlob()); const w = 480; im.setHeight(Math.round(im.getHeight() * w / im.getWidth())).setWidth(w);
      } else body.appendParagraph("Skan paszportu jest w PDF, pobierzesz go w portalu.").setFontSize(9);
    } catch (_) {}
  }
  doc.saveAndClose();
  const file = DriveApp.getFileById(doc.getId());
  const pdf = file.getAs("application/pdf").setName(`Karta uczestnika ${pid} ${o.imie}.pdf`);
  file.setTrashed(true);
  return pdf;
}

function menuKarta() {
  const sh = sheet_(); const sel = sh.getActiveRange(); const d = rows_();
  const out = personFolder_("Karty wyjazdowe");
  let n = 0;
  for (let row = sel.getRow(); row < sel.getRow() + sel.getNumRows(); row++) {
    if (row < 2) continue;
    const r = d.values[row - 2]; if (!r) continue;
    const pdf = kartaPdf_(r, d.col, row);
    out.createFile(pdf);
    n++;
  }
  SpreadsheetApp.getUi().alert(`Gotowe karty: ${n}. Są w folderze „${CONFIG.FOLDER_NAME} / Karty wyjazdowe”.`);
}


/* ───────────── zgoda rodzica ─────────────
 * Niepełnoletni wpisuje e-mail rodzica i klika „Wyślij prośbę o zgodę”.
 * Rodzic dostaje osobny link (#r=kod), czyta klauzulę i zaznacza trzy zgody.
 * W arkuszu zgoda zapisuje się jako „TAK, data, rodzic: adres”.
 * Podpisaną zgodę na wyjazd (PDF z danymi dziecka) pobiera i wgrywa się osobno.
 */

function parentState_(p) {
  const rec = record_(p.r, p.col);
  const asked = get_(p.r, p.col, TECH.parentAsked);
  return {
    email: rec.opiekun_email || "",
    asked: asked instanceof Date ? Utilities.formatDate(asked, "Europe/Warsaw", "yyyy-MM-dd HH:mm") : asText_(asked),
    done: CONSENTS.every((k) => rec[k] === true),
  };
}

function isEmail_(e) { return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e); }

function apiParentAsk_(q) {
  const p = findByToken_(q.t);
  if (!p) return { ok: false, error: "nieznany link" };
  const rec = record_(p.r, p.col);
  const pe = normEmail_(rec.opiekun_email);
  if (!isEmail_(pe)) return { ok: false, error: "najpierw wpisz i zapisz e-mail rodzica (sekcja „Bezpieczeństwo i zdrowie”)" };
  if (pe === normEmail_(rec.email)) return { ok: false, error: "e-mail rodzica musi być inny niż Twój" };
  const asked = get_(p.r, p.col, TECH.parentAsked);
  if (asked instanceof Date && Date.now() - asked.getTime() < CONFIG.LINK_COOLDOWN_MIN * 60000) return { ok: true, info: "Prośba już poszła przed chwilą. Sprawdźcie też folder „Spam”." };
  let pt = String(get_(p.r, p.col, TECH.parentToken) || "");
  if (pt.length < 20) { pt = newToken_(); p.sh.getRange(p.row, p.col[TECH.parentToken] + 1).setValue(pt); }
  const url = CONFIG.PORTAL_URL + "#r=" + pt;
  const kid = `${rec.imie} ${rec.nazwisko}`.trim();
  const html = `
  <div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#101929;max-width:560px">
    <p>Dzień dobry${rec.opiekun_imie ? " " + rec.opiekun_imie : ""},</p>
    <p><b>${kid}</b> zgłasza się na pielgrzymkę do Japonii i Korei na Światowe Dni Młodzieży w Seulu (1–21 sierpnia 2027) i podał(a) ten adres jako adres rodzica lub opiekuna prawnego.</p>
    <p>Ponieważ ${rec.imie || "dziecko"} jest niepełnoletni(a), zgody na przetwarzanie danych wyraża rodzic. Pod linkiem przeczytają Państwo informację o danych i zaznaczą zgody. Tam też można pobrać zgodę na wyjazd do podpisu.</p>
    <p style="margin:24px 0"><a href="${url}" style="background:#101929;color:#fff8ea;padding:13px 22px;border-radius:999px;text-decoration:none;font-weight:bold">Przejdź do zgód</a></p>
    <p style="font-size:13px;color:#555">Jeśli nie są Państwo rodzicem ani opiekunem tej osoby, prosimy zignorować wiadomość i dać nam znać, odpowiadając na nią.</p>
    <p>Z Panem Bogiem,<br>organizatorzy pielgrzymki</p>
  </div>`;
  const text = `Dzień dobry,\n\n${kid} zgłasza się na pielgrzymkę ŚDM 2027 (Japonia i Korea) i podał(a) ten adres jako adres rodzica lub opiekuna. Zgody na przetwarzanie danych i zgoda na wyjazd:\n${url}\n\nJeśli nie są Państwo rodzicem tej osoby, prosimy zignorować wiadomość.\n\nOrganizatorzy pielgrzymki`;
  const opt = { htmlBody: html, name: CONFIG.FROM_NAME };
  if (CONFIG.REPLY_TO) opt.replyTo = CONFIG.REPLY_TO;
  MailApp.sendEmail(pe, `Zgoda rodzica: ${kid}, pielgrzymka ŚDM 2027`, text, opt);
  p.sh.getRange(p.row, p.col[TECH.parentAsked] + 1).setValue(new Date());
  return { ok: true, info: `Wysłane na ${pe}. Rodzic zaznacza zgody w linku z maila. Potem odśwież tę stronę.` };
}

function findByParent_(pt) {
  if (!pt || String(pt).length < 20) return null;
  const d = rows_();
  const i = d.values.findIndex((r) => String(get_(r, d.col, TECH.parentToken)) === String(pt));
  return i < 0 ? null : { ...d, i, row: i + 2, r: d.values[i] };
}

function apiParentMe_(q) {
  const p = findByParent_(q.r);
  if (!p) return { ok: false, error: "nieznany link" };
  const rec = record_(p.r, p.col);
  const consents = {};
  CONSENTS.forEach((k) => (consents[k] = rec[k] === true));
  const labels = {
    rodo: "Przeczytałem/am informację o danych osobowych i zgadzam się na przetwarzanie danych mojego dziecka w celu organizacji pielgrzymki ŚDM 2027",
    zgoda_zdrowie: "Zgadzam się na przetwarzanie informacji o zdrowiu, alergiach, lekach i diecie mojego dziecka oraz na przekazanie ich, w niezbędnym zakresie, hotelom, przewoźnikom i służbom medycznym, także w Japonii i Korei",
    zgoda_przekazanie: "Zgadzam się na przekazanie danych mojego dziecka liniom lotniczym, hotelom, przewoźnikom, przewodnikom i ubezpieczycielowi, także w Japonii i Korei Południowej",
  };
  return { ok: true, kid: { imie: rec.imie, nazwisko: rec.nazwisko }, parent: { imie: rec.opiekun_imie, nazwisko: rec.opiekun_nazwisko }, consents, labels, zgodaPlik: !!rec.f_zgoda, zgody: zgodyInfo_(p.r, p.col) };
}

function apiParentConsent_(q) {
  const p = findByParent_(q.r);
  if (!p) return { ok: false, error: "nieznany link" };
  const rec = record_(p.r, p.col);
  const who = normEmail_(rec.opiekun_email);
  const stamp = Utilities.formatDate(new Date(), "Europe/Warsaw", "yyyy-MM-dd HH:mm");
  const changed = [];
  CONSENTS.forEach((k) => {
    const f = FIELDS.find((x) => x.key === k);
    const want = !!(q.consents && q.consents[k] === true);
    if (want === (rec[k] === true)) return;
    p.sh.getRange(p.row, p.col[f.header] + 1).setValue(want ? `TAK, ${stamp}, rodzic: ${who}` : "");
    changed.push(f.header + (want ? "" : " (wycofana)"));
  });
  if (changed.length) {
    const prev = String(get_(p.r, p.col, TECH.changes) || "");
    p.sh.getRange(p.row, p.col[TECH.changes] + 1).setValue((`${stamp}: rodzic ${who}: ${changed.join(", ")}` + (prev ? "\n" + prev : "")).slice(0, 4000));
    const fresh = findByParent_(q.r);
    const b = braki_(record_(fresh.r, fresh.col));
    fresh.sh.getRange(fresh.row, fresh.col[TECH.braki] + 1).setValue(b.length ? b.join("; ") : "komplet");
  }
  const now = findByParent_(q.r);
  return { ok: true, changed: changed.length, zgody: now ? zgodyInfo_(now.r, now.col) : null };
}

// Zgoda na wyjazd do podpisu: PDF z danymi dziecka i rodzica, po polsku i po angielsku.
function apiConsentPdf_(q) {
  const p = findByToken_(q.t) || findByParent_(q.r);
  if (!p) return { ok: false, error: "nieznany link" };
  const rec = record_(p.r, p.col);
  const kid = [rec.imie, rec.drugie_imie, rec.nazwisko].filter(Boolean).join(" ") || "………………………………";
  const par = [rec.opiekun_imie, rec.opiekun_nazwisko].filter(Boolean).join(" ") || "………………………………";
  const dot = (v) => v || "………………………………";
  const doc = DocumentApp.create(`Zgoda rodzica ${kid}`);
  const b = doc.getBody();
  b.appendParagraph("Zgoda rodzica lub opiekuna prawnego na wyjazd").setHeading(DocumentApp.ParagraphHeading.HEADING1);
  b.appendParagraph("Pielgrzymka do Japonii i Korei Południowej na Światowe Dni Młodzieży Seul 2027, 1–21 sierpnia 2027");
  b.appendParagraph(`Ja, ${par}, tel. ${dot(rec.opiekun_telefon)}, e-mail ${dot(rec.opiekun_email)}, jako rodzic lub opiekun prawny, wyrażam zgodę na udział mojego dziecka ${kid}, ur. ${dot(rec.data_ur)}, nr paszportu ${dot(rec.paszport_nr)}, w pielgrzymce do Japonii i Korei Południowej w dniach 1–21 sierpnia 2027 r., organizowanej przy Parafii Rzymskokatolickiej św. Zygmunta w Warszawie.`);
  b.appendParagraph("Oświadczam, że:");
  [
    "przekazałem(-am) organizatorom wszystkie istotne informacje o zdrowiu, alergiach, lekach i diecie dziecka;",
    "w nagłym przypadku, gdy nie będzie ze mną kontaktu, upoważniam opiekunów grupy do podejmowania decyzji o leczeniu i pomocy medycznej dla dziecka;",
    "dziecko zna zasady wyjazdu i zobowiązuje się słuchać opiekunów grupy;",
    "zapoznałem(-am) się z informacją o przetwarzaniu danych osobowych.",
  ].forEach((t) => b.appendListItem(t));
  b.appendParagraph("\n\nData i podpis rodzica lub opiekuna prawnego: ………………………………………………");
  b.appendParagraph("Można podpisać odręcznie (wtedy wgrywamy skan lub zdjęcie) albo elektronicznie: podpisem zaufanym (gov.pl) lub kwalifikowanym (wtedy wgrywamy podpisany plik PDF).").setItalic(true);
  b.appendPageBreak();
  b.appendParagraph("Parental consent for travel").setHeading(DocumentApp.ParagraphHeading.HEADING1);
  b.appendParagraph(`I, ${par}, phone ${dot(rec.opiekun_telefon)}, e-mail ${dot(rec.opiekun_email)}, parent or legal guardian of ${kid}, born ${dot(rec.data_ur)}, passport no. ${dot(rec.paszport_nr)}, consent to my child travelling to Japan and the Republic of Korea from 1 to 21 August 2027 with a Catholic pilgrimage group from St. Sigismund Parish in Warsaw, Poland, for World Youth Day Seoul 2027. In an emergency, when I cannot be reached, I authorise the group leaders to make decisions about medical treatment for my child.`);
  b.appendParagraph("\n\nDate and signature of parent or legal guardian: ………………………………………………");
  doc.saveAndClose();
  const file = DriveApp.getFileById(doc.getId());
  const pdf = file.getAs("application/pdf");
  file.setTrashed(true);
  return { ok: true, name: `Zgoda rodzica ${kid}.pdf`, data: Utilities.base64Encode(pdf.getBytes()) };
}

// Czy PDF zawiera podpis elektroniczny (PAdES: podpis zaufany lub kwalifikowany)?
// To tylko wskazówka dla organizatora. Ważność podpisu sprawdza się w usłudze weryfikacji na gov.pl.
function signKind_(bytes, mime) {
  if (mime !== "application/pdf") return "skan lub zdjęcie: sprawdź podpis ręcznie";
  const head = Utilities.newBlob(bytes).getDataAsString("ISO-8859-1");
  const signed = /\/Type\s*\/Sig\b/.test(head) && /\/ByteRange/.test(head);
  return signed ? "PDF z podpisem elektronicznym: zweryfikuj na gov.pl" : "PDF bez podpisu elektronicznego: sprawdź podpis ręcznie";
}


/* ───────────── role z listy ─────────────
 * Rolę wybiera się z listy w okienku (kilka naraz), nie wpisuje z palca.
 * Kolumna „w kontaktach dla uczestników” ma pole wyboru.
 */
function rolesValidation_() {
  const d = rows_();
  const n = Math.max(1, d.sh.getMaxRows() - 1);
  const kc = d.col[TECH.rolaKontakt];
  if (kc != null) {
    const r = d.sh.getRange(2, kc + 1, n, 1);
    r.getValues().forEach((v, i) => { if (/^tak/i.test(String(v[0]))) d.sh.getRange(i + 2, kc + 1).setValue(true); else if (/^nie/i.test(String(v[0]))) d.sh.getRange(i + 2, kc + 1).setValue(false); });
    r.setDataValidation(SpreadsheetApp.newDataValidation().requireCheckbox().build());
  }
  // Status wyjazdu: lista do wyboru (puste = do ustalenia).
  const sc = d.col[TECH.naLiscie];
  if (sc != null) d.sh.getRange(2, sc + 1, Math.max(1, d.values.length + 50), 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(STATUSY, true).setAllowInvalid(false).build());
  // Paszport do wymiany: komórka „paszport ważny do” świeci na czerwono, gdy data < 6 miesięcy od wylotu.
  const pcI = d.col["paszport ważny do"];
  if (pcI != null) {
    const L = d.sh.getRange(1, pcI + 1).getA1Notation().replace(/\d+/, "");
    const y = CONFIG.PASSPORT_MIN.split("-").map(Number);
    const f = `=AND($${L}2<>"",IFERROR(DATEVALUE($${L}2),$${L}2)<DATE(${y[0]},${y[1]},${y[2]}))`;
    const rng = d.sh.getRange(2, pcI + 1, n, 1);
    const rules = d.sh.getConditionalFormatRules().filter((r) => {
      const c = r.getBooleanCondition && r.getBooleanCondition();
      return !(c && String(c.getCriteriaValues()[0] || "").indexOf("DATE(") >= 0 && r.getRanges().some((x) => x.getColumn() === pcI + 1));
    });
    rules.push(SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied(f).setBackground("#f4c7c3").setFontColor("#7a1a1a").setBold(true).setRanges([rng]).build());
    d.sh.setConditionalFormatRules(rules);
  }
  // Opiekun grupy: lista rozwijana z osób, które mają rolę opiekuna, katechisty, organizatora albo księdza.
  const oc = d.col[TECH.opiekunGrupy];
  if (oc != null) {
    const who = d.values.filter((r) => /opiekun grupy|katechista|organizator|ksiądz/.test(String(get_(r, d.col, TECH.rola))))
      .map((r) => `${String(get_(r, d.col, "imię")).trim()} ${String(get_(r, d.col, "nazwisko")).trim()}`.trim())
      .filter((v, i, a) => v && a.indexOf(v) === i).sort((a, b) => a.localeCompare(b, "pl"));
    const rng = d.sh.getRange(2, oc + 1, n, 1);
    if (who.length) rng.setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(who, true).setAllowInvalid(false).setHelpText("Wybierz z listy. Lista bierze się z osób z rolą opiekuna grupy, katechisty, organizatora lub księdza.").build());
    else rng.clearDataValidations();
  }
  const rc = d.col[TECH.rola];
  if (rc != null) {
    // Bez listy rozwijanej (arkusz nie przyjmie kilku wartości naraz), ale z ostrzeżeniem przy wpisie spoza listy.
    d.sh.getRange(1, rc + 1).setNote("Wybieraj przez menu Portal ŚDM → „Role: ustaw dla zaznaczonych…”. Dozwolone: " + CONFIG.ROLES.join(", "));
  }
}

function badRoles_(txt) {
  return String(txt || "").split(/\s*,\s*/).filter(Boolean).filter((x) => !CONFIG.ROLES.includes(x));
}

function menuRoles() {
  const sh = sheet_(); const d = rows_();
  const sel = sh.getActiveRange();
  const rowsSel = [];
  for (let k = sel.getRow(); k < sel.getRow() + sel.getNumRows(); k++) if (k >= 2 && d.values[k - 2]) rowsSel.push(k);
  if (!rowsSel.length) return SpreadsheetApp.getUi().alert("Zaznacz wiersze osób, którym chcesz ustawić rolę.");
  const names = rowsSel.map((k) => `${get_(d.values[k - 2], d.col, "imię")} ${get_(d.values[k - 2], d.col, "nazwisko")}`);
  const cur = rowsSel.length === 1 ? String(get_(d.values[rowsSel[0] - 2], d.col, TECH.rola) || "").split(/\s*,\s*/) : [];
  const box = (r) => `<label style="display:block;margin:6px 0"><input type="checkbox" value="${r}"${cur.includes(r) ? " checked" : ""}> ${r}</label>`;
  const html = HtmlService.createHtmlOutput(`<div style="font-family:Arial,sans-serif;font-size:14px">
    <p><b>${names.length === 1 ? names[0] : names.length + " osób"}</b></p>
    <p style="color:#555;font-size:12px">${rowsSel.length > 1 ? "Zaznaczone role zastąpią obecne role wszystkich zaznaczonych osób." : "Zaznacz wszystkie pasujące."}</p>
    ${CONFIG.ROLES.map(box).join("")}
    <p><button onclick="go()" style="padding:8px 16px">Zapisz</button> <button onclick="google.script.host.close()">Anuluj</button></p>
    <script>function go(){const v=[...document.querySelectorAll('input:checked')].map(x=>x.value);google.script.run.withSuccessHandler(()=>google.script.host.close()).setRolesFromDialog(${JSON.stringify(rowsSel)},v);}</script>
  </div>`).setWidth(320).setHeight(480);
  SpreadsheetApp.getUi().showModalDialog(html, "Role");
}

function setRolesFromDialog(rowsSel, roles) {
  const d = rows_();
  const val = (roles || []).filter((r) => CONFIG.ROLES.includes(r)).join(", ");
  rowsSel.forEach((k) => d.sh.getRange(k, d.col[TECH.rola] + 1).setValue(val));
  rolesValidation_(); // odśwież listę opiekunów grup
}


/* ───────────── parafie: lista do wyboru, warianty pisowni ─────────────
 * Zakładka „Parafie”: nazwa | warianty pisowni (po przecinku) | status.
 * Wpis spoza listy: jeśli pasuje do wariantu, zapisuje się nazwa z listy;
 * jeśli nie, dopisuje się jako nowa pozycja ze statusem „nowa, do sprawdzenia”
 * i od razu jest do wyboru dla następnych osób.
 */
function parafieSheet_() {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(CONFIG.SHEET_PARAFIE);
  if (!sh) {
    sh = ss.insertSheet(CONFIG.SHEET_PARAFIE);
    sh.getRange(1, 1, 1, 3).setValues([["nazwa (tak widzi ją uczestnik)", "warianty pisowni (po przecinku)", "status"]]).setFontWeight("bold");
    sh.setFrozenRows(1);
  }
  return sh;
}

function keyName_(s) {
  return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ł/g, "l")
    .replace(/\b(sw|św|par|parafia|wsp|wspolnota)\b\.?/g, " ").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
}

function parafieList_() {
  const sh = parafieSheet_();
  if (sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, 3).getValues().filter((r) => String(r[0]).trim())
    .map((r) => ({ nazwa: String(r[0]).trim(), warianty: String(r[1] || "").split(",").map((x) => x.trim()).filter(Boolean), status: String(r[2] || "") }));
}

function canonParafia_(val, addIfNew) {
  const v = String(val || "").trim();
  if (!v) return "";
  const list = parafieList_();
  const k = keyName_(v);
  // Dopasowanie po rdzeniach słów, żeby „św. Zygmunta”, „Zygmunt” i „ŚW ZYGMUNT” trafiły w to samo.
  const toks = (x) => keyName_(x).split(" ").filter((t) => t.length >= 3);
  const same = (a, b) => a.slice(0, 5) === b.slice(0, 5);
  const covers = (A, B) => A.every((t) => B.some((u) => same(t, u)));
  const kin = toks(v);
  const forms = (p) => [p.nazwa.replace(/\s*\(.*\)$/, ""), p.nazwa, ...p.warianty];
  const hit = list.find((p) => keyName_(p.nazwa) === k || p.warianty.some((w) => keyName_(w) === k))
    || (kin.length ? list.find((p) => forms(p).some((f) => { const t = toks(f); return t.length && covers(kin, t) && covers(t, kin); })) : null);
  if (hit) return hit.nazwa;
  if (addIfNew) parafieSheet_().appendRow([v, "", "nowa, do sprawdzenia"]);
  return v;
}


/* Sortowanie całych wierszy. Sortowanie zaznaczonego fragmentu kolumn rozjeżdża dane
 * (kody portalu trafiają do cudzych nazwisk), więc sortujemy tylko stąd. */
function sortAll_(colName) {
  const d = rows_();
  const n = d.values.length; if (n < 2) return;
  d.sh.getRange(2, 1, n, d.sh.getLastColumn()).sort([{ column: d.col[colName] + 1, ascending: true }, { column: d.col["imię"] + 1, ascending: true }]);
}
function menuSortName() { sortAll_("nazwisko"); SpreadsheetApp.getUi().alert("Posortowane po nazwisku (całe wiersze)."); }
function menuSortId() { sortAll_(TECH.id); SpreadsheetApp.getUi().alert("Posortowane po id (całe wiersze)."); }

/* Ostrzeżenie przy sortowaniu kawałka: zostawiamy w arkuszu notatkę w nagłówku id. */


function apiFoto_(q) {
  const p = findByToken_(q.t);
  if (!p) return { ok: false, error: "nieznany link" };
  const id = fileIdOf_(get_(p.r, p.col, "zdjęcie (plik)"));
  if (!id) return { ok: true, data: "" };
  const b = DriveApp.getFileById(id).getBlob();
  return { ok: true, mime: b.getContentType(), data: Utilities.base64Encode(b.getBytes()) };
}

/* ───────────── lista jadących dla organizatorów ─────────────
 * Tylko dla osób z rolą „organizator”. Dane wrażliwe (paszport, data urodzenia,
 * zdrowie, kontakt alarmowy, dane rodzica) tylko dla CONFIG.SENSITIVE_IDS.
 * Nic tu nie blokuje uczestników: to podgląd, czego brakuje.
 */
function apiOrgList_(q) {
  // Pełne dane (wpłaty, PESEL, paszport, zdrowie…) tylko w panelu zarządczym po zalogowaniu kontem Google.
  // W portalu organizator widzi stan formalności i kontakt do osoby (a przy niepełnoletnich do rodzica).
  const full = q._admin === true, decyduje = q._decyduje === true;
  let panel = false;
  if (!full) {
    const p = findByToken_(q.t);
    if (!p) return { ok: false, error: "nieznany link" };
    const me = asText_(get_(p.r, p.col, TECH.id));
    if (!/organizator/.test(String(get_(p.r, p.col, TECH.rola)))) return { ok: false, error: "tylko dla organizatorów" };
    panel = CONFIG.SENSITIVE_IDS.includes(me);
  }
  const d = rows_();
  const ss = SpreadsheetApp.getActive();
  // wpłaty per id
  const paid = {};
  const ws = ss.getSheetByName(CONFIG.SHEET_WPLATY);
  if (ws && ws.getLastRow() > 1) ws.getRange(2, 1, ws.getLastRow() - 1, 4).getValues().forEach((r) => {
    const id = String(r[2]).trim().toUpperCase(); const kw = Number(String(r[3]).replace(/\s/g, "").replace(",", "."));
    if (/^P-\d+$/.test(id) && isFinite(kw)) paid[id] = (paid[id] || 0) + kw;
  });
  const cena = cenaOficjalna_();
  // polisy: grupowa + imienne
  const docs = (() => { const ds = ss.getSheetByName(CONFIG.SHEET_DOKUMENTY); if (!ds || ds.getLastRow() < 2) return []; return ds.getRange(2, 1, ds.getLastRow() - 1, DOC_COLS.length).getValues().filter((r) => /^tak/i.test(String(r[9])) && /polis/i.test(String(r[1]))); })();
  const groupPolicy = docs.some((r) => String(r[0]).trim().toUpperCase() === "WSZYSCY");
  const personalPolicy = new Set(docs.map((r) => String(r[0]).trim().toUpperCase()).filter((x) => /^P-\d+$/.test(x)));
  const list = d.values.map((r) => {
    const rec = record_(r, d.col);
    const id = asText_(get_(r, d.col, TECH.id));
    const minor = minorOf_(rec);
    const b = braki_(rec);
    const pn = passportNote_(rec);
    const sent = get_(r, d.col, TECH.sent), last = get_(r, d.col, TECH.last);
    const fmt = (v) => (isDate_(v) ? Utilities.formatDate(v, "Europe/Warsaw", "yyyy-MM-dd") : asText_(v));
    const o = {
      id, imie: rec.imie, nazwisko: rec.nazwisko, parafia: rec.wspolnota, nr: rec.wspolnota_nr,
      telefon: rec.telefon, email: rec.email, rola: asText_(get_(r, d.col, TECH.rola)),
      naLiscie: jedzie_(r, d.col), status: statusOf_(r, d.col),
      wiek: minor == null ? asText_(get_(r, d.col, TECH.wiek)) || "?" : "", niepelnoletni: minor,
      braki: b.map((x) => x.replace(/ \(.*\)$/, "")), paszportWymiana: !!pn,
      zgody: CONFIG && ["rodo", "zgoda_zdrowie", "zgoda_przekazanie"].filter((k) => rec[k] === true).length,
      linkWyslany: fmt(sent), ostatnieWejscie: fmt(last),
      wplacono: paid[id.toUpperCase()] || 0, cena,
      polisa: personalPolicy.has(id.toUpperCase()) ? "imienna" : groupPolicy ? "grupowa" : "",
      grupa: asText_(get_(r, d.col, TECH.grupa)), opiekunGrupy: asText_(get_(r, d.col, TECH.opiekunGrupy)),
      kwalifikacje: rec.kwalifikacje || "",
    };
    if (!full) {
      delete o.wplacono; delete o.cena;
      if (minor === true) Object.assign(o, { rodzicKto: [rec.opiekun_imie, rec.opiekun_nazwisko].filter(Boolean).join(" "), rodzicTel: rec.opiekun_telefon, rodzicEmail: rec.opiekun_email });
    }
    if (full) Object.assign(o, {
      dataUr: rec.data_ur, paszportNr: rec.paszport_nr, paszportDo: rec.paszport_do,
      pesel: rec.pesel, adres: [rec.adres, rec.kod, rec.miasto].filter(Boolean).join(", "), obywatelstwo: rec.obywatelstwo,
      kontaktAlarmowy: rec.kontakt_alarmowy, zdrowie: rec.dieta,
      rodzic: [rec.opiekun_imie, rec.opiekun_nazwisko, rec.opiekun_telefon, rec.opiekun_email].filter(Boolean).join(", "),
      pliki: ["zdjęcie (plik)", "skan paszportu (plik)", "zgoda rodzica (plik)"].filter((h) => get_(r, d.col, h)).map((h) => h.replace(" (plik)", "")).join(", "),
    });
    return o;
  });
  // Osoby spoza „jedzie” widzą tylko decydujący o liście (w panelu). Pozostali dostają wyłącznie jadących.
  const visible = decyduje ? list : list.filter((x) => x.naLiscie);
  return { ok: true, full, panel, decyduje, statusy: decyduje ? STATUSY : null, settings: full ? settings_() : null, list: visible, kiedy: Utilities.formatDate(new Date(), "Europe/Warsaw", "yyyy-MM-dd HH:mm") };
}


/* ───────────── ustawienia: co widzą uczestnicy ─────────────
 * Zakładka „Ustawienia”: nazwa | wartość. Domyślnie wszystko wyłączone.
 * Przełącza je organizator z pełnym dostępem w portalu (zakładka „Jadący”) albo w arkuszu.
 */
const SETTINGS = {
  pokazWplaty: { label: "Uczestnicy widzą swoje wpłaty", def: false },
  pokazCene: { label: "Uczestnicy widzą oficjalną cenę i ile zostało do zapłaty", def: false },
  cenaOficjalna: { label: "Oficjalna cena na osobę (zł), wpisz dopiero po DECYZJI", def: "" },
};
function settingsSheet_() {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(CONFIG.SHEET_USTAWIENIA);
  if (!sh) {
    sh = ss.insertSheet(CONFIG.SHEET_USTAWIENIA);
    sh.getRange(1, 1, 1, 3).setValues([["klucz", "opis", "wartość"]]).setFontWeight("bold");
    const rows = Object.entries(SETTINGS).map(([k, v]) => [k, v.label, v.def]);
    sh.getRange(2, 1, rows.length, 3).setValues(rows);
    sh.getRange(2, 3, 2, 1).insertCheckboxes();
    sh.setFrozenRows(1);
  }
  return sh;
}
function settings_() {
  const sh = settingsSheet_();
  const out = {}; Object.entries(SETTINGS).forEach(([k, v]) => (out[k] = v.def));
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 3).getValues().forEach((r) => {
    const k = String(r[0]).trim(); if (!(k in SETTINGS)) return;
    const v = r[2];
    out[k] = typeof SETTINGS[k].def === "boolean" ? (v === true || /^(tak|true)$/i.test(String(v).trim())) : String(v == null ? "" : v).trim();
  });
  return out;
}
function setSetting_(k, v) {
  const sh = settingsSheet_();
  const vals = sh.getRange(2, 1, Math.max(1, sh.getLastRow() - 1), 1).getValues();
  const i = vals.findIndex((r) => String(r[0]).trim() === k);
  if (i < 0) sh.appendRow([k, SETTINGS[k].label, v]); else sh.getRange(i + 2, 3).setValue(v);
}
function apiSetSetting_(q) {
  const p = findByToken_(q.t);
  if (!p) return { ok: false, error: "nieznany link" };
  if (!CONFIG.SENSITIVE_IDS.includes(asText_(get_(p.r, p.col, TECH.id)))) return { ok: false, error: "tylko dla osób z pełnym dostępem" };
  if (!(q.key in SETTINGS)) return { ok: false, error: "nieznane ustawienie" };
  const v = typeof SETTINGS[q.key].def === "boolean" ? q.value === true : String(q.value || "").replace(/[^\d.,]/g, "");
  setSetting_(q.key, v);
  return { ok: true, settings: settings_() };
}
function cenaOficjalna_() {
  const n = Number(String(settings_().cenaOficjalna || "").replace(/\s/g, "").replace(",", "."));
  return isFinite(n) && n > 0 ? n : null;
}


/* PESEL: 11 cyfr, suma kontrolna, zgodność z datą urodzenia (jeśli jest). „brak” dla osób bez PESEL. */
function peselCheck_(v) {
  const t = String(v == null ? "" : v).replace(/\s/g, "");
  if (!t) return { val: "" };
  if (/^brak$/i.test(t)) return { val: "brak" };
  if (!/^\d{11}$/.test(t)) return { err: "PESEL musi mieć 11 cyfr. Nie zapisałem go, popraw i zapisz jeszcze raz." };
  const w = [1, 3, 7, 9, 1, 3, 7, 9, 1, 3];
  const sum = w.reduce((a, x, i) => a + x * Number(t[i]), 0);
  if ((10 - (sum % 10)) % 10 !== Number(t[10])) return { err: "Ten PESEL ma błędną cyfrę kontrolną. Sprawdź go jeszcze raz." };
  return { val: t };
}
function peselDate_(t) {
  if (!/^\d{11}$/.test(t)) return "";
  let y = Number(t.slice(0, 2)), m = Number(t.slice(2, 4)); const d = t.slice(4, 6);
  if (m > 80) { y += 1800; m -= 80; } else if (m > 60) { y += 2200; m -= 60; } else if (m > 40) { y += 2100; m -= 40; } else if (m > 20) { y += 2000; m -= 20; } else y += 1900;
  return `${y}-${String(m).padStart(2, "0")}-${d}`;
}


/* ═════════════ PANEL ZARZĄDCZY (logowanie kontem Google) ═════════════
 * Strona admin.html logi się przez „Zaloguj przez Google” i wysyła token tożsamości (ID token).
 * Skrypt sprawdza go u Google (tokeninfo): podpis, odbiorca = nasz klient OAuth, e-mail potwierdzony,
 * a e-mail musi być w CONFIG.ADMINS. Link z maila NIE daje dostępu do panelu.
 * Każde wywołanie zapisuje się w zakładce „Rejestr wglądu”.
 */
function adminAuth_(idt) {
  if (!CONFIG.OAUTH_CLIENT_ID) return { err: "Panel nie jest jeszcze włączony (brak identyfikatora klienta OAuth w CONFIG)." };
  if (!idt || String(idt).length < 100) return { err: "Zaloguj się kontem Google." };
  const key = "idt_" + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(idt))).slice(0, 40);
  const cache = CacheService.getScriptCache();
  const hit = cache.get(key);
  let email = hit;
  if (!email) {
    const res = UrlFetchApp.fetch("https://oauth2.googleapis.com/tokeninfo?id_token=" + encodeURIComponent(idt), { muteHttpExceptions: true });
    if (res.getResponseCode() !== 200) return { err: "Sesja wygasła. Zaloguj się ponownie." };
    const t = JSON.parse(res.getContentText());
    const okIss = t.iss === "accounts.google.com" || t.iss === "https://accounts.google.com";
    if (t.aud !== CONFIG.OAUTH_CLIENT_ID || !okIss || String(t.email_verified) !== "true" || Number(t.exp) * 1000 < Date.now()) return { err: "Nieprawidłowe logowanie." };
    email = String(t.email || "").toLowerCase();
    const ttl = Math.max(60, Math.min(3000, Math.floor(Number(t.exp) - Date.now() / 1000 - 30)));
    cache.put(key, email, ttl);
  }
  const name = admins_()[email];
  if (!name) return { err: `Konto ${email} nie ma dostępu do panelu.` };
  return { email, name, decyduje: deciders_().includes(email) };
}

// Kto decyduje o statusie wyjazdu (jedzie / rezerwa / waha się / rezygnacja) i widzi osoby spoza „jedzie”.
function deciders_() {
  return (PropertiesService.getScriptProperties().getProperty("LISTA_DECYDUJE") || "").split(/[;,\s]+/).map((e) => e.trim().toLowerCase()).filter((e) => /@/.test(e));
}

function admins_() {
  const raw = PropertiesService.getScriptProperties().getProperty("ADMINS") || "";
  const out = {};
  raw.split(/[;\n]+/).forEach((x) => { const m = x.split("="); const e = String(m[0] || "").trim().toLowerCase(); if (/@/.test(e)) out[e] = String(m[1] || e).trim(); });
  return out;
}

function menuAdmins() {
  const ui = SpreadsheetApp.getUi();
  const cur = PropertiesService.getScriptProperties().getProperty("ADMINS") || "";
  const r = ui.prompt("Panel organizatorów: kto ma dostęp",
    "Konta Google z pełnym dostępem, oddzielone średnikiem, w postaci e-mail=imię i nazwisko.\nPrzykład: jan@gmail.com=Jan Kowalski; anna@gmail.com=Anna Nowak\n\nObecnie:\n" + (cur || "(nikt)"), ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const v = r.getResponseText().trim();
  if (!v) { ui.alert("Nic nie zmieniłem (puste pole)."); return; }
  PropertiesService.getScriptProperties().setProperty("ADMINS", v);
  logAccess_("właściciel skryptu", "zmiana listy dostępu do panelu", "", Object.keys(admins_()).join(", "));
  ui.alert("Dostęp do panelu mają teraz:\n" + Object.entries(admins_()).map(([e, n]) => `${n} (${e})`).join("\n"));
  menuDeciders();
}

function menuDeciders() {
  const ui = SpreadsheetApp.getUi();
  const cur = deciders_().join("; ");
  const r = ui.prompt("Kto decyduje o liście jadących",
    "E-maile osób, które ustawiają status (jedzie / lista rezerwowa / waha się / rezygnacja) i widzą osoby spoza „jedzie”. Muszą też mieć dostęp do panelu. Oddziel średnikiem.\n\nObecnie: " + (cur || "(nikt)"), ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const v = r.getResponseText().trim();
  if (!v) { ui.alert("Nic nie zmieniłem (puste pole)."); return; }
  PropertiesService.getScriptProperties().setProperty("LISTA_DECYDUJE", v);
  logAccess_("właściciel skryptu", "zmiana: kto decyduje o liście", "", deciders_().join(", "));
  ui.alert("O liście decydują: " + deciders_().join(", "));
}

function logAccess_(who, action, id, extra) {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(CONFIG.SHEET_REJESTR);
  if (!sh) { sh = ss.insertSheet(CONFIG.SHEET_REJESTR); sh.appendRow(["kiedy", "kto", "czynność", "id osoby", "szczegóły"]); sh.getRange(1, 1, 1, 5).setFontWeight("bold"); sh.setFrozenRows(1); }
  sh.appendRow([new Date(), who, action, id || "", extra || ""]);
}

function rowById_(id) {
  const d = rows_();
  const i = d.values.findIndex((r) => asText_(get_(r, d.col, TECH.id)) === String(id));
  return i < 0 ? null : { ...d, i, row: i + 2, r: d.values[i] };
}

const ADMIN_LOG = { kartyBulk: "karty uczestników (zbiorczo)", kartaDane: "karta uczestnika (podgląd)", status: "status wyjazdu", settings: "ustawienia: odczyt", setSetting: "ustawienia: zmiana", list: "lista", person: "wgląd w dane", save: "zmiana danych", file: "pobranie pliku", karta: "karta PDF", link: "wysłanie linku", newcode: "nowy kod", remind: "przypomnienie o brakach", export: "eksport" };

function apiAdmin_(q) {
  const a = adminAuth_(q.idt);
  if (a.err) return { ok: false, error: a.err, auth: false };
  const op = String(q.op || "");
  const res = adminOp_(op, q, a);
  if (op !== "me") logAccess_(a.name, ADMIN_LOG[op] || op, q.id, op === "export" ? q.kind : op === "kartyBulk" ? `${(q.ids || []).length} osób` : op === "setSetting" ? `${q.key}=${q.value}` : op === "status" ? String(q.value || "do ustalenia") : op === "save" ? Object.keys(q.data || {}).join(", ") : op === "file" ? q.key : "");
  return res;
}

function adminOp_(op, q, a) {
  if (op === "me") return { ok: true, me: a };
  if (op === "status") {
    if (!a.decyduje) return { ok: false, error: "Status wyjazdu ustawiają tylko osoby decydujące o liście." };
    const v = String(q.value || "").trim().toLowerCase();
    if (v && !STATUSY.includes(v)) return { ok: false, error: "nieznany status" };
    const p = rowById_(q.id); if (!p) return { ok: false, error: "nie ma takiej osoby" };
    const old = statusOf_(p.r, p.col);
    if (old === v) return { ok: true, status: v };
    p.sh.getRange(p.row, p.col[TECH.naLiscie] + 1).setValue(v);
    const stamp = Utilities.formatDate(new Date(), "Europe/Warsaw", "yyyy-MM-dd HH:mm");
    const prev = String(get_(p.r, p.col, TECH.changes) || "");
    p.sh.getRange(p.row, p.col[TECH.changes] + 1).setValue((`${stamp} [${a.name}]: status wyjazdu ${old || "do ustalenia"} → ${v || "do ustalenia"}` + (prev ? "\n" + prev : "")).slice(0, 4000));
    return { ok: true, status: v };
  }
  if (op === "list") {
    // ta sama lista co w portalu, z pełnym zakresem danych
    return adminList_(a);
  }
  if (op === "person") {
    const p = rowById_(q.id); if (!p) return { ok: false, error: "nie ma takiej osoby" };
    if (!a.decyduje && !jedzie_(p.r, p.col)) return { ok: false, error: "Tę osobę widzą tylko decydujący o liście." };
    const rec = record_(p.r, p.col);
    const files = {};
    FIELDS.filter((f) => f.type === "file").forEach((f) => (files[f.key] = !!fileIdOf_(get_(p.r, p.col, f.header))));
    FIELDS.filter((f) => f.type === "file").forEach((f) => (rec[f.key] = files[f.key] ? "wgrany" : ""));
    return {
      ok: true, id: q.id, data: rec, fields: publicFields_(), zgody: zgodyInfo_(p.r, p.col), braki: braki_(record_(p.r, p.col)), minor: minorOf_(record_(p.r, p.col)),
      tech: {
        rola: asText_(get_(p.r, p.col, TECH.rola)), status: statusOf_(p.r, p.col), grupa: asText_(get_(p.r, p.col, TECH.grupa)),
        opiekunGrupy: asText_(get_(p.r, p.col, TECH.opiekunGrupy)), linkWyslany: asText_(get_(p.r, p.col, TECH.sent)), ostatnie: asText_(get_(p.r, p.col, TECH.last)),
        zmiany: asText_(get_(p.r, p.col, TECH.changes)), zgodaPlik: asText_(get_(p.r, p.col, TECH.zgodaPlik)), parent: parentState_(p),
      },
    };
  }
  if (op === "save") {
    const p = rowById_(q.id); if (!p) return { ok: false, error: "nie ma takiej osoby" };
    let t = String(get_(p.r, p.col, TECH.token) || "");
    if (t.length < 20) { t = newToken_(); p.sh.getRange(p.row, p.col[TECH.token] + 1).setValue(t); }
    const data = {};
    Object.entries(q.data || {}).forEach(([k, v]) => { const f = FIELDS.find((x) => x.key === k); if (f && f.type !== "check" && f.type !== "file") data[k] = v; }); // zgód nie zaznacza się za kogoś
    return apiSave_({ t, data, _actor: a.name });
  }
  if (op === "file") {
    const p = rowById_(q.id); if (!p) return { ok: false, error: "nie ma takiej osoby" };
    const f = FIELDS.find((x) => x.key === q.key && x.type === "file"); if (!f) return { ok: false, error: "nieznany plik" };
    const fid = fileIdOf_(get_(p.r, p.col, f.header)); if (!fid) return { ok: false, error: "brak pliku" };
    const b = DriveApp.getFileById(fid).getBlob();
    return { ok: true, name: b.getName(), mime: b.getContentType(), data: Utilities.base64Encode(b.getBytes()) };
  }
  if (op === "kartyBulk") {
    const ids = (q.ids || []).map(String).slice(0, 150);
    ROWS_MEMO = rows_();
    try {
      const out = [];
      ids.forEach((id) => {
        const i = ROWS_MEMO.values.findIndex((r) => asText_(get_(r, ROWS_MEMO.col, TECH.id)) === id);
        if (i < 0) return;
        const r = ROWS_MEMO.values[i];
        if (!a.decyduje && !jedzie_(r, ROWS_MEMO.col)) return;
        out.push(kartaDane_({ ...ROWS_MEMO, i, row: i + 2, r }));
      });
      return { ok: true, karty: out };
    } finally { ROWS_MEMO = null; }
  }
  if (op === "kartaDane") {
    const p = rowById_(q.id); if (!p) return { ok: false, error: "nie ma takiej osoby" };
    return kartaDane_(p);
  }
  if (op === "karta") {
    const p = rowById_(q.id); if (!p) return { ok: false, error: "nie ma takiej osoby" };
    const pdf = kartaPdf_(p.r, p.col, p.row);
    return { ok: true, name: pdf.getName(), data: Utilities.base64Encode(pdf.getBytes()) };
  }
  if (op === "link" || op === "newcode" || op === "remind") {
    const d = rows_(); const i = d.values.findIndex((r) => asText_(get_(r, d.col, TECH.id)) === String(q.id));
    if (i < 0) return { ok: false, error: "nie ma takiej osoby" };
    if (op === "newcode") { d.sh.getRange(i + 2, d.col[TECH.token] + 1).setValue(newToken_()); d.sh.getRange(i + 2, d.col[TECH.sent] + 1).setValue(""); return { ok: true, info: "Nowy kod nadany, stary link przestał działać. Wyślij teraz link." }; }
    if (MailApp.getRemainingDailyQuota() < 1) return { ok: false, error: "Dzisiejszy limit maili się wyczerpał." };
    if (op === "link") { const r = sendRow_(d, i); return r === "ok" ? { ok: true, info: "Link wysłany." } : { ok: false, error: r }; }
    const r = d.values[i]; const email = normEmail_(get_(r, d.col, "email")); if (!email) return { ok: false, error: "brak maila" };
    const b = braki_(record_(r, d.col));
    if (!b.length) return { ok: false, error: "Ta osoba ma komplet." };
    let token = String(get_(r, d.col, TECH.token) || ""); if (token.length < 20) { token = newToken_(); d.sh.getRange(i + 2, d.col[TECH.token] + 1).setValue(token); }
    const url = CONFIG.PORTAL_URL + "#t=" + token;
    const imie = asText_(get_(r, d.col, "imię"));
    const text = `Cześć ${imie},\n\nw portalu pielgrzymki ŚDM 2027 brakuje jeszcze:\n- ${b.join("\n- ")}\n\nUzupełnisz to tutaj: ${url}\n\nDzięki!\nOrganizatorzy`;
    const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#101929;max-width:560px"><p>Cześć ${imie},</p><p>w portalu pielgrzymki ŚDM 2027 brakuje jeszcze:</p><ul>${b.map((x) => `<li>${x}</li>`).join("")}</ul><p style="margin:22px 0"><a href="${url}" style="background:#101929;color:#fff8ea;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:bold">Uzupełnij w portalu</a></p><p>Dzięki!<br>Organizatorzy</p></div>`;
    const opt = { htmlBody: html, name: CONFIG.FROM_NAME }; if (CONFIG.REPLY_TO) opt.replyTo = CONFIG.REPLY_TO;
    MailApp.sendEmail(email, `Pielgrzymka ŚDM 2027: brakuje ${b.length} ${b.length === 1 ? "rzeczy" : "rzeczy"}`, text, opt);
    return { ok: true, info: `Przypomnienie wysłane (${b.length} braków).` };
  }
  if (op === "export") return adminExport_(q.kind);
  if (op === "settings") return { ok: true, settings: settings_() };
  if (op === "setSetting") {
    if (!(q.key in SETTINGS)) return { ok: false, error: "nieznane ustawienie" };
    const v = typeof SETTINGS[q.key].def === "boolean" ? q.value === true : String(q.value || "").replace(/[^\d.,]/g, "");
    setSetting_(q.key, v);
    return { ok: true, settings: settings_() };
  }
  return { ok: false, error: "nieznana czynność" };
}

function adminList_(a) {
  const res = apiOrgList_({ _admin: true, _decyduje: a.decyduje });
  res.full = true;
  return res;
}

function csv_(rows) {
  return rows.map((r) => r.map((v) => { const s = String(v == null ? "" : v); return /[";\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(";")).join("\n");
}

function adminExport_(kind) {
  const d = rows_();
  const recs = d.values.map((r) => ({ r, rec: record_(r, d.col) })).filter((x) => jedzie_(x.r, d.col) && asText_(get_(x.r, d.col, TECH.id)));
  const id = (x) => asText_(get_(x.r, d.col, TECH.id));
  const imiona = (x) => [x.rec.imie, x.rec.drugie_imie].filter(Boolean).join(" ");
  let head, rows, name;
  if (kind === "lot") {
    name = "lista-lot"; head = ["id", "nazwisko", "imiona (jak w paszporcie)", "data urodzenia", "obywatelstwo", "numer paszportu", "paszport ważny do", "niepełnoletni"];
    rows = recs.map((x) => [id(x), x.rec.nazwisko, imiona(x), x.rec.data_ur, x.rec.obywatelstwo, x.rec.paszport_nr, x.rec.paszport_do, minorOf_(x.rec) ? "TAK" : "NIE"]);
  } else if (kind === "ubezp") {
    name = "lista-ubezpieczenie"; head = ["id", "nazwisko", "imiona", "data urodzenia", "PESEL", "adres", "kod pocztowy", "miejscowość", "obywatelstwo"];
    rows = recs.map((x) => [id(x), x.rec.nazwisko, imiona(x), x.rec.data_ur, x.rec.pesel, x.rec.adres, x.rec.kod, x.rec.miasto, x.rec.obywatelstwo]);
  } else if (kind === "alarm") {
    name = "lista-alarmowa"; head = ["id", "imię i nazwisko", "telefon", "kontakt alarmowy w Polsce", "zdrowie, alergie, dieta, leki", "rodzic: telefon", "grupa", "opiekun grupy"];
    rows = recs.map((x) => [id(x), `${x.rec.imie} ${x.rec.nazwisko}`, x.rec.telefon, x.rec.kontakt_alarmowy, x.rec.dieta, x.rec.opiekun_telefon, asText_(get_(x.r, d.col, TECH.grupa)), asText_(get_(x.r, d.col, TECH.opiekunGrupy))]);
  } else if (kind === "pokoje") {
    name = "lista-pokoje"; head = ["grupa", "opiekun grupy", "pokój / uwagi", "id", "imię i nazwisko", "niepełnoletni", "dieta"];
    rows = recs.map((x) => [asText_(get_(x.r, d.col, TECH.grupa)), asText_(get_(x.r, d.col, TECH.opiekunGrupy)), asText_(get_(x.r, d.col, TECH.pokoj)), id(x), `${x.rec.imie} ${x.rec.nazwisko}`, minorOf_(x.rec) ? "TAK" : "NIE", x.rec.dieta]).sort((a, b) => (!a[0]) - (!b[0]) || String(a[0]).localeCompare(String(b[0]), "pl") || String(a[4]).localeCompare(String(b[4]), "pl"));
  } else if (kind === "braki") {
    name = "lista-braki"; head = ["id", "imię i nazwisko", "e-mail", "telefon", "liczba braków", "braki"];
    rows = recs.map((x) => { const b = braki_(x.rec); return [id(x), `${x.rec.imie} ${x.rec.nazwisko}`, x.rec.email, x.rec.telefon, b.length, b.join("; ")]; }).filter((r) => r[4] > 0);
  } else return { ok: false, error: "nieznany eksport" };
  const bom = "﻿";
  return { ok: true, name: `${name}-${Utilities.formatDate(new Date(), "Europe/Warsaw", "yyyy-MM-dd")}.csv`, mime: "text/csv", data: Utilities.base64Encode(Utilities.newBlob(bom + csv_([head, ...rows])).getBytes()) };
}


/* ═════════════ ŚPIEWANKI: parafie wspólne z arkuszem zbiórki (strona organizatorów) ═════════════
 * Dane leżą w arkuszu „ŚDM 2027 — Zbiórka”, który obsługuje Zapis.gs (strona organizatorów).
 * Ten skrypt czyta i zapisuje tylko: zakładkę Parafie (status + kto się kontaktuje) i Wydarzenia (proponowane terminy).
 * Jadący nie widzą kwot, tacy, darczyńców ani obecności. Identyfikator arkusza: właściwość ZBIORKA_ID (menu).
 */
const SPIEW_RODZAJE = {
  dzwonie: "skontaktuję się",
  znam: "znam ich (proboszcza, wspólnotę)",
  przekaze: "mam kontakt, mogę przekazać",
};
const SPIEW_STATUSY = ["kandydat", "do zapytania", "zapytana", "zgoda", "odmowa", "po wydarzeniu"];
const SPIEW_TYPY = ["Msza ze śpiewem", "Koncert", "Świadectwo", "Wystawa AR (Kolbe)", "Wyjazd (inna diecezja)"];
const SPIEW_PAR_COLS = ["ID", "Nazwa", "Miejscowość", "Diecezja", "Status", "Wspólnoty neokatechumenalne", "Zgłoszenia jadących", "Kto się kontaktuje", "Zmieniono"];

// Te same zakładki i kolumny co w Zapis.gs (ZB_COLS), żeby strona organizatorów mogła później używać tego samego arkusza
// (w projekcie Zapis.gs: właściwość ZBIORKA_ID = identyfikator tego arkusza).
const ZB_COLS_P = {
  "Osoby": ["ID", "Imię i nazwisko", "Jedzie do Seulu", "Śpiewa", "ID uczestnika", "Uwagi", "Zmieniono"],
  "Wydarzenia": ["ID", "Data", "Godzina", "Parafia ID", "Parafia", "Miejscowość", "Diecezja", "Typ", "Status", "Pomocnicy", "Pomoc z parafii",
    "Notatka dla jadących", "Uwagi", "Obecni", "Kwota", "Podział", "Zmieniono", "Osób na Mszy"],
  "Parafie": ["ID", "Nazwa", "Miejscowość", "Dekanat", "Diecezja", "Adres", "Telefon", "E-mail", "WWW", "Msze niedzielne",
    "Wspólnoty neokatechumenalne", "Status", "Kontakt", "Uwagi", "Źródło", "Zmieniono", "Ranking", "Uzasadnienie", "Zgłoszenia jadących", "Kto się kontaktuje"],
  "Darczyńcy": ["ID", "Nazwa", "Typ", "Kontakt", "Prowadzi", "Etap", "Potencjał", "Następny krok", "Termin", "Uwagi", "Zmieniono"],
  "Datki": ["ID", "Data", "Darczyńca ID", "Darczyńca", "Kwota", "Status", "Przeznaczenie", "Odbiorcy", "Uwagi", "Zmieniono"],
  "Kontakty": ["ID", "Rodzaj", "Nazwa", "Status", "Kto", "Notatka", "Zmieniono"],
};
// Arkusz zbiórki: podłączony z menu albo, jeśli go nie ma, zakładany automatycznie przy pierwszym użyciu Śpiewanek.
function zbSs_() {
  const pr = PropertiesService.getScriptProperties();
  const id = pr.getProperty("ZBIORKA_ID");
  if (id) { try { return SpreadsheetApp.openById(id); } catch (_) { /* zakładamy nowy niżej */ } }
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const again = pr.getProperty("ZBIORKA_ID");
    if (again && again !== id) { try { return SpreadsheetApp.openById(again); } catch (_) {} }
    const ss = SpreadsheetApp.create("ŚDM 2027 — Zbiórka (dane osobowe, NIE udostępniać)");
    Object.keys(ZB_COLS_P).forEach((name) => {
      const sh = ss.insertSheet(name);
      sh.getRange("A:Z").setNumberFormat("@");
      sh.getRange(1, 1, 1, ZB_COLS_P[name].length).setValues([ZB_COLS_P[name]]).setFontWeight("bold");
      sh.setFrozenRows(1);
    });
    const def = ss.getSheetByName("Arkusz1") || ss.getSheetByName("Sheet1");
    if (def) ss.deleteSheet(def);
    try { DriveApp.getFolderById("1jTALr6IGrv8o9KByTqQB5LvYFYYicMkz").addFile(DriveApp.getFileById(ss.getId())); DriveApp.getRootFolder().removeFile(DriveApp.getFileById(ss.getId())); } catch (_) {}
    pr.setProperty("ZBIORKA_ID", ss.getId());
    return ss;
  } finally { lock.releaseLock(); }
}
function zbTab_(ss, name, need) {
  const sh = ss.getSheetByName(name);
  if (!sh) return null;
  let heads = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getDisplayValues()[0].map((x) => String(x).trim());
  (need || []).forEach((c) => { if (!heads.includes(c)) { sh.getRange(1, heads.length + 1).setValue(c).setFontWeight("bold"); heads.push(c); } });
  const n = sh.getLastRow() - 1;
  const values = n > 0 ? sh.getRange(2, 1, n, heads.length).getDisplayValues() : [];
  return { sh, heads, values, c: (k) => heads.indexOf(k) };
}
function spiewEntries_(raw) { try { const a = JSON.parse(String(raw || "[]")); return Array.isArray(a) ? a : []; } catch (_) { return []; } }
function spiewShort_(full) { const p = String(full || "").trim().split(/\s+/); return p.length > 1 ? `${p[0]} ${p[p.length - 1].charAt(0)}.` : p[0] || ""; }
function spiewSummary_(list) {
  return list.map((e) => `${e.kto}: ${SPIEW_RODZAJE[e.rodzaj] || e.rodzaj}${e.notatka ? " (" + e.notatka + ")" : ""}, ${String(e.kiedy || "").slice(0, 10)}`).join("; ");
}
function spiewMe_(q) {
  const p = findByToken_(q.t);
  if (!p) return null;
  const id = asText_(get_(p.r, p.col, TECH.id));
  if (!jedzie_(p.r, p.col)) return { err: "Śpiewanki są dla osób ze statusem „jedzie”." };
  return { p, id, kto: `${asText_(get_(p.r, p.col, "imię"))} ${asText_(get_(p.r, p.col, "nazwisko"))}`.trim() };
}

function apiSpiew_(q) {
  const me = spiewMe_(q);
  if (!me) return { ok: false, error: "nieznany link" };
  if (me.err) return { ok: false, error: me.err };
  const ss = zbSs_();
  if (!ss) return { ok: true, off: true, rodzaje: SPIEW_RODZAJE, typy: SPIEW_TYPY };
  const P = zbTab_(ss, "Parafie", []), W = zbTab_(ss, "Wydarzenia", []);
  const parafie = {};
  if (P) P.values.forEach((r) => {
    const id = String(r[P.c("ID")] || "").trim(); if (!id) return;
    const zgl = spiewEntries_(P.c("Zgłoszenia jadących") >= 0 ? r[P.c("Zgłoszenia jadących")] : "");
    parafie[id] = {
      status: r[P.c("Status")] || "", ndn: P.c("Wspólnoty neokatechumenalne") >= 0 ? r[P.c("Wspólnoty neokatechumenalne")] : "",
      nazwa: r[P.c("Nazwa")] || "", miejscowosc: P.c("Miejscowość") >= 0 ? r[P.c("Miejscowość")] : "",
      zgl: zgl.map((e) => ({ kto: e.id === me.id ? "Ty" : spiewShort_(e.kto), rodzaj: e.rodzaj, notatka: e.notatka || "", kiedy: String(e.kiedy || "").slice(0, 10), ja: e.id === me.id })),
    };
  });
  const wyd = W ? W.values.filter((r) => r[W.c("Status")] !== "odwołane" && r[W.c("Data")]).map((r) => ({
    data: normDate_(r[W.c("Data")]), godzina: r[W.c("Godzina")] || "", parafiaId: r[W.c("Parafia ID")] || "", parafia: r[W.c("Parafia")] || "",
    miejscowosc: r[W.c("Miejscowość")] || "", typ: r[W.c("Typ")] || "", status: r[W.c("Status")] || "", notatka: W.c("Notatka dla jadących") >= 0 ? r[W.c("Notatka dla jadących")] || "" : "",
  })).sort((a, b) => String(a.data).localeCompare(String(b.data))) : [];
  return { ok: true, me: { id: me.id, kto: me.kto }, parafie, wydarzenia: wyd, rodzaje: SPIEW_RODZAJE, typy: SPIEW_TYPY };
}

function spiewWrite_(q, fn) {
  const me = spiewMe_(q);
  if (!me) return { ok: false, error: "nieznany link" };
  if (me.err) return { ok: false, error: me.err };
  const ss = zbSs_();
  if (!ss) return { ok: false, error: "Nie mogę otworzyć arkusza śpiewanek. Napisz do organizatorów." };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return { ok: false, error: "Ktoś właśnie zapisuje. Spróbuj za chwilę." };
  try { return fn(me, ss); } finally { lock.releaseLock(); }
}
function spiewParRow_(P, q) {
  const id = String(q.id || "").trim().slice(0, 120);
  if (!id) return -1;
  let i = P.values.findIndex((r) => String(r[P.c("ID")]).trim() === id);
  if (i >= 0) return i + 2;
  // parafia z bazy (data/parafie.json), której jeszcze nie ma w arkuszu: dopisujemy wiersz nakładki
  const row = P.heads.map(() => "");
  const set = (k, v) => { if (P.c(k) >= 0) row[P.c(k)] = String(v || "").slice(0, 200); };
  set("ID", id); set("Nazwa", q.nazwa); set("Miejscowość", q.miejscowosc); set("Diecezja", q.diecezja); set("Status", "kandydat"); set("Źródło", "baza parafii");
  P.sh.appendRow(row);
  P.values.push(row);
  return P.sh.getLastRow();
}

function apiSpiewZglos_(q) {
  const rodzaj = String(q.rodzaj || "");
  if (!SPIEW_RODZAJE[rodzaj]) return { ok: false, error: "nieznany rodzaj" };
  return spiewWrite_(q, (me, ss) => {
    const P = zbTab_(ss, "Parafie", SPIEW_PAR_COLS);
    if (!P) return { ok: false, error: "brak zakładki Parafie w arkuszu zbiórki" };
    const row = spiewParRow_(P, q);
    if (row < 0) return { ok: false, error: "brak parafii" };
    const cur = P.sh.getRange(row, 1, 1, P.heads.length).getDisplayValues()[0];
    const list = spiewEntries_(cur[P.c("Zgłoszenia jadących")]).filter((e) => e.id !== me.id);
    const kiedy = Utilities.formatDate(new Date(), "Europe/Warsaw", "yyyy-MM-dd HH:mm");
    list.push({ id: me.id, kto: me.kto, rodzaj, notatka: String(q.notatka || "").trim().slice(0, 300), kiedy });
    P.sh.getRange(row, P.c("Zgłoszenia jadących") + 1).setValue(JSON.stringify(list));
    P.sh.getRange(row, P.c("Kto się kontaktuje") + 1).setValue(spiewSummary_(list));
    if (rodzaj === "dzwonie" && (!cur[P.c("Status")] || cur[P.c("Status")] === "kandydat")) P.sh.getRange(row, P.c("Status") + 1).setValue("do zapytania");
    P.sh.getRange(row, P.c("Zmieniono") + 1).setValue(`${kiedy} (portal: ${me.kto})`);
    return { ok: true };
  });
}

function apiSpiewWypisz_(q) {
  return spiewWrite_(q, (me, ss) => {
    const P = zbTab_(ss, "Parafie", SPIEW_PAR_COLS);
    const i = P ? P.values.findIndex((r) => String(r[P.c("ID")]).trim() === String(q.id || "").trim()) : -1;
    if (i < 0) return { ok: true };
    const row = i + 2;
    const list = spiewEntries_(P.values[i][P.c("Zgłoszenia jadących")]).filter((e) => e.id !== me.id);
    P.sh.getRange(row, P.c("Zgłoszenia jadących") + 1).setValue(list.length ? JSON.stringify(list) : "");
    P.sh.getRange(row, P.c("Kto się kontaktuje") + 1).setValue(spiewSummary_(list));
    P.sh.getRange(row, P.c("Zmieniono") + 1).setValue(`${Utilities.formatDate(new Date(), "Europe/Warsaw", "yyyy-MM-dd HH:mm")} (portal: ${me.kto} wypisał(a) się)`);
    return { ok: true };
  });
}

function apiSpiewPlan_(q) {
  const data = normDate_(q.data);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return { ok: false, error: "Podaj datę." };
  if (data < Utilities.formatDate(new Date(), "Europe/Warsaw", "yyyy-MM-dd")) return { ok: false, error: "Ta data już minęła." };
  const godzina = String(q.godzina || "").replace(/[^\d:.]/g, "").slice(0, 5);
  const typ = SPIEW_TYPY.includes(q.typ) ? q.typ : SPIEW_TYPY[0];
  return spiewWrite_(q, (me, ss) => {
    const W = zbTab_(ss, "Wydarzenia", []);
    if (!W) return { ok: false, error: "brak zakładki Wydarzenia w arkuszu zbiórki" };
    const kiedy = Utilities.formatDate(new Date(), "Europe/Warsaw", "yyyy-MM-dd HH:mm");
    const row = W.heads.map(() => "");
    const set = (k, v) => { if (W.c(k) >= 0) row[W.c(k)] = String(v == null ? "" : v).slice(0, 300); };
    set("ID", "W-" + Date.now().toString(36) + Math.floor(Math.random() * 46656).toString(36));
    set("Data", data); set("Godzina", godzina); set("Parafia ID", q.id); set("Parafia", q.nazwa); set("Miejscowość", q.miejscowosc);
    set("Diecezja", q.diecezja || "warszawska"); set("Typ", typ); set("Status", "planowane");
    set("Uwagi", `Propozycja z portalu: ${me.kto} (${me.id})${q.notatka ? ". " + String(q.notatka).trim() : ""}`);
    set("Zmieniono", `${kiedy} (portal: ${me.kto})`);
    W.sh.getRange(W.sh.getLastRow() + 1, 1, 1, row.length).setNumberFormat("@").setValues([row]);
    return { ok: true };
  });
}

function menuZbiorka() {
  const ui = SpreadsheetApp.getUi();
  const cur = PropertiesService.getScriptProperties().getProperty("ZBIORKA_ID") || "";
  const r = ui.prompt("Śpiewanki: arkusz zbiórki",
    "Wklej adres (albo sam identyfikator) arkusza „ŚDM 2027 — Zbiórka”, z którego korzysta strona organizatorów (zakładka Śpiew i parafie).\n\nObecnie: " + (cur || "(niepodłączony)"), ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const t = r.getResponseText().trim(), m = t.match(/\/d\/([a-zA-Z0-9_-]{20,})/), id = m ? m[1] : t;
  let ss;
  try { ss = SpreadsheetApp.openById(id); } catch (e) { ui.alert("Nie mogę otworzyć tego arkusza: " + e.message); return; }
  if (!ss.getSheetByName("Parafie") || !ss.getSheetByName("Wydarzenia")) { ui.alert("W tym arkuszu nie ma zakładek Parafie i Wydarzenia. To na pewno arkusz zbiórki?"); return; }
  PropertiesService.getScriptProperties().setProperty("ZBIORKA_ID", id);
  zbTab_(ss, "Parafie", SPIEW_PAR_COLS);
  ui.alert("Podłączone: " + ss.getName() + "\nJadący widzą teraz w portalu zakładkę Śpiewanki.");
}
