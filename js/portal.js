/**
 * Portal uczestnika: logowanie osobistym linkiem (#t=kod), potwierdzenie danych,
 * braki, wgrywanie plików. Dane trzyma skrypt Portal.gs w arkuszu organizatorów.
 */
import { escapeHtml } from "./util.js";

const KEY = "sdm2027-portal-t";
const app = document.getElementById("pt-app");
const outBtn = document.getElementById("pt-out");
let API = "", ADMIN = "";

// Klauzula informacyjna (art. 8 Dekretu KEP). Ta sama treść co w dokumentacji ochrony danych.
function clauseHtml(minor) {
  return `<details class="pt-clause" open>
    <summary>Informacja o danych osobowych (przeczytaj przed zaznaczeniem)</summary>
    ${minor ? `<p class="pt-minor">Za osobę niepełnoletnią zgody zaznacza rodzic lub opiekun prawny.</p>` : ""}
    <p><b>Kto przetwarza dane.</b> Administrator: ${escapeHtml(ADMIN)}.</p>
    <p><b>Po co.</b> Wyłącznie organizacja pielgrzymki do Japonii i Korei na ŚDM Seul 2027: bilety, noclegi, transport, ubezpieczenie i opieka w czasie wyjazdu.</p>
    <p><b>Na jakiej podstawie.</b> Twoje zgłoszenie i zgody poniżej. Dane o zdrowiu i diecie tylko za Twoją wyraźną zgodą.</p>
    <p><b>Komu je przekażemy.</b> Liniom lotniczym, hotelom, przewoźnikom, przewodnikom, organizatorom ŚDM i ubezpieczycielowi, a w nagłej sytuacji służbom medycznym. Część z nich działa w Japonii i Korei Południowej; dla obu krajów Komisja Europejska uznała, że chronią dane na poziomie porównywalnym z Unią. Dane leżą w usługach Google.</p>
    <p><b>Jak długo.</b> Do 3 miesięcy po powrocie, potem je usuwamy. Dłużej tylko dokumenty, które trzeba przechowywać z mocy prawa.</p>
    <p><b>Twoje prawa.</b> Możesz zobaczyć, poprawić i usunąć swoje dane, ograniczyć ich użycie i w każdej chwili wycofać zgodę. Bez danych kontaktowych i paszportowych nie kupimy biletu. Możesz złożyć skargę do Kościelnego Inspektora Ochrony Danych.</p>
  </details>`;
}

const GROUPS = [
  ["dane", "Twoje dane", "Sprawdź, czy wszystko się zgadza. Jeśli coś jest nie tak, popraw."],
  ["paszport", "Paszport", "Dane muszą być dokładnie takie jak w paszporcie, bo na ich podstawie kupujemy bilety i rezerwujemy noclegi."],
  ["bezp", "Bezpieczeństwo i zdrowie", "Te informacje zobaczą tylko organizatorzy i opiekunowie, żeby móc Ci pomóc."],
  ["inne", "Ubrania pielgrzymki", ""],
  ["pliki", "Pliki", "Zdjęcie możesz zrobić telefonem. Plik zapisze się w prywatnym folderze organizatorów."],
  ["zgody", "Zgoda", ""],
];

async function call(action, body) {
  const r = await fetch(API, { method: "POST", body: JSON.stringify({ action, ...body }) });
  if (!r.ok) throw new Error("serwer odpowiedział " + r.status);
  return r.json();
}

function token() {
  const m = location.hash.match(/t=([A-Za-z0-9]{20,})/);
  if (m) {
    try { localStorage.setItem(KEY, m[1]); } catch (_) {}
    history.replaceState(null, "", location.pathname);  // kod znika z paska adresu
    return m[1];
  }
  try { return localStorage.getItem(KEY) || ""; } catch (_) { return ""; }
}

