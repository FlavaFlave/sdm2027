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
  FOLDER_NAME: "ŚDM 2027 · portal · pliki (PRYWATNE)",
  PORTAL_URL: "https://flavaflave.github.io/sdm2027/portal.html",
  FROM_NAME: "Pielgrzymka ŚDM 2027",
  REPLY_TO: "", // np. oficjalny adres pielgrzymki; puste = Twój adres
  TRIP_START: "2027-08-01", // do wyliczenia, kto jest niepełnoletni w dniu wylotu
  MAX_FILE_MB: 6,
  LINK_COOLDOWN_MIN: 5,
};

// Pola uczestnika. header = nagłówek kolumny w arkuszu (dokładnie).
// req: "all" wymagane od wszystkich, "minor" tylko od niepełnoletnich, "" opcjonalne.
const FIELDS = [
  { key: "imie", header: "imię", label: "Imię", edit: true, req: "all", group: "dane" },
  { key: "nazwisko", header: "nazwisko", label: "Nazwisko", edit: true, req: "all", group: "dane" },
  { key: "email", header: "email", label: "E-mail", edit: true, req: "all", group: "dane" },
  { key: "telefon", header: "telefon", label: "Telefon", edit: true, req: "all", group: "dane" },
  { key: "wspolnota", header: "wspólnota/miasto", label: "Wspólnota / parafia / miasto", edit: true, req: "all", group: "dane" },
  { key: "data_ur", header: "data urodzenia", label: "Data urodzenia", edit: true, req: "all", group: "dane", type: "date" },
  { key: "paszport_nazwisko", header: "imię i nazwisko jak w paszporcie", label: "Imię i nazwisko dokładnie jak w paszporcie", edit: true, req: "all", group: "paszport" },
  { key: "paszport_nr", header: "numer paszportu", label: "Numer paszportu", edit: true, req: "all", group: "paszport" },
  { key: "paszport_do", header: "paszport ważny do", label: "Paszport ważny do", edit: true, req: "all", group: "paszport", type: "date" },
  { key: "kontakt_alarmowy", header: "kontakt alarmowy", label: "Kontakt alarmowy w Polsce (imię, telefon)", edit: true, req: "all", group: "bezp" },
  { key: "opiekun", header: "opiekun", label: "Rodzic lub opiekun prawny (imię, nazwisko, telefon, e-mail)", edit: true, req: "minor", group: "bezp" },
  { key: "dieta", header: "uwagi zdrowotne/dieta", label: "Zdrowie, alergie, dieta, stałe leki (wpisz „brak”, jeśli nic)", edit: true, req: "all", group: "bezp", type: "textarea" },
  { key: "koszulka", header: "rozmiar koszulki", label: "Rozmiar koszulki / bluzy", edit: true, req: "all", group: "inne", type: "select", options: ["XS", "S", "M", "L", "XL", "XXL", "3XL"] },
  { key: "rodo", header: "zgoda RODO", label: "Przeczytałem/am informację o danych osobowych i zgadzam się na przetwarzanie moich danych w celu organizacji pielgrzymki ŚDM 2027", edit: true, req: "all", group: "zgody", type: "check" },
  { key: "zgoda_zdrowie", header: "zgoda zdrowie", label: "Zgadzam się na przetwarzanie informacji o moim zdrowiu, alergiach, lekach i diecie oraz na przekazanie ich, w niezbędnym zakresie, hotelom, przewoźnikom i służbom medycznym, także w Japonii i Korei", edit: true, req: "all", group: "zgody", type: "check" },
  { key: "zgoda_przekazanie", header: "zgoda przekazanie", label: "Zgadzam się na przekazanie moich danych liniom lotniczym, hotelom, przewoźnikom, przewodnikom i ubezpieczycielowi, także w Japonii i Korei Południowej", edit: true, req: "all", group: "zgody", type: "check" },
  // Pliki (wartość w arkuszu = link do pliku na Dysku)
  { key: "f_zdjecie", header: "zdjęcie (plik)", label: "Zdjęcie twarzy (jak do dokumentu, jasne tło)", edit: true, req: "all", group: "pliki", type: "file", accept: "image/*" },
  { key: "f_paszport", header: "skan paszportu (plik)", label: "Zdjęcie lub skan strony paszportu ze zdjęciem", edit: true, req: "all", group: "pliki", type: "file", accept: "image/*,application/pdf" },
  { key: "f_zgoda", header: "zgoda rodzica (plik)", label: "Podpisana zgoda rodzica na wyjazd", edit: true, req: "minor", group: "pliki", type: "file", accept: "image/*,application/pdf" },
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
};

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
    .addItem("Ujednolić numery telefonów", "menuPhones")
    .addItem("Karta wyjazdowa PDF dla zaznaczonych", "menuKarta")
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

