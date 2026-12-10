// Panel organizatorów: logowanie kontem Google (Google Identity Services), dane z Portal.gs (akcja „admin”).
// Token tożsamości trzymamy tylko w pamięci tej karty (sessionStorage), wygasa po ok. godzinie.
const app = document.getElementById("ad-app");
const who = document.getElementById("ad-who");
const outBtn = document.getElementById("ad-out");
let API = "", CLIENT = "", IDT = "";
const S = { tab: "lista", f: { q: "", tryb: "lista" }, sort: null, list: null, person: null };
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

async function api(op, body = {}) {
  const r = await fetch(API, { method: "POST", body: JSON.stringify({ action: "admin", op, idt: IDT, ...body }) });
  const j = await r.json();
  if (j && j.auth === false) { sessionStorage.removeItem("sdm2027-admin-idt"); IDT = ""; renderLogin(j.error); throw new Error(j.error); }
  return j;
}
function download(name, b64, mime) {
  const bin = atob(b64), arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([arr], { type: mime || "application/octet-stream" }));
  const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1000);
}

/* ── logowanie ── */
function renderLogin(msg) {
  who.textContent = ""; outBtn.hidden = true;
  app.innerHTML = `<section class="pt-card ad-login"><h1>Panel organizatorów</h1>
    <p>Zaloguj się kontem Google, które jest na liście organizatorów z pełnym dostępem. Link z maila do portalu tu nie działa.</p>
    ${msg ? `<p class="pt-pass blad">${esc(msg)}</p>` : ""}
    <div id="gsi-btn"></div>
    ${CLIENT ? "" : `<p class="pt-pass uwaga">Panel nie jest jeszcze włączony: brak identyfikatora klienta OAuth w ustawieniach strony.</p>`}</section>`;
  if (CLIENT && window.google && google.accounts) {
    google.accounts.id.initialize({ client_id: CLIENT, callback: (r) => { IDT = r.credential; sessionStorage.setItem("sdm2027-admin-idt", IDT); start(); }, auto_select: false, ux_mode: "popup" });
    google.accounts.id.renderButton(document.getElementById("gsi-btn"), { theme: "filled_black", size: "large", text: "signin_with", locale: "pl" });
  } else if (CLIENT) setTimeout(() => renderLogin(msg), 300);
}
outBtn.addEventListener("click", () => { sessionStorage.removeItem("sdm2027-admin-idt"); IDT = ""; try { google.accounts.id.disableAutoSelect(); } catch (_) {} renderLogin("Wylogowano."); });