function logout() {
  try { localStorage.removeItem(KEY); } catch (_) {}
  outBtn.hidden = true;
  renderLogin();
}
outBtn.addEventListener("click", logout);
// link otwarty, gdy portal jest już w tej karcie: zacznij od nowa z nowym kodem
window.addEventListener("hashchange", () => { if (/t=[A-Za-z0-9]{20,}/.test(location.hash)) location.reload(); });

/* ── bez linku: prośba o link i zgłoszenie ── */
function renderLogin(msg) {
  app.innerHTML = `
    <section class="pt-card">
      <p class="kicker">Portal uczestnika</p>
      <h1>Twój osobisty link</h1>
      <p>Do portalu wchodzi się z linku, który dostajesz mailem. Wpisz adres, który podałeś przy zapisie, a wyślemy Ci go jeszcze raz.</p>
      ${msg ? `<p class="pt-msg">${escapeHtml(msg)}</p>` : ""}
      <form id="f-link" class="pt-row">
        <input type="email" name="email" required placeholder="twoj@adres.pl" autocomplete="email" aria-label="E-mail">
        <button class="pg-btn" type="submit">Wyślij mi link</button>
      </form>
      <p class="pt-info" id="link-info" hidden></p>
    </section>
    <details class="pt-card pt-reg">
      <summary>Nie ma mnie na liście albo zmieniłem adres e-mail</summary>
      <form id="f-reg" class="pt-grid">
        <label>Imię<input name="imie" required autocomplete="given-name"></label>
        <label>Nazwisko<input name="nazwisko" required autocomplete="family-name"></label>
        <label>E-mail<input type="email" name="email" required autocomplete="email"></label>
        <label>Telefon<input type="tel" name="telefon" autocomplete="tel"></label>
        <label class="wide">Wspólnota / parafia<input name="wspolnota"></label>
        <label class="wide">Wiadomość dla organizatorów<textarea name="wiadomosc" rows="2" placeholder="np. zapisałem się z innym mailem"></textarea></label>
        <p class="wide"><button class="pg-btn" type="submit">Wyślij zgłoszenie</button></p>
      </form>
      <p class="pt-info" id="reg-info" hidden></p>
    </details>`;
  document.getElementById("f-link").addEventListener("submit", async (e) => {
    e.preventDefault();
    const b = e.target.querySelector("button"); b.disabled = true;
    const info = document.getElementById("link-info");
    try { const r = await call("link", { email: e.target.email.value }); info.textContent = r.info || r.error; }
    catch (_) { info.textContent = "Nie udało się połączyć. Spróbuj za chwilę."; }
    info.hidden = false; b.disabled = false;
  });
  document.getElementById("f-reg").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target, b = f.querySelector("button"); b.disabled = true;
    const info = document.getElementById("reg-info");
    const body = Object.fromEntries(new FormData(f).entries());
    try { const r = await call("register", body); info.textContent = r.ok ? r.info : r.error; if (r.ok) f.reset(); }
    catch (_) { info.textContent = "Nie udało się wysłać. Spróbuj za chwilę."; }
    info.hidden = false; b.disabled = false;
  });
}

/* ── zalogowany ── */
let STATE = null;