function ensureColumns_(sh) {
  const want = [TECH.id, ...FIELDS.map((f) => f.header), TECH.minor, TECH.wiek, TECH.braki, TECH.token, TECH.sent, TECH.last, TECH.changes];
  let h = headers_(sh);
  if (h.length === 1 && h[0] === "") h = [];
  const missing = want.filter((w) => !h.includes(w));
  const ph = h.indexOf("telefon");
  if (ph >= 0) sh.getRange(2, ph + 1, Math.max(1, sh.getMaxRows() - 1), 1).setNumberFormat("@");
  if (missing.length) {
    sh.getRange(1, h.length + 1, 1, missing.length).setValues([missing]);
    sh.getRange(1, 1, 1, h.length + missing.length).setFontWeight("bold");
    sh.setFrozenRows(1);
  }
  return headers_(sh);
}

function menuPrepare() {
  ensureColumns_(sheet_());
  folder_();
  SpreadsheetApp.getUi().alert("Kolumny są gotowe, folder na pliki też.\nDane osobowe widzisz tylko Ty i osoby, którym udostępnisz arkusz.");
}

/* ───────────── dane ───────────── */

function rows_() {
  const sh = sheet_();
  const h = ensureColumns_(sh);
  const last = sh.getLastRow();
  const values = last > 1 ? sh.getRange(2, 1, last - 1, h.length).getValues() : [];
  const col = {}; h.forEach((name, i) => (col[name] = i));
  return { sh, h, col, values };
}

function get_(r, col, header) { const i = col[header]; return i == null ? "" : r[i]; }

function asText_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, "Europe/Warsaw", "yyyy-MM-dd");
  return v == null ? "" : String(v).trim();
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
  return FIELDS.filter((f) => f.req === "all" || (f.req === "minor" && minor !== false))
    .filter((f) => f.type === "check" ? rec[f.key] !== true : !rec[f.key])
    .map((f) => f.label);
}

function record_(r, col) {
  const rec = {};
  FIELDS.forEach((f) => {
    const v = get_(r, col, f.header);
    rec[f.key] = f.type === "check" ? (v === true || /^TAK/i.test(String(v))) : asText_(v);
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
  const nameKey = (a, b) => (String(a || "").trim() + " " + String(b || "").trim()).toLowerCase().replace(/\s+/g, " ");
  const byName = {};
  d.values.forEach((r, i) => { byName[nameKey(get_(r, d.col, "imię"), get_(r, d.col, "nazwisko"))] = i; });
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
    if (email) row[d.col["email"]] = email;
    if (iT >= 0) row[d.col["telefon"]] = normPhone_(r[iT]);
    if (iP >= 0) row[d.col["wspólnota/miasto"]] = String(r[iP] || "").trim();
    if (wiek) row[d.col[TECH.wiek]] = wiek;
    row[d.col[TECH.token]] = newToken_();
    out.push(row); added++;
    byName[k] = null;
  });
  if (out.length) d.sh.getRange(d.sh.getLastRow() + 1, 1, out.length, d.h.length).setValues(out);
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
  SpreadsheetApp.getUi().alert(`Ujednolicone numery: ${n}. Format: +48 600 100 200.`);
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
  if (silent !== true) SpreadsheetApp.getUi().alert("Braki przeliczone.");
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
  const todo = d.values.map((r, i) => i).filter((i) => !get_(d.values[i], d.col, TECH.sent) && normEmail_(get_(d.values[i], d.col, "email")));
  const quota = MailApp.getRemainingDailyQuota();
  if (!todo.length) { ui.alert("Wszyscy z mailem już dostali link."); return; }
  const ok = ui.alert(`Wyślę ${Math.min(todo.length, quota)} z ${todo.length} maili (dzisiejszy limit konta: ${quota}). Kontynuować?`, ui.ButtonSet.YES_NO);
  if (ok !== ui.Button.YES) return;
  let n = 0;
  for (const i of todo) { if (n >= quota) break; if (sendRow_(d, i) === "ok") n++; }
  ui.alert(`Wysłano: ${n}.${todo.length > n ? " Resztę wyślij jutro tym samym poleceniem." : ""}`);
}