/* ── widoki ── */
const shortB = (b) => b.replace(/^Przeczytałem.*/, "zgoda: dane").replace(/.*zdrowiu, alergiach.*/, "zgoda: zdrowie").replace(/^Zgadzam się na przekazanie.*/, "zgoda: przekazanie").replace(/^Rodzic lub opiekun prawny: /, "rodzic: ").replace(/ \(.*$/, "").replace(/^Zdrowie, alergie.*/, "zdrowie").replace(/^Zdjęcie lub skan.*/, "skan paszportu").replace(/^Zdjęcie twarzy.*/, "zdjęcie");
const brShort = (l) => { const m = l.map(shortB); return m.slice(0, 4).join(", ") + (m.length > 4 ? ` i ${m.length - 4} więcej` : ""); };
const zl = (n) => (n || 0).toLocaleString("pl-PL", { maximumFractionDigits: 0 });

function shell(inner) {
  const t = (k, l) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${S.tab === k}">${l}</button>`;
  app.innerHTML = `<nav class="pt-tabs ad-tabs">${t("lista", "Jadący")}${t("eksport", "Eksporty")}</nav>${inner}`;
  app.querySelectorAll("[data-tab]").forEach((b) => b.addEventListener("click", () => { S.tab = b.dataset.tab; S.person = null; render(); }));
}

function render() {
  if (S.person) return renderPerson();
  if (S.tab === "eksport") return renderExport();
  return renderList();
}

// Sortowanie tabeli: klik w nagłówek = rosnąco, drugi klik = malejąco, „Resetuj sortowanie” = po nazwisku.
const COLS = [["osoba", "Osoba"], ["parafia", "Parafia"], ["wiek", "Wiek"], ["braki", "Braki"], ["wplaty", "Wpłaty"], ["polisa", "Polisa"], ["portal", "Portal"], ["kontakt", "Kontakt"]];
const pl = (a, b) => String(a || "").localeCompare(String(b || ""), "pl", { sensitivity: "base" });
const byName = (a, b) => pl(a.nazwisko, b.nazwisko) || pl(a.imie, b.imie);
const KEY = {
  osoba: null,
  parafia: (x) => x.parafia,
  wiek: (x) => { if (x.dataUr && !isNaN(Date.parse(x.dataUr))) return (Date.now() - Date.parse(x.dataUr)) / 31557600000; const n = Number(String(x.wiek || "").replace(",", ".")); return isFinite(n) && n > 0 ? n : null; },
  braki: (x) => x.braki.length,
  wplaty: (x) => x.wplacono || 0,
  polisa: (x) => x.polisa || "",
  portal: (x) => x.ostatnieWejscie || "",
  kontakt: (x) => x.email || x.telefon || "",
};
function sorter() {
  if (!S.sort) return byName;
  const { k, dir } = S.sort, g = KEY[k];
  if (!g) return (a, b) => dir * byName(a, b);
  return (a, b) => {
    const va = g(a), vb = g(b), ea = va == null || va === "", eb = vb == null || vb === "";
    if (ea !== eb) return ea ? 1 : -1; // puste zawsze na końcu
    const c = typeof va === "number" && typeof vb === "number" ? va - vb : pl(va, vb);
    return dir * c || byName(a, b);
  };
}

function renderList() {
  const o = S.list;
  if (!o) { shell(`<section class="pt-card"><p class="muted">Wczytuję…</p></section>`); return; }
  const L = o.list.filter((x) => x.id || x.nazwisko || x.imie || x.email), f = S.f, on = L.filter((x) => x.naLiscie), cnt = (fn) => on.filter(fn).length;
  const q = f.q.trim().toLowerCase();
  const pick = L.filter((x) => (f.tryb === "poza" ? !x.naLiscie : x.naLiscie)).filter((x) => f.tryb !== "braki" || x.braki.length).filter((x) => f.tryb !== "komplet" || !x.braki.length)
    .filter((x) => f.tryb !== "paszport" || x.paszportWymiana).filter((x) => f.tryb !== "nielogowani" || !x.ostatnieWejscie).filter((x) => f.tryb !== "dzieci" || x.niepelnoletni === true)
    .filter((x) => !q || `${x.imie} ${x.nazwisko} ${x.parafia} ${x.id} ${x.rola} ${x.email}`.toLowerCase().includes(q)).sort(sorter());
  const chip = (v, t) => `<button type="button" class="pt-chip${f.tryb === v ? " on" : ""}" data-of="${v}">${t}</button>`;
  shell(`<section class="pt-card">
    <div class="pt-gh"><h2>Jadący</h2><span class="muted small">stan z ${esc(o.kiedy)} · <button type="button" class="pt-linkbtn" data-reload>odśwież</button></span></div>
    <div class="pt-sum">
      <div><b>${on.length}</b><span>na liście</span></div><div><b>${cnt((x) => !x.braki.length)}</b><span>komplet</span></div>
      <div><b>${cnt((x) => x.braki.length)}</b><span>z brakami</span></div><div><b>${cnt((x) => x.paszportWymiana)}</b><span>paszport do wymiany</span></div>
      <div><b>${cnt((x) => x.niepelnoletni === true)}</b><span>niepełnoletnich</span></div><div><b>${cnt((x) => x.ostatnieWejscie)}</b><span>logowało się</span></div>
      <div><b>${zl(on.reduce((a, x) => a + (x.wplacono || 0), 0))}</b><span>zł wpłat</span></div>
    </div>
    <div class="pt-filt"><input type="search" placeholder="Szukaj: nazwisko, parafia, id, e-mail" value="${esc(f.q)}" data-oq>
      <div>${chip("lista", "Wszyscy na liście")}${chip("braki", "Z brakami")}${chip("komplet", "Komplet")}${chip("paszport", "Paszport do wymiany")}${chip("dzieci", "Niepełnoletni")}${chip("nielogowani", "Nie logowali się")}${chip("poza", "Do wyjaśnienia z Arturem")}</div></div>
    <p class="muted small">${S.sort ? `<button type="button" class="pt-chip" data-sortreset>Resetuj sortowanie</button> ` : ""}Pokazuję ${pick.length}. Kliknij osobę, żeby zobaczyć i poprawić jej dane.${f.tryb === "poza" ? " Tu są osoby, które mamy w arkuszu, ale nie ma ich na liście Artura (np. zapisały się przez portal albo ankietę). Lista Artura jest nadrzędna: to on decyduje, czy ktoś jedzie. Tych osób nie liczymy w statystykach, eksportach i mailach." : ""}</p>
    <div class="pt-tablewrap"><table class="pt-table ad-table"><thead><tr>${COLS.map(([k, t]) => `<th><button type="button" class="ad-sort${S.sort && S.sort.k === k ? " on" : ""}" data-sort="${k}" aria-sort="${S.sort && S.sort.k === k ? (S.sort.dir > 0 ? "ascending" : "descending") : "none"}">${t}<span>${S.sort && S.sort.k === k ? (S.sort.dir > 0 ? " ▲" : " ▼") : " ↕"}</span></button></th>`).join("")}</tr></thead><tbody>
    ${pick.map((x) => `<tr data-pid="${esc(x.id)}" tabindex="0">
      <td><b>${esc(x.nazwisko)}</b> ${esc(x.imie)}<br><span class="muted small">${esc(x.id)}${x.rola ? " · " + esc(x.rola) : ""}</span></td>
      <td>${esc(x.parafia)}${x.nr ? `<br><span class="muted small">wsp. ${esc(x.nr)}</span>` : ""}</td>
      <td>${x.niepelnoletni === true ? `<span class="pt-tag">niepełnoletni</span>` : x.niepelnoletni === false ? "dorosły" : `<span class="muted">?</span>`}</td>
      <td>${x.braki.length ? `<span class="pt-dot">${x.braki.length}</span> <span class="small">${esc(brShort(x.braki))}</span>` : `<span class="pt-dot ok">✓</span>`}${x.paszportWymiana ? `<br><span class="pt-red small">paszport do wymiany</span>` : ""}</td>
      <td>${zl(x.wplacono)} zł${x.cena ? `<br><span class="muted small">z ${zl(x.cena)}</span>` : ""}</td>
      <td>${x.polisa ? esc(x.polisa) : `<span class="muted">brak</span>`}</td>
      <td class="small">${x.linkWyslany ? "link: " + esc(x.linkWyslany) : `<span class="muted">link nie wysłany</span>`}<br>${x.ostatnieWejscie ? "był: " + esc(x.ostatnieWejscie) : `<span class="muted">nie logował się</span>`}</td>
      <td class="small">${esc(x.telefon)}${x.email ? `<br>${esc(x.email)}` : ""}</td></tr>`).join("")}
    </tbody></table></div></section>`);
  app.querySelector("[data-reload]").addEventListener("click", () => { S.list = null; load(); });
  app.querySelectorAll("[data-sort]").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); const k = b.dataset.sort; S.sort = S.sort && S.sort.k === k ? { k, dir: -S.sort.dir } : { k, dir: 1 }; render(); }));
  const sr = app.querySelector("[data-sortreset]"); if (sr) sr.addEventListener("click", () => { S.sort = null; render(); });
  app.querySelectorAll("[data-of]").forEach((b) => b.addEventListener("click", () => { S.f.tryb = b.dataset.of; render(); }));
  const oq = app.querySelector("[data-oq]");
  oq.addEventListener("input", () => { S.f.q = oq.value; clearTimeout(S._t); S._t = setTimeout(() => { render(); const n = app.querySelector("[data-oq]"); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); });
  app.querySelectorAll("[data-pid]").forEach((tr) => { const go = () => openPerson(tr.dataset.pid); tr.addEventListener("click", go); tr.addEventListener("keydown", (e) => { if (e.key === "Enter") go(); }); });
}