function fieldHtml(f, v, minor) {
  const req = f.req === "all" || (f.req === "minor" && minor !== false);
  if (f.req === "minor" && minor === false) return "";
  const star = req ? ` <span class="pt-req" title="wymagane">*</span>` : "";
  const id = "f-" + f.key;
  if (!f.edit) return `<div class="pt-ro"><span>${escapeHtml(f.label)}</span><b>${escapeHtml(v || "jeszcze brak")}</b></div>`;
  if (f.type === "file") {
    return `<div class="pt-file ${v ? "is-done" : ""}">
      <div><b>${escapeHtml(f.label)}${star}</b><span>${v ? "Wgrany. Możesz wgrać nowy, jeśli trzeba." : "Jeszcze nie wgrany."}</span></div>
      <label class="pt-filebtn">${v ? "Wgraj ponownie" : "Wybierz plik"}<input type="file" data-file="${f.key}" accept="${escapeHtml(f.accept || "image/*")}" hidden></label>
      <span class="pt-prog" data-prog="${f.key}"></span>
    </div>`;
  }
  if (f.type === "check") return `${f.key === "rodo" ? clauseHtml(minor) : ""}<label class="pt-check"><input type="checkbox" id="${id}" data-k="${f.key}"${v ? " checked" : ""}> <span>${escapeHtml(f.label)}${star}</span></label>`;
  if (f.type === "textarea") return `<label class="wide"><span>${escapeHtml(f.label)}${star}</span><textarea id="${id}" data-k="${f.key}" rows="3">${escapeHtml(v || "")}</textarea></label>`;
  if (f.type === "select") return `<label><span>${escapeHtml(f.label)}${star}</span><select id="${id}" data-k="${f.key}"><option value="">wybierz</option>${(f.options || []).map((o) => `<option${o === v ? " selected" : ""}>${escapeHtml(o)}</option>`).join("")}</select></label>`;
  const type = f.type === "date" ? "date" : f.key === "email" ? "email" : f.key === "telefon" ? "tel" : "text";
  const wide = /opiekun|kontakt|paszport_nazwisko/.test(f.key) ? " class=\"wide\"" : "";
  return `<label${wide}><span>${escapeHtml(f.label)}${star}</span><input type="${type}" id="${id}" data-k="${f.key}" value="${escapeHtml(v || "")}"></label>`;
}

function render() {
  const { data, fields, braki, minor } = STATE;
  const all = fields.filter((f) => f.req === "all" || (f.req === "minor" && minor !== false));
  const done = all.length - braki.length;
  const pct = Math.round((done / Math.max(1, all.length)) * 100);
  const groups = GROUPS.map(([g, title, lead]) => {
    const fs = fields.filter((f) => f.group === g);
    const inner = fs.map((f) => fieldHtml(f, data[f.key], minor)).join("");
    if (!inner.trim()) return "";
    const missing = fs.filter((f) => braki.includes(f.label)).length;
    return `<section class="pt-card" data-g="${g}">
      <div class="pt-gh"><h2>${escapeHtml(title)}</h2>${missing ? `<span class="pt-badge">brakuje ${missing}</span>` : `<span class="pt-badge ok">gotowe</span>`}</div>
      ${lead ? `<p class="muted">${escapeHtml(lead)}</p>` : ""}
      <div class="pt-grid">${inner}</div>
      ${g !== "pliki" ? `<p class="pt-save"><button class="pg-btn" type="button" data-save="${g}">Zapisz</button> <span class="pt-saved" data-saved="${g}"></span></p>` : ""}
    </section>`;
  }).join("");
  const ro = fields.filter((f) => !f.edit && data[f.key]);
  app.innerHTML = `
    <section class="pt-hello">
      <p class="kicker">Portal uczestnika</p>
      <h1>Cześć${data.imie ? ", " + escapeHtml(data.imie) : ""}!</h1>
      <div class="pt-progress"><div style="width:${pct}%"></div></div>
      <p class="pt-progtxt">${braki.length ? `Masz już <b>${done} z ${all.length}</b>. Brakuje jeszcze:` : `<b>Komplet. Dziękujemy!</b> Jeśli coś się zmieni, popraw to tutaj.`}</p>
      ${braki.length ? `<ul class="pt-braki">${braki.map((b) => `<li>${escapeHtml(b)}</li>`).join("")}</ul>` : ""}
      ${minor ? `<p class="pt-minor">Jesteś niepełnoletni w dniu wylotu, więc potrzebujemy też danych rodzica lub opiekuna i jego podpisanej zgody.</p>` : ""}
      ${ro.length ? `<div class="pt-ros">${ro.map((f) => fieldHtml(f, data[f.key], minor)).join("")}</div>` : ""}
    </section>
    ${groups}`;
  outBtn.hidden = false;
  bind();
}

