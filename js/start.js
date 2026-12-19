// Strona jadących: krótki Start i osobne widoki pod własnymi adresami (#plan, #przygotowanie, #przed, #kompendium, …).
// Każdy dotychczasowy dział (section.pg-sec) jest teraz widokiem: ten sam plik, ta sama treść, działa Wstecz i linki.
// Widoki z modułów: #spiewanki (Śpiewanki) i #koordynacja (osoby z rolą; dane wydaje serwer).
const $ = (s, r = document) => r.querySelector(s);
const home = $("#pg-view-home"), poster = $("#top"), start = $("#pg-start");
const MODULES = { "#spiewanki": $("#pg-view-spiew"), "#jadacy": $("#pg-view-jadacy"), "#koordynacja": $("#pg-view-koord"), "#organizacja": $("#pg-view-org") };
const SECS = [...home.querySelectorAll(":scope > section.pg-sec")];
const ls = (k) => { try { return localStorage.getItem(k) || ""; } catch (_) { return ""; } };
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const ico = (id) => `<svg class="sdm-icon" aria-hidden="true"><use href="img/ikony.svg#${id}"></use></svg>`;

/* ── nawigacja między widokami: każde miejsce ma swoje zakładki ── */
const GROUPS = {
  plan: [["plan", "Dzień po dniu"], ["mapa", "Mapa"], ["jadacy", "Kto jedzie"], ["spotkamy", "Kogo spotkamy"], ["ludzie", "Patron i święci"], ["posluchaj", "Posłuchaj Japonii"]],
  prep: [["przygotowanie", "Wszystko"], ["najwazniejsze", "Zasady"], ["przed", "Pakowanie"], ["kompendium", "Zachowanie"], ["zwroty", "Zwroty"], ["planeta", "Inna planeta"], ["awaryjna", "Pomoc"]],
  org: [["organizacja", "Przegląd"], ["organizacja-trasa", "Trasa"], ["organizacja-miejsce", "Na miejscu"], ["organizacja-decyzje", "Decyzje"], ["organizacja-zadania", "Zadania"], ["organizacja-zbiorka", "Zbiórka"], ["koordynacja", "Stan grupy"], ["admin.html", "Administracja"]],
};
const groupOf = (id) => Object.keys(GROUPS).find((g) => GROUPS[g].some(([k]) => k === id)) || "";
const back = document.createElement("nav");
back.className = "st-back"; back.setAttribute("aria-label", "Powrót");
home.prepend(back);
const tabs = document.createElement("nav");
tabs.className = "st-tabs"; tabs.setAttribute("aria-label", "Zakładki");
document.querySelector("main#pg-view-home").before(tabs);
function drawTabs(g, id) {
  tabs.hidden = !g;
  if (!g) return;
  tabs.innerHTML = `<div class="sdm-wrap sdm-tabs">${GROUPS[g].map(([k, l]) => `<a href="${k.includes(".") ? k : "#" + k}"${k === id ? ' aria-current="page"' : ""}>${l}</a>`).join("")}</div>`;
  const cur = tabs.querySelector("[aria-current]"); if (cur) cur.scrollIntoView({ block: "nearest", inline: "center" });
}
const WIDE = matchMedia("(min-width: 1024px)");
WIDE.addEventListener("change", () => { if (keyOf(location.hash) === "start") poster.hidden = document.body.classList.contains("st-member") && !WIDE.matches; });
const scrolls = {};
let viaHistory = false, lastKey = null;
window.addEventListener("popstate", () => { viaHistory = true; });