async function openPerson(id) {
  S.person = { id, loading: true }; renderPerson();
  try { const r = await api("person", { id }); S.person = r.ok ? r : { id, error: r.error }; } catch (e) { S.person = { id, error: e.message }; }
  renderPerson();
}

function input(f, v) {
  const id = "a-" + f.key, val = esc(v || "");
  if (f.type === "check") return `<label class="ad-ro"><span>${esc(f.label)}</span><b>${v ? "TAK" : "nie"}</b><small class="muted">zgodę zaznacza tylko uczestnik albo rodzic</small></label>`;
  if (f.type === "file") return "";

  if (f.type === "date") return `<label><span>${esc(f.label)}</span><input type="date" id="${id}" data-k="${f.key}" value="${val}"></label>`;
  if (f.type === "select" || f.type === "pick") return `<label><span>${esc(f.label)}</span><select id="${id}" data-k="${f.key}"><option value=""></option>${(f.options || []).map((o) => `<option${o === v ? " selected" : ""}>${esc(o)}</option>`).join("")}${v && !(f.options || []).includes(v) ? `<option selected>${val}</option>` : ""}</select></label>`;
  if (f.type === "multi") { const cur = String(v || "").split(/\s*,\s*/); return `<fieldset class="wide pt-multi" data-k="${f.key}" data-multi><legend>${esc(f.label)}</legend>${(f.options || []).map((o) => `<label class="pt-check"><input type="checkbox" value="${esc(o)}"${cur.includes(o) ? " checked" : ""}> <span>${esc(o)}</span></label>`).join("")}</fieldset>`; }
  if (f.type === "textarea") return `<label class="wide"><span>${esc(f.label)}</span><textarea id="${id}" data-k="${f.key}" rows="2">${val}</textarea></label>`;
  return `<label><span>${esc(f.label)}</span><input type="text" id="${id}" data-k="${f.key}" value="${val}"></label>`;
}