function menuSendSelected() {
  const sh = sheet_(); const sel = sh.getActiveRange(); const d = rows_(); let n = 0;
  for (let row = sel.getRow(); row < sel.getRow() + sel.getNumRows(); row++) {
    if (row < 2) continue; if (sendRow_(d, row - 2) === "ok") n++;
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
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    switch (q.action) {
      case "me": return json_(apiMe_(q));
      case "save": return json_(apiSave_(q));
      case "upload": return json_(apiUpload_(q));
      case "link": return json_(apiLink_(q));
      case "register": return json_(apiRegister_(q));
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
  return FIELDS.map((f) => ({ key: f.key, label: f.label, edit: f.edit, req: f.req, group: f.group, type: f.type || "text", options: f.options || null, accept: f.accept || null }));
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
  return { ok: true, id: asText_(get_(p.r, p.col, TECH.id)), data: rec, fields: publicFields_(), braki: braki_(full), minor: minorOf_(full) };
}

function apiSave_(q) {
  const p = findByToken_(q.t);
  if (!p) return { ok: false, error: "nieznany link" };
  const before = record_(p.r, p.col);
  const changed = [];
  Object.entries(q.data || {}).forEach(([k, v]) => {
    const f = FIELDS.find((x) => x.key === k && x.edit && x.type !== "file");
    if (!f) return;
    // Zgoda zapisuje się z datą: „TAK, 2027-03-01 18:20”.
    if (f.type === "check" && (v === true) === (before[k] === true)) return;
    let val = f.type === "check" ? (v === true ? "TAK, " + Utilities.formatDate(new Date(), "Europe/Warsaw", "yyyy-MM-dd HH:mm") : "") : String(v == null ? "" : v).slice(0, 1000).trim();
    if (f.key === "email") val = normEmail_(val);
    if (f.key === "telefon") val = normPhone_(val);
    if (f.type === "select" && val && !(f.options || []).includes(val)) return;
    const old = f.type === "check" ? (before[k] ? "TAK" : "") : before[k];
    if (String(old) === String(val)) return;
    if (f.key === "telefon") setText_(p.sh, p.row, p.col[f.header], val); else p.sh.getRange(p.row, p.col[f.header] + 1).setValue(val);
    changed.push(f.header);
  });
  if (changed.length) {
    const prev = String(get_(p.r, p.col, TECH.changes) || "");
    const stamp = Utilities.formatDate(new Date(), "Europe/Warsaw", "yyyy-MM-dd HH:mm") + ": " + changed.join(", ");
    p.sh.getRange(p.row, p.col[TECH.changes] + 1).setValue((stamp + (prev ? "\n" + prev : "")).slice(0, 4000));
  }
  const fresh = findByToken_(q.t);
  const rec = record_(fresh.r, fresh.col);
  const b = braki_(rec);
  fresh.sh.getRange(fresh.row, fresh.col[TECH.braki] + 1).setValue(b.length ? b.join("; ") : "komplet");
  const m = minorOf_(rec);
  fresh.sh.getRange(fresh.row, fresh.col[TECH.minor] + 1).setValue(m == null ? "?" : m ? "TAK" : "NIE");
  return { ok: true, changed: changed.length, braki: b, minor: m };
}

function apiUpload_(q) {
  const p = findByToken_(q.t);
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
  const prev = String(get_(p.r, p.col, TECH.changes) || "");
  const stamp = Utilities.formatDate(new Date(), "Europe/Warsaw", "yyyy-MM-dd HH:mm") + ": plik " + f.header;
  p.sh.getRange(p.row, p.col[TECH.changes] + 1).setValue((stamp + (prev ? "\n" + prev : "")).slice(0, 4000));
  const fresh = findByToken_(q.t);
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

function menuKarta() {
  const sh = sheet_(); const sel = sh.getActiveRange(); const d = rows_();
  const out = personFolder_("Karty wyjazdowe");
  let n = 0;
  for (let row = sel.getRow(); row < sel.getRow() + sel.getNumRows(); row++) {
    if (row < 2) continue;
    const r = d.values[row - 2]; if (!r) continue;
    const rec = record_(r, d.col);
    const pid = asText_(get_(r, d.col, TECH.id)) || ("wiersz-" + row);
    const doc = DocumentApp.create(`Karta wyjazdowa ${pid} ${rec.imie} ${rec.nazwisko}`);
    const body = doc.getBody();
    body.appendParagraph("Karta wyjazdowa · Pielgrzymka ŚDM 2027 · Japonia i Korea").setHeading(DocumentApp.ParagraphHeading.HEADING1);
    body.appendParagraph(`${rec.imie} ${rec.nazwisko} (${pid})`).setHeading(DocumentApp.ParagraphHeading.HEADING2);
    const photoUrl = String(get_(r, d.col, "zdjęcie (plik)") || "");
    const m = photoUrl.match(/\/d\/([-\w]+)/);
    if (m) { try { const img = body.appendImage(DriveApp.getFileById(m[1]).getBlob()); const w = 140; img.setHeight(Math.round(img.getHeight() * w / img.getWidth())).setWidth(w); } catch (_) {} }
    const rowsT = FIELDS.filter((f) => f.type !== "file" && f.group !== "zgody").map((f) => [f.label, rec[f.key] === true ? "TAK" : String(rec[f.key] || "")]);
    rowsT.push(["Niepełnoletni w dniu wylotu", ({ true: "TAK", false: "NIE" })[minorOf_(rec)] || "?"]);
    rowsT.push(["Braki", braki_(rec).join("; ") || "komplet"]);
    body.appendTable(rowsT);
    doc.saveAndClose();
    const pdf = DriveApp.getFileById(doc.getId()).getAs("application/pdf");
    out.createFile(pdf).setName(`Karta wyjazdowa ${pid} ${rec.imie} ${rec.nazwisko}.pdf`);
    DriveApp.getFileById(doc.getId()).setTrashed(true);
    n++;
  }
  SpreadsheetApp.getUi().alert(`Gotowe karty: ${n}. Są w folderze „${CONFIG.FOLDER_NAME} / Karty wyjazdowe”.`);
}