function collect(g) {
  const out = {};
  app.querySelectorAll(`[data-g="${g}"] [data-k]`).forEach((el) => { out[el.dataset.k] = el.type === "checkbox" ? el.checked : el.value; });
  return out;
}

function bind() {
  app.querySelectorAll("[data-save]").forEach((b) => b.addEventListener("click", async () => {
    const g = b.dataset.save, s = app.querySelector(`[data-saved="${g}"]`);
    b.disabled = true; s.textContent = "Zapisuję…";
    const data = collect(g);
    try {
      const r = await call("save", { t: STATE.t, data });
      if (!r.ok) throw new Error(r.error);
      Object.assign(STATE.data, data); STATE.braki = r.braki; STATE.minor = r.minor;
      render();
      const s2 = app.querySelector(`[data-saved="${g}"]`); if (s2) s2.textContent = r.changed ? "Zapisane." : "Bez zmian.";
    } catch (e) { s.textContent = "Nie udało się zapisać: " + e.message; b.disabled = false; }
  }));
  app.querySelectorAll("[data-file]").forEach((inp) => inp.addEventListener("change", async () => {
    const file = inp.files && inp.files[0]; if (!file) return;
    const key = inp.dataset.file, prog = app.querySelector(`[data-prog="${key}"]`);
    prog.textContent = "Wysyłam…";
    try {
      const { data, mime } = await prepare(file);
      const r = await call("upload", { t: STATE.t, key, mime, data });
      if (!r.ok) throw new Error(r.error);
      STATE.data[key] = "wgrany"; STATE.braki = r.braki; render();
    } catch (e) { prog.textContent = "Nie udało się: " + e.message; }
  }));
}

// Zdjęcia zmniejszamy w telefonie do 1800 px, żeby wysyłka była szybka; PDF idzie bez zmian.
async function prepare(file) {
  if (file.type === "application/pdf") {
    if (file.size > 6 * 1024 * 1024) throw new Error("PDF większy niż 6 MB");
    return { data: await b64(file), mime: "application/pdf" };
  }
  if (!/^image\//.test(file.type)) throw new Error("to nie jest zdjęcie ani PDF");
  try {
    const bmp = await createImageBitmap(file);
    const s = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas"); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise((res) => c.toBlob(res, "image/jpeg", 0.86));
    return { data: await b64(blob), mime: "image/jpeg" };
  } catch (_) {
    if (file.size > 6 * 1024 * 1024) throw new Error("zdjęcie większe niż 6 MB");
    return { data: await b64(file), mime: file.type };
  }
}
function b64(blob) {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(",")[1]); r.onerror = rej; r.readAsDataURL(blob); });
}

/* ── start ── */
(async function start() {
  try {
    const d = await (await fetch("data/data.json", { cache: "no-cache" })).json();
    API = (d.meta && d.meta.portalAppUrl) || "";
    ADMIN = (d.meta && d.meta.portalAdministrator) || "organizatorzy pielgrzymki";
  } catch (_) {}
  if (window.PORTAL_API) API = window.PORTAL_API; // tylko do testów
  if (!API) { app.innerHTML = `<section class="pt-card"><h1>Portal wkrótce</h1><p>Portal uczestnika jeszcze nie działa. Dostaniesz maila z osobistym linkiem, gdy będzie gotowy.</p></section>`; return; }
  const t = token();
  if (!t) return renderLogin();
  app.innerHTML = `<p class="muted">Sprawdzam Twój link…</p>`;
  try {
    const r = await call("me", { t });
    if (!r.ok) { try { localStorage.removeItem(KEY); } catch (_) {} return renderLogin("Ten link jest nieaktualny. Wpisz swój e-mail, a wyślemy nowy."); }
    STATE = { t, ...r };
    render();
  } catch (_) {
    app.innerHTML = `<section class="pt-card"><h1>Brak połączenia</h1><p>Nie udało się połączyć z portalem. Sprawdź internet i odśwież stronę.</p></section>`;
  }
})();