function renderPerson() {
  const p = S.person;
  const back = `<p><button type="button" class="pt-linkbtn" data-back>← wróć do listy</button></p>`;
  if (p.loading) { shell(back + `<section class="pt-card"><p class="muted">Wczytuję ${esc(p.id)}…</p></section>`); bindBack(); return; }
  if (p.error) { shell(back + `<section class="pt-card"><p class="pt-pass blad">${esc(p.error)}</p></section>`); bindBack(); return; }
  const d = p.data, t = p.tech, groups = [["dane", "Dane"], ["paszport", "Paszport"], ["bezp", "Bezpieczeństwo i zdrowie"], ["inne", "Inne"], ["org", "Organizacyjne"], ["zgody", "Zgody"]];
  const files = p.fields.filter((f) => f.type === "file");
  shell(back + `<section class="pt-card ad-person">
    <div class="pt-gh"><h2>${esc(d.imie)} ${esc(d.nazwisko)} <span class="muted small">${esc(p.id)}</span></h2>${p.braki.length ? `<span class="pt-badge">brakuje ${p.braki.length}</span>` : `<span class="pt-badge ok">komplet</span>`}</div>
    <p class="small">${t.rola ? `rola: <b>${esc(t.rola)}</b> · ` : ""}lista Artura: ${esc(t.naLiscie || "?")} · ${p.minor === true ? "<b>niepełnoletni</b>" : p.minor === false ? "dorosły" : "wiek nieznany"} · link: ${esc(t.linkWyslany || "nie wysłany")} · ostatnio w portalu: ${esc(t.ostatnie || "nigdy")}</p>
    ${p.braki.length ? `<p class="small">Brakuje: ${esc(p.braki.map(shortB).join(", "))}</p>` : ""}
    <div class="ad-actions">
      <button type="button" class="pg-btn" data-act="karta">Karta PDF</button>
      <button type="button" class="pt-chip" data-act="link">Wyślij link</button>
      <button type="button" class="pt-chip" data-act="remind">Przypomnij o brakach</button>
      <button type="button" class="pt-chip" data-act="newcode">Nowy kod (unieważnia link)</button>
      ${files.map((f) => d[f.key] ? `<button type="button" class="pt-chip" data-file="${f.key}">Pobierz: ${esc(f.label.replace(/ \(.*\)$/, ""))}</button>` : `<span class="pt-chip off">${esc(f.label.replace(/ \(.*\)$/, ""))}: brak</span>`).join("")}
      <span class="small" data-ainfo></span>
    </div>
  </section>
  ${groups.map(([g, title]) => { const fs = p.fields.filter((f) => f.group === g && f.type !== "file"); if (!fs.length) return ""; return `<section class="pt-card" data-g="${g}"><h2>${title}</h2><div class="pt-grid">${fs.map((f) => input(f, d[f.key])).join("")}</div>${g !== "zgody" ? `<p class="pt-save"><button type="button" class="pg-btn" data-save="${g}">Zapisz zmiany</button> <span class="pt-saved" data-saved="${g}"></span></p>` : ""}</section>`; }).join("")}
  <section class="pt-card"><h2>Historia zmian</h2><pre class="ad-log">${esc(t.zmiany || "brak")}</pre></section>`);
  bindBack();
  app.querySelectorAll("[data-save]").forEach((b) => b.addEventListener("click", async () => {
    const g = b.dataset.save, info = app.querySelector(`[data-saved="${g}"]`), data = {};
    app.querySelectorAll(`[data-g="${g}"] [data-k]`).forEach((el) => { data[el.dataset.k] = el.hasAttribute("data-multi") ? [...el.querySelectorAll("input:checked")].map((x) => x.value) : el.value; });
    b.disabled = true; info.textContent = "Zapisuję…";
    try { const r = await api("save", { id: p.id, data }); if (!r.ok) throw new Error(r.error); info.textContent = r.warn ? r.warn : r.changed ? `Zapisane (${r.changed}). Zmiana jest w historii z Twoim imieniem.` : "Bez zmian."; S.list = null; }
    catch (e) { info.textContent = "Nie udało się: " + e.message; }
    b.disabled = false;
  }));
  const ai = app.querySelector("[data-ainfo]");
  app.querySelectorAll("[data-act]").forEach((b) => b.addEventListener("click", async () => {
    const op = b.dataset.act;
    if (op === "newcode" && !confirm("Nadać nowy kod? Obecny link tej osoby przestanie działać.")) return;
    b.disabled = true; ai.textContent = "…";
    try { const r = await api(op, { id: p.id }); if (!r.ok) throw new Error(r.error); if (r.data) download(r.name, r.data, "application/pdf"); ai.textContent = r.info || "Gotowe."; }
    catch (e) { ai.textContent = "Nie udało się: " + e.message; }
    b.disabled = false;
  }));
  app.querySelectorAll("[data-file]").forEach((b) => b.addEventListener("click", async () => {
    b.disabled = true; ai.textContent = "Pobieram…";
    try { const r = await api("file", { id: p.id, key: b.dataset.file }); if (!r.ok) throw new Error(r.error); download(r.name, r.data, r.mime); ai.textContent = ""; }
    catch (e) { ai.textContent = "Nie udało się: " + e.message; }
    b.disabled = false;
  }));
}
function bindBack() { const b = app.querySelector("[data-back]"); if (b) b.addEventListener("click", () => { S.person = null; if (!S.list) load(); else render(); }); }