function keyOf(h) {
  if (!h || h === "#" || h === "#top") return "start";
  if (/^#organizacja(-[\w-]+)?$/.test(h)) return "#organizacja";
  if (MODULES[h]) return h;
  let el = null; try { el = document.getElementById(decodeURIComponent(h.slice(1))); } catch (_) {}
  if (!el || !home.contains(el) || start.contains(el)) return "start";
  const sec = el.closest("section.pg-sec");
  return sec ? "#" + sec.id : "start";
}

let ctx = null;
async function context() {
  if (ctx) return ctx;
  const data = await fetch("data/data.json", { cache: "no-cache" }).then((r) => r.json());
  const API = (data.meta && data.meta.portalAppUrl) || "";
  const call = async (action, body) => { const r = await fetch(API, { method: "POST", body: JSON.stringify({ action, ...body }) }); return r.json(); };
  return (ctx = { call, t: ls("sdm2027-portal-t") });
}
const mounted = {};

async function route() {
  const h = location.hash, key = keyOf(h), fromHist = viaHistory; viaHistory = false;
  if (lastKey !== null) scrolls[lastKey] = window.scrollY;
  const mod = MODULES[key];
  Object.values(MODULES).forEach((v) => { v.hidden = v !== mod; });
  home.hidden = !!mod;
  const isStart = key === "start";
  poster.hidden = !isStart || (document.body.classList.contains("st-member") && !WIDE.matches);
  start.hidden = !isStart;
  SECS.forEach((s) => s.classList.toggle("r-off", isStart || mod || "#" + s.id !== key));
  const id = key === "#organizacja" ? (h.slice(1) || "organizacja") : key.slice(1), grp = isStart ? "" : groupOf(id);
  drawTabs(grp, id);
  back.hidden = isStart || !!mod || !!grp;
  back.innerHTML = `<a class="sdm-wrap" href="#top">${ico("sdm-back")}<span>Start</span></a>`;
  document.body.classList.toggle("st-org-open", key === "#organizacja");
  document.body.dataset.tab = key === "#spiewanki" ? "spiew" : grp || "start";
  document.dispatchEvent(new Event("sdm:view"));
  // mapy Leaflet w ukrytych działach trzeba przeliczyć po pokazaniu
  if (!isStart && !mod) setTimeout(() => window.dispatchEvent(new Event("resize")), 30);
  // przewinięcie: powrót przyciskiem Wstecz wraca w to samo miejsce
  if (fromHist && scrolls[key] != null) window.scrollTo(0, scrolls[key]);
  else if (isStart && h === "#top") window.scrollTo(0, 0);
  else if (!isStart && !mod && h && "#" + id !== h) { const el = document.getElementById(decodeURIComponent(h.slice(1))); if (el) el.scrollIntoView(); }
  else window.scrollTo(0, 0);
  lastKey = key;
  if (key === "#organizacja" && mounted[key]) { orgTab(id); return; }
  if (mod && !mounted[key]) {
    mounted[key] = true;
    const { call, t } = await context();
    if (key === "#organizacja") { mountOrg(id); return; }
    if (key === "#jadacy") { const { mountJadacy } = await import("./jadacy.js"); mountJadacy($("#ja-root"), call, t); return; }
    if (key === "#spiewanki") { const { mountSpiewanki } = await import("./spiewanki.js"); mountSpiewanki($("#sp-root"), call, t); }
    else { const { mountKoordynacja } = await import("./koordynacja.js"); mountKoordynacja($("#ko-root"), call, t); }
  }
}
window.addEventListener("hashchange", route);

/* ── Plan, koszty i decyzje: dotychczasowa strona organizatorów jako widok tej strony (osadzona, z własnymi zakładkami) ── */
const ORG_PANEL = { organizacja: "przeglad", "organizacja-trasa": "trasa", "organizacja-miejsce": "miejsce", "organizacja-decyzje": "decyzje", "organizacja-zadania": "checklista", "organizacja-zbiorka": "zbiorka-i-spiew" };
function orgTab(id) {
  const f = $("#org-root iframe"), panel = ORG_PANEL[id] || "przeglad";
  if (!f) return;
  try {
    const w = f.contentWindow, b = w.document.querySelector(`.tab[data-tab="${panel}"]`);
    if (b) { b.click(); w.scrollTo(0, 0); return; }
  } catch (_) {}
  f.src = f.src.replace(/#.*$/, "") + "#tab=" + panel;
}
function mountOrg(id) {
  const root = $("#org-root"), url = ls("sdm2027-org-url");
  if (!url || ls("sdm2027-org") !== "1") {
    root.innerHTML = `<div class="sdm-wrap st-block"><h2 class="sdm-title">Plan, koszty i decyzje</h2><p class="sdm-text">Ta część jest dla organizatorów. Wejdź raz do <a href="portal.html">Moich spraw</a> swoim osobistym linkiem z maila, a pojawi się tutaj.</p></div>`;
    return;
  }
  root.innerHTML = `<iframe class="st-orgframe" title="Organizacja" src="${esc(url)}${url.includes("?") ? "&" : "?"}embed=1#tab=${ORG_PANEL[id] || "przeglad"}"></iframe>`;
}

/* ── Start rozpoznanego uczestnika (bez zapytań do serwera: dane z ostatniej wizyty w Moich sprawach) ── */
function member() {
  const t = ls("sdm2027-portal-t");
  if (!t) return;
  document.body.classList.add("st-member");
  const imie = ls("sdm2027-imie"), braki = ls("sdm2027-portal-b"), org = ls("sdm2027-org") === "1";
  $("#st-hello").textContent = imie ? `Cześć, ${imie}!` : "Cześć!";
  const n = braki === "" ? null : +braki;
  const forms = n == null
    ? `<a class="sdm-panel st-task" href="portal.html"><span><span class="sdm-kicker">Twoje formalności</span><b>Sprawdź, czego jeszcze brakuje</b></span>${ico("sdm-arrow")}</a>`
    : n > 0
      ? `<div class="sdm-panel st-task"><span class="sdm-kicker">Twoje formalności</span><b>Do uzupełnienia: ${n} ${n === 1 ? "pozycja" : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? "pozycje" : "pozycji"}</b><span class="sdm-help">Stan z Twojej ostatniej wizyty w Moich sprawach.</span><a class="sdm-btn sdm-btn--block sdm-btn--next" href="portal.html">Uzupełnij ${ico("sdm-arrow")}</a></div>`
      : `<a class="sdm-row" href="portal.html">${ico("sdm-check")}<span>Formalności kompletne<span class="sdm-help">Wszystkie wymagane pozycje dostarczone</span></span>${ico("sdm-more")}</a>`;
  const orgUrl = ls("sdm2027-org-url");
  const koord = org ? `${orgUrl ? `<a class="sdm-row" href="#organizacja">${ico("sdm-plan")}<span>Plan, koszty i decyzje<span class="sdm-help">Koszt na osobę, Japonia i Korea, hotele, co jeszcze do decyzji</span></span>${ico("sdm-more")}</a>` : ""}<a class="sdm-row" href="#koordynacja">${ico("sdm-lock")}<span>Koordynacja<span class="sdm-help">Stan formalności grupy</span></span>${ico("sdm-more")}</a>` : "";
  $("#st-me-body").innerHTML = `<div class="st-me-a">${forms}</div>${koord ? `<div class="st-me-b">${koord}</div>` : ""}`;
  $("#st-me").hidden = false;
}

/* ── Historia tygodnia: data/historie.json, harmonogram od daty „od”; tylko istniejące, sprawdzone treści ── */
async function historia() {
  try {
    const list = await fetch("data/historie.json", { cache: "no-cache" }).then((r) => r.json());
    const d = new Date(), today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const ok = (list.historie || []).filter((x) => x.tytul && x.link);
    if (!ok.length) return;
    const now = ok.filter((x) => !x.od || x.od <= today).sort((a, b) => String(b.od || "").localeCompare(String(a.od || "")))[0] || ok[0];
    // Historia tygodnia w kafelku (wielka karta na Starcie należy do „Poznaj jadących”)
    $("#st-hist").href = now.link;
    $("#st-hist-t").textContent = now.tytul;
    $("#st-hist-d").textContent = (now.etykieta || "Historia tygodnia") + (now.opis ? ": " + now.opis : "");
  } catch (_) {}
}

/* ── najbliższe śpiewanki z kalendarza na stronie (jeśli jest) ── */
function nextSing() {
  const box = $("#pg-spiew");
  if (!box) return;
  const show = () => { const li = box.querySelector("li, .sp-ev, .pg-spiew-item"); if (li && li.textContent.trim()) { const n = $("#st-next"); n.textContent = "Najbliżej: " + li.textContent.trim().replace(/\s+/g, " ").slice(0, 140); n.hidden = false; } };
  new MutationObserver(show).observe(box, { childList: true, subtree: true });
  show();
}

member();
historia();
nextSing();
route();