function renderExport() {
  const ex = [["lot", "Lista dla linii lotniczej", "imiona jak w paszporcie, data urodzenia, obywatelstwo, numer i ważność paszportu"],
    ["ubezp", "Lista dla ubezpieczyciela", "PESEL, data urodzenia, adres"],
    ["alarm", "Lista alarmowa na drogę", "telefon, kontakt alarmowy, zdrowie i dieta, telefon rodzica, grupa"],
    ["pokoje", "Lista do zakwaterowania", "grupa, opiekun, pokój, niepełnoletni, dieta"],
    ["braki", "Kto czego jeszcze nie ma", "e-mail, telefon, lista braków (do obdzwonienia)"]];
  shell(`<section class="pt-card"><h2>Eksporty</h2><p class="muted small">Tylko osoby z listy Artura. Plik CSV otworzysz w Excelu albo Arkuszach. Zawiera dane wrażliwe: nie wysyłaj go mailem bez potrzeby, a po przekazaniu usuń z komputera. Każdy eksport zapisuje się w rejestrze.</p>
    <div class="ad-ex">${ex.map(([k, t, d]) => `<div class="pt-tile"><h3>${t}</h3><p class="muted small">${d}</p><button type="button" class="pg-btn" data-ex="${k}">Pobierz CSV</button></div>`).join("")}</div><p class="small" data-exinfo></p></section>`);
  const info = app.querySelector("[data-exinfo]");
  app.querySelectorAll("[data-ex]").forEach((b) => b.addEventListener("click", async () => {
    b.disabled = true; info.textContent = "Przygotowuję…";
    try { const r = await api("export", { kind: b.dataset.ex }); if (!r.ok) throw new Error(r.error); download(r.name, r.data, "text/csv"); info.textContent = ""; }
    catch (e) { info.textContent = "Nie udało się: " + e.message; }
    b.disabled = false;
  }));
}

async function load() {
  render();
  try { const r = await api("list"); S.list = r.ok ? r : { list: [], kiedy: "", error: r.error }; } catch (_) { return; }
  render();
}

async function start() {
  app.innerHTML = `<p class="muted">Sprawdzam logowanie…</p>`;
  try {
    const r = await api("me");
    if (!r.ok) return renderLogin(r.error);
    who.textContent = r.me.name; outBtn.hidden = false;
    load();
  } catch (_) {}
}

(async function init() {
  try { const d = await (await fetch("data/data.json", { cache: "no-store" })).json(); API = (d.meta && d.meta.portalAppUrl) || ""; CLIENT = (d.meta && d.meta.oauthClientId) || ""; } catch (_) {}
  if (window.PORTAL_API) API = window.PORTAL_API; // tylko do testów
  if (window.ADMIN_TEST_IDT) { IDT = window.ADMIN_TEST_IDT; return start(); }
  IDT = sessionStorage.getItem("sdm2027-admin-idt") || "";
  if (IDT) start(); else renderLogin();
})();
