import { openKartaView, openKartyView } from "./karta.js";
// Panel organizatorów: logowanie kontem Google (Google Identity Services), dane z Portal.gs (akcja „admin”).
// Token tożsamości trzymamy tylko w pamięci tej karty (sessionStorage), wygasa po ok. godzinie.
const app = document.getElementById("ad-app");
const who = document.getElementById("ad-who");
const outBtn = document.getElementById("ad-out");
let API = "", CLIENT = "", IDT = "";
let ME = {};
const STATUSY = ["jedzie", "lista rezerwowa", "waha się", "rezygnacja"];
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
const shortB = (b) => b.replace(/^PESEL nie zgadza.*/, "PESEL ≠ data urodzenia").replace(/^Przeczytałem.*/, "zgoda: dane").replace(/.*zdrowiu, alergiach.*/, "zgoda: zdrowie").replace(/^Zgadzam się na przekazanie.*/, "zgoda: przekazanie").replace(/^Rodzic lub opiekun prawny: /, "rodzic: ").replace(/ \(.*$/, "").replace(/^Zdrowie, alergie.*/, "zdrowie").replace(/^Zdjęcie lub skan.*/, "skan paszportu").replace(/^Zdjęcie twarzy.*/, "zdjęcie");
const brShort = (l) => { const m = l.map(shortB); return m.slice(0, 4).join(", ") + (m.length > 4 ? ` i ${m.length - 4} więcej` : ""); };
const zl = (n) => (n || 0).toLocaleString("pl-PL", { maximumFractionDigits: 0 });

function shell(inner) {
  const t = (k, l) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${S.tab === k}">${l}</button>`;
  app.innerHTML = `<nav class="pt-tabs ad-tabs">${t("lista", "Jadący")}${ME.decyduje ? t("rezerwa", "Lista rezerwowa") : ""}${t("kontakty", "Kontakty")}${t("finanse", "Finanse")}${t("eksport", "Eksporty i ustawienia")}</nav>${inner}`;
  app.querySelectorAll("[data-tab]").forEach((b) => b.addEventListener("click", () => {
    const k = b.dataset.tab; if (k === S.tab && !S.person) return;
    S.tab = k; S.person = null; S.sort = null;
    S.f.tryb = k === "rezerwa" ? "st:lista rezerwowa" : "lista";
    render(); window.scrollTo(0, 0);
  }));
}

function render() {
  if (S.person) return renderPerson();
  if (S.tab === "eksport") return renderExport();
  if (S.tab === "kontakty") return renderKontakty();
  if (S.tab === "finanse") return renderFinanse();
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

function statusSel(id, v) {
  return `<select class="ad-status st-${(v || "brak").replace(/\s/g, "-")}" data-st="${esc(id)}" aria-label="Status wyjazdu"><option value=""${!v ? " selected" : ""}>do ustalenia</option>${STATUSY.map((s) => `<option${s === v ? " selected" : ""}>${s}</option>`).join("")}</select>`;
}
function bindStatus(root) {
  root.querySelectorAll("[data-st]").forEach((sel) => {
    ["click", "keydown"].forEach((ev) => sel.addEventListener(ev, (e) => e.stopPropagation()));
    sel.addEventListener("change", async () => {
      const old = sel.dataset.old != null ? sel.dataset.old : "";
      sel.disabled = true;
      try {
        const r = await api("status", { id: sel.dataset.st, value: sel.value });
        if (!r.ok) throw new Error(r.error);
        const x = S.list && S.list.list.find((y) => y.id === sel.dataset.st);
        if (x) { x.status = r.status; x.naLiscie = r.status === "jedzie"; }
        sel.className = `ad-status st-${(r.status || "brak").replace(/\s/g, "-")}`;
      } catch (e) { alert("Nie udało się: " + e.message); sel.value = old; }
      sel.disabled = false;
    });
    sel.dataset.old = sel.value;
  });
}

function renderList() {
  const o = S.list;
  if (!o) { shell(`<section class="pt-card"><p class="muted">Wczytuję…</p></section>`); return; }
  const L = o.list.filter((x) => x.id || x.nazwisko || x.imie || x.email), f = S.f, on = L.filter((x) => x.naLiscie), cnt = (fn) => on.filter(fn).length;
  const q = f.q.trim().toLowerCase();
  const st = (x) => x.status || "";
  const pick = L.filter((x) => (f.tryb.startsWith("st:") ? st(x) === f.tryb.slice(3) : x.naLiscie)).filter((x) => f.tryb !== "braki" || x.braki.length).filter((x) => f.tryb !== "komplet" || !x.braki.length)
    .filter((x) => f.tryb !== "paszport" || x.paszportWymiana).filter((x) => f.tryb !== "nielogowani" || !x.ostatnieWejscie).filter((x) => f.tryb !== "dzieci" || x.niepelnoletni === true)
    .filter((x) => !q || `${x.imie} ${x.nazwisko} ${x.parafia} ${x.id} ${x.rola} ${x.email}`.toLowerCase().includes(q)).sort(sorter());
  const chip = (v, t) => `<button type="button" class="pt-chip${f.tryb === v ? " on" : ""}" data-of="${v}">${t}</button>`;
  const rez = S.tab === "rezerwa";
  const chips = rez
    ? [["lista rezerwowa", "Rezerwa"], ["waha się", "Waha się"], ["", "Do ustalenia"], ["rezygnacja", "Rezygnacja"]].map(([v, t]) => chip("st:" + v, `${t} (${L.filter((x) => st(x) === v).length})`)).join("")
    : `${chip("lista", "Jadą")}${chip("braki", "Z brakami")}${chip("komplet", "Komplet")}${chip("paszport", "Paszport do wymiany")}${chip("dzieci", "Niepełnoletni")}${chip("nielogowani", "Nie logowali się")}`;
  shell(`<section class="pt-card">
    <div class="pt-gh"><h2>${rez ? "Lista rezerwowa i pozostałe statusy" : "Jadący"}</h2><span class="muted small">stan z ${esc(o.kiedy)} · <button type="button" class="pt-linkbtn" data-reload>odśwież</button></span></div>
    ${rez ? `<p class="muted">Osoby bez statusu „jedzie”. Status zmieniasz listą przy nazwisku; „jedzie” przenosi osobę do zakładki Jadący.</p>` : `<div class="pt-sum">
      <div><b>${on.length}</b><span>jedzie</span></div><div><b>${cnt((x) => !x.braki.length)}</b><span>komplet</span></div>
      <div><b>${cnt((x) => x.braki.length)}</b><span>z brakami</span></div><div><b>${cnt((x) => x.paszportWymiana)}</b><span>paszport do wymiany</span></div>
      <div><b>${cnt((x) => x.niepelnoletni === true)}</b><span>niepełnoletnich</span></div><div><b>${cnt((x) => x.ostatnieWejscie)}</b><span>logowało się</span></div>
      <div><b>${zl(on.reduce((a, x) => a + (x.wplacono || 0), 0))}</b><span>zł wpłat</span></div>
    </div>`}
    <div class="pt-filt"><input type="search" placeholder="Szukaj: nazwisko, parafia, id, e-mail" value="${esc(f.q)}" data-oq>
      <div>${chips}</div></div>
    <p class="muted small">${S.sort ? `<button type="button" class="pt-chip" data-sortreset>Resetuj sortowanie</button> ` : ""}Pokazuję ${pick.length}. Kliknij osobę, żeby zobaczyć i poprawić jej dane.${f.tryb.startsWith("st:") ? " Te osoby nie mają statusu „jedzie”: nie liczą się w statystykach, eksportach i mailach i nie widać ich w portalu. Widzą je tylko decydujący o liście." : ""}</p>
    <div class="pt-tablewrap"><table class="pt-table ad-table"><thead><tr>${COLS.map(([k, t]) => `<th><button type="button" class="ad-sort${S.sort && S.sort.k === k ? " on" : ""}" data-sort="${k}" aria-sort="${S.sort && S.sort.k === k ? (S.sort.dir > 0 ? "ascending" : "descending") : "none"}">${t}<span>${S.sort && S.sort.k === k ? (S.sort.dir > 0 ? " ▲" : " ▼") : " ↕"}</span></button></th>`).join("")}</tr></thead><tbody>
    ${pick.map((x) => `<tr data-pid="${esc(x.id)}" tabindex="0">
      <td><b>${esc(x.nazwisko)}</b> ${esc(x.imie)}<br><span class="muted small">${esc(x.id)}${x.rola ? " · " + esc(x.rola) : ""}</span>${ME.decyduje ? `<br>${statusSel(x.id, x.status)}` : ""}</td>
      <td>${esc(x.parafia)}${x.nr ? `<br><span class="muted small">wsp. ${esc(x.nr)}</span>` : ""}</td>
      <td>${x.niepelnoletni === true ? `<span class="pt-tag">niepełnoletni</span>` : x.niepelnoletni === false ? "dorosły" : `<span class="muted">?</span>`}</td>
      <td>${x.braki.length ? `<span class="pt-dot">${x.braki.length}</span> <span class="small">${esc(brShort(x.braki))}</span>` : `<span class="pt-dot ok">✓</span>`}${x.paszportWymiana ? `<br><span class="pt-red small">paszport do wymiany</span>` : ""}</td>
      <td>${zl(x.wplacono)} zł${x.cena ? `<br><span class="muted small">z ${zl(x.cena)}</span>` : ""}</td>
      <td>${x.polisa ? esc(x.polisa) : `<span class="muted">brak</span>`}</td>
      <td class="small">${x.linkWyslany ? "link: " + esc(x.linkWyslany) : `<span class="muted">link nie wysłany</span>`}<br>${x.ostatnieWejscie ? "był: " + esc(x.ostatnieWejscie) : `<span class="muted">nie logował się</span>`}</td>
      <td class="small">${esc(x.telefon)}${x.email ? `<br>${esc(x.email)}` : ""}</td></tr>`).join("")}
    </tbody></table></div></section>`);
  app.querySelector("[data-reload]").addEventListener("click", () => { S.list = null; load(); });
  bindStatus(app);
  app.querySelectorAll("[data-sort]").forEach((b) => b.addEventListener("click", (e) => { e.stopPropagation(); const k = b.dataset.sort; S.sort = S.sort && S.sort.k === k ? { k, dir: -S.sort.dir } : { k, dir: 1 }; render(); }));
  const sr = app.querySelector("[data-sortreset]"); if (sr) sr.addEventListener("click", () => { S.sort = null; render(); });
  app.querySelectorAll("[data-of]").forEach((b) => b.addEventListener("click", () => { S.f.tryb = b.dataset.of; render(); }));
  const oq = app.querySelector("[data-oq]");
  oq.addEventListener("input", () => { S.f.q = oq.value; clearTimeout(S._t); S._t = setTimeout(() => { render(); const n = app.querySelector("[data-oq]"); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); });
  app.querySelectorAll("[data-pid]").forEach((tr) => { const go = () => openPerson(tr.dataset.pid); tr.addEventListener("click", go); tr.addEventListener("keydown", (e) => { if (e.key === "Enter") go(); }); });
}

/* ── Kontakty: jadący (telefon, e-mail, rodzic) i kadra z zakładki „Kontakty” ── */
function copyText(txt, btn) {
  const done = () => { const o = btn.textContent; btn.textContent = "Skopiowane"; setTimeout(() => (btn.textContent = o), 1500); };
  if (navigator.clipboard) navigator.clipboard.writeText(txt).then(done, () => prompt("Skopiuj:", txt)); else prompt("Skopiuj:", txt);
}
function renderKontakty() {
  const o = S.list;
  if (!o) { shell(`<section class="pt-card"><p class="muted">Wczytuję…</p></section>`); return; }
  if (S.kadra === undefined) { S.kadra = null; api("kontakty").then((r) => { S.kadra = r.ok ? r.kadra : []; if (S.tab === "kontakty") render(); }).catch(() => { S.kadra = []; }); }
  const q = (S.kq || "").trim().toLowerCase();
  const on = o.list.filter((x) => x.naLiscie).sort(byName).filter((x) => !q || `${x.imie} ${x.nazwisko} ${x.parafia} ${x.email} ${x.telefon} ${x.rodzic || ""}`.toLowerCase().includes(q));
  const maile = [...new Set(on.map((x) => x.email).filter(Boolean))];
  const rodz = [...new Set(on.filter((x) => x.niepelnoletni === true).map((x) => (String(x.rodzic || "").match(/[^\s,]+@[^\s,]+/) || [""])[0]).filter(Boolean))];
  const kadra = S.kadra;
  shell(`<section class="pt-card">
    <div class="pt-gh"><h2>Kontakty do jadących</h2><span class="muted small">${on.length} osób</span></div>
    <div class="pt-filt"><input type="search" placeholder="Szukaj: nazwisko, parafia, telefon" value="${esc(S.kq || "")}" data-kq>
      <div><button type="button" class="pt-chip" data-copy="m">Kopiuj e-maile jadących (${maile.length})</button> <button type="button" class="pt-chip" data-copy="r">Kopiuj e-maile rodziców (${rodz.length})</button></div></div>
    <div class="pt-tablewrap"><table class="pt-table"><thead><tr><th>Osoba</th><th>Telefon</th><th>E-mail</th><th>Rodzic (niepełnoletni)</th><th>Parafia</th></tr></thead><tbody>
    ${on.map((x) => `<tr><td><b>${esc(x.nazwisko)}</b> ${esc(x.imie)}${x.rola ? `<br><span class="muted small">${esc(x.rola)}</span>` : ""}</td>
      <td>${x.telefon ? `<a href="tel:${esc(x.telefon.replace(/\s/g, ""))}">${esc(x.telefon)}</a>` : `<span class="muted">brak</span>`}</td>
      <td>${x.email ? `<a href="mailto:${esc(x.email)}">${esc(x.email)}</a>` : `<span class="muted">brak</span>`}</td>
      <td class="small">${x.niepelnoletni === true ? esc(x.rodzic || "brak danych rodzica") : ""}</td>
      <td class="small">${esc(x.parafia)}</td></tr>`).join("")}
    </tbody></table></div></section>
    <section class="pt-card"><div class="pt-gh"><h2>Kadra, przewodnicy, opiekunowie</h2></div>
    ${kadra == null ? `<p class="muted">Wczytuję…</p>` : kadra.length ? `<div class="pt-tablewrap"><table class="pt-table"><thead><tr><th>Rola</th><th>Kto</th><th>Telefon</th><th>E-mail</th><th>Kiedy</th><th>Widzą jadący</th></tr></thead><tbody>
      ${kadra.map((k) => `<tr><td>${esc(k.rola)}</td><td><b>${esc(k.kto)}</b></td><td>${esc(k.telefon)}</td><td>${esc(k.email)}</td><td class="small">${esc(k.kiedy)}</td><td>${k.publiczny ? "tak" : "nie"}</td></tr>`).join("")}</tbody></table></div>`
      : `<p class="muted">Zakładka „Kontakty” w arkuszu jest pusta. Wpisz tam kadrę, przewodników i opiekunów grup.</p>`}</section>`);
  const kq = app.querySelector("[data-kq]");
  kq.addEventListener("input", () => { S.kq = kq.value; clearTimeout(S._t); S._t = setTimeout(() => { render(); const n = app.querySelector("[data-kq]"); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); });
  app.querySelectorAll("[data-copy]").forEach((b) => b.addEventListener("click", () => copyText((b.dataset.copy === "m" ? maile : rodz).join(", "), b)));
}

/* ── Finanse: wpłaty (zakładka „Wpłaty”), harmonogram rat, zbiórka (śpiewanki i darczyńcy) ── */
async function loadFinanse() {
  S.fin = { loading: true };
  try {
    const [f, org] = await Promise.all([
      api("finanse"),
      fetch(orgJson(), { cache: "no-cache" }).then((r) => r.json()).catch(() => null),
    ]);
    S.fin = { ...f, raty: org && org.wplaty && org.wplaty.raty ? org.wplaty.raty : [], konto: org && org.wplaty ? org.wplaty.konto : null };
  } catch (e) { S.fin = { ok: false, error: e.message }; }
  if (S.tab === "finanse") render();
}
function orgUrl() {
  let u = ""; try { u = localStorage.getItem("sdm2027-org-url") || ""; } catch (_) {}
  return /org-[\w-]+\.html/.test(u) ? u.replace(/[?#].*$/, "") : "org-j14atsfq5n.html";
}
function orgJson() {
  let u = ""; try { u = localStorage.getItem("sdm2027-org-url") || ""; } catch (_) {}
  const m = u.match(/(org-[\w-]+)\.html/);
  return `data/${m ? m[1] : "org-j14atsfq5n"}.json`;
}
function renderFinanse() {
  const o = S.list, F = S.fin;
  if (!F) { loadFinanse(); }
  if (!o || !F || F.loading) { shell(`<section class="pt-card"><p class="muted">Wczytuję finanse…</p></section>`); return; }
  if (!F.ok) { shell(`<section class="pt-card"><p class="pt-pass blad">${esc(F.error || "Nie udało się wczytać.")}</p></section>`); return; }
  const dzis = new Date().toISOString().slice(0, 10);
  const cena = F.cena || Number(S.cenaRob || 0) || 0;
  const raty = (F.raty || []).map((r) => ({ ...r, kw: Number(r.kwota_os_zamrozona) || (cena ? Math.round((cena * (Number(r.udzial) || 0)) / 100) : 0) }));
  let cum = 0; raty.forEach((r) => { cum += r.kw; r.cum = cum; });
  const naleznaDzis = raty.filter((r) => r.termin && r.termin <= dzis).reduce((a, r) => a + r.kw, 0);
  const nastepna = raty.find((r) => r.termin && r.termin > dzis);
  const on = o.list.filter((x) => x.naLiscie);
  const ids = new Set(on.map((x) => String(x.id).toUpperCase()));
  const per = {}; F.wplaty.forEach((w) => { if (ids.has(w.id)) per[w.id] = (per[w.id] || 0) + w.kwota; });
  const obce = F.wplaty.filter((w) => !ids.has(w.id));
  const ludzie = on.map((x) => {
    const w = per[String(x.id).toUpperCase()] || 0;
    const etap = !w ? "nic" : cena && w >= cena ? "calosc" : !cena ? "wplacil" : w >= naleznaDzis ? "termin" : "zalegla";
    return { ...x, w, etap, zal: cena ? Math.max(0, naleznaDzis - w) : 0 };
  });
  const sum = (a, k) => a.reduce((s, x) => s + (x[k] || 0), 0);
  const wplJad = sum(ludzie, "w"), wplObce = sum(obce, "kwota");
  const ile = (e) => ludzie.filter((x) => x.etap === e).length;
  const Z = F.zbiorka || {};
  const ev = Z.wydarzenia || [], dt = Z.datki || [];
  const zbSpiew = sum(ev, "kwota"), zbDat = sum(dt, "kwota");
  const datStat = {}; dt.forEach((d) => { const k = d.status || "bez statusu"; datStat[k] = (datStat[k] || 0) + d.kwota; });
  const potrzeba = cena ? cena * on.length : 0;
  const ET = { calosc: "całość", termin: "w terminie", zalegla: "zaległość", nic: "nic nie wpłacił", wplacil: "wpłacił" };
  const kol = S.fk || "zal";
  const srt = { zal: (a, b) => b.zal - a.zal || byName(a, b), w: (a, b) => b.w - a.w || byName(a, b), osoba: byName }[kol] || byName;
  const pick = ludzie.filter((x) => !S.fe || x.etap === S.fe).sort(srt);
  shell(`<section class="pt-card">
    <div class="pt-gh"><h2>Finanse</h2><span class="muted small">stan z ${esc(F.kiedy)} · <button type="button" class="pt-linkbtn" data-freload>odśwież</button></span></div>
    ${F.cena ? `<p>Cena oficjalna: <b>${zl(F.cena)} zł</b> na osobę (Eksporty i ustawienia).</p>`
      : `<p class="pt-pass uwaga">Nie ma jeszcze ceny oficjalnej. Kwoty rat i zaległości liczą się od ceny roboczej wpisanej tutaj (nie zapisuje się): <input type="text" inputmode="numeric" class="ad-cenarob" data-cenarob value="${esc(S.cenaRob || "")}" placeholder="np. 13370"> zł</p>`}
    <div class="pt-sum">
      <div><b>${zl(wplJad)}</b><span>zł wpłat od jadących</span></div>
      ${potrzeba ? `<div><b>${zl(potrzeba)}</b><span>zł do zebrania (${on.length} × ${zl(cena)})</span></div><div><b>${Math.round((wplJad / potrzeba) * 100)}%</b><span>zebrane z wpłat</span></div>` : ""}
      ${cena ? `<div><b>${zl(naleznaDzis)}</b><span>zł należne od osoby na dziś</span></div><div><b>${zl(sum(ludzie, "zal"))}</b><span>zł zaległości łącznie</span></div>` : ""}
      <div><b>${zl(zbSpiew + zbDat)}</b><span>zł ze zbiórki</span></div>
      ${wplObce ? `<div><b>${zl(wplObce)}</b><span>zł wpłat nieprzypisanych</span></div>` : ""}
    </div>
    ${nastepna ? `<p>Następna rata: <b>${esc(nastepna.rata)}</b> do ${esc(nastepna.termin)}${nastepna.kw ? `, ${zl(nastepna.kw)} zł na osobę` : ""} (${esc(nastepna.przeznaczenie || "")}).</p>` : ""}
  </section>
  <section class="pt-card"><div class="pt-gh"><h2>Harmonogram rat</h2></div>
    <div class="pt-tablewrap"><table class="pt-table"><thead><tr><th>Rata</th><th>Termin</th><th>Udział</th><th>Na osobę</th><th>Narastająco</th><th>Przeznaczenie</th><th>Wpłaciło w całości do tej raty</th></tr></thead><tbody>
    ${raty.map((r) => `<tr${r.termin && r.termin <= dzis ? ` class="ad-past"` : ""}><td><b>${esc(r.rata)}</b></td><td>${esc(r.termin)}</td><td>${esc(r.udzial)}%</td><td>${r.kw ? zl(r.kw) + " zł" : "–"}${r.kwota_os_zamrozona ? ` <span class="pt-tag">zamrożona</span>` : ""}</td><td>${r.cum ? zl(r.cum) + " zł" : "–"}</td><td class="small">${esc(r.przeznaczenie || "")}</td><td>${r.cum ? `${ludzie.filter((x) => x.w >= r.cum).length} z ${on.length}` : "–"}</td></tr>`).join("") || `<tr><td colspan="7" class="muted">Brak harmonogramu.</td></tr>`}
    </tbody></table></div>
    ${F.konto ? `<p class="muted small">Konto: ${esc(F.konto.nazwa || "")}, ${esc(F.konto.iban || "")}. Tytuł: ${esc(F.konto.tytul || "")}</p>` : ""}
  </section>
  <section class="pt-card"><div class="pt-gh"><h2>Kto ile wpłacił</h2></div>
    <div class="pt-filt"><div>${[["", `Wszyscy (${ludzie.length})`], ["zalegla", `Zaległość (${ile("zalegla")})`], ["nic", `Nic nie wpłacili (${ile("nic")})`], ["termin", `W terminie (${ile("termin")})`], ["calosc", `Całość (${ile("calosc")})`]].concat(cena ? [] : [["wplacil", `Wpłacili (${ile("wplacil")})`]]).map(([v, t]) => `<button type="button" class="pt-chip${(S.fe || "") === v ? " on" : ""}" data-fe="${v}">${t}</button>`).join("")}</div>
      <div class="small">Sortuj: ${[["zal", "zaległość"], ["w", "wpłacono"], ["osoba", "nazwisko"]].map(([k, t]) => `<button type="button" class="pt-chip${kol === k ? " on" : ""}" data-fk="${k}">${t}</button>`).join("")}</div></div>
    <div class="pt-tablewrap"><table class="pt-table"><thead><tr><th>Osoba</th><th>Wpłacono</th><th>Etap</th>${cena ? "<th>Zaległość na dziś</th><th>Zostało do ceny</th>" : ""}<th>Telefon</th></tr></thead><tbody>
    ${pick.map((x) => `<tr data-pid="${esc(x.id)}" tabindex="0"><td><b>${esc(x.nazwisko)}</b> ${esc(x.imie)}<br><span class="muted small">${esc(x.id)}</span></td><td>${zl(x.w)} zł</td><td><span class="ad-etap ad-etap-${x.etap}">${ET[x.etap]}</span></td>${cena ? `<td>${x.zal ? `<b class="pt-red">${zl(x.zal)} zł</b>` : "–"}</td><td>${zl(Math.max(0, cena - x.w))} zł</td>` : ""}<td class="small">${esc(x.telefon || "")}</td></tr>`).join("")}
    </tbody></table></div>
    ${obce.length ? `<details class="ad-obce"><summary>Wpłaty nieprzypisane do jadących (${obce.length}, ${zl(wplObce)} zł)</summary><ul>${obce.map((w) => `<li>${esc(w.data)} · ${zl(w.kwota)} zł · ${esc(w.id || "bez id")} · ${esc(w.opis)}</li>`).join("")}</ul><p class="muted small">Wpisz w zakładce „Wpłaty” id uczestnika (np. P-014), żeby wpłata policzyła się tej osobie.</p></details>` : ""}
  </section>
  <section class="pt-card"><div class="pt-gh"><h2>Zbiórka</h2></div>
    ${Z.error ? `<p class="pt-pass blad">${esc(Z.error)}</p>` : `<div class="pt-sum">
      <div><b>${zl(zbSpiew)}</b><span>zł ze śpiewanek (${ev.filter((e) => e.kwota).length} z ${ev.length} wydarzeń z kwotą)</span></div>
      <div><b>${zl(zbDat)}</b><span>zł od darczyńców (${dt.length} wpisów)</span></div>
      ${Object.entries(datStat).map(([k, v]) => `<div><b>${zl(v)}</b><span>zł: ${esc(k)}</span></div>`).join("")}
    </div>
    ${ev.filter((e) => e.kwota).length ? `<div class="pt-tablewrap"><table class="pt-table"><thead><tr><th>Data</th><th>Parafia</th><th>Typ</th><th>Status</th><th>Kwota</th></tr></thead><tbody>${ev.filter((e) => e.kwota).sort((a, b) => String(b.data).localeCompare(String(a.data))).map((e) => `<tr><td>${esc(e.data)}</td><td>${esc(e.parafia)}</td><td>${esc(e.typ)}</td><td>${esc(e.status)}</td><td>${zl(e.kwota)} zł</td></tr>`).join("")}</tbody></table></div>` : `<p class="muted">Żadne wydarzenie nie ma jeszcze wpisanej kwoty. Kwoty wpisuje się na stronie organizatorów, w zakładce Zbiórka.</p>`}`}
    ${potrzeba ? `<p>Razem wpłaty i zbiórka: <b>${zl(wplJad + zbSpiew + zbDat)} zł</b> z ${zl(potrzeba)} zł (${Math.round(((wplJad + zbSpiew + zbDat) / potrzeba) * 100)}%).</p>` : ""}
  </section>
  <section class="pt-card"><div class="pt-gh"><h2>Budżet: model kosztów i wpłaty</h2><span class="muted small">przeniesione ze strony organizatorów</span></div>
    <iframe class="ad-budzet" title="Budżet i wpłaty" src="${esc(orgUrl())}?embed=1&only=budzet" loading="lazy"></iframe>
  </section>`);
  app.querySelector("[data-freload]").addEventListener("click", () => { S.fin = null; render(); });
  const cr = app.querySelector("[data-cenarob]");
  if (cr) cr.addEventListener("change", () => { S.cenaRob = cr.value.replace(/[^\d]/g, ""); render(); });
  app.querySelectorAll("[data-fe]").forEach((b) => b.addEventListener("click", () => { S.fe = b.dataset.fe; render(); }));
  app.querySelectorAll("[data-fk]").forEach((b) => b.addEventListener("click", () => { S.fk = b.dataset.fk; render(); }));
  app.querySelectorAll("[data-pid]").forEach((tr) => { const go = () => openPerson(tr.dataset.pid); tr.addEventListener("click", go); tr.addEventListener("keydown", (e) => { if (e.key === "Enter") go(); }); });
}

async function openPerson(id) {
  S.person = { id, loading: true }; renderPerson();
  try { const r = await api("person", { id }); S.person = r.ok ? r : { id, error: r.error }; } catch (e) { S.person = { id, error: e.message }; }
  renderPerson();
}

function input(f, v) {
  const id = "a-" + f.key, val = esc(v || "");
  if (f.type === "check") { const z = S.person && S.person.zgody && S.person.zgody[f.key]; const d = z && z.data ? z.data.split("-").map(Number) : null;
    const opis = !v ? "nie" : `TAK, ${d ? `${d[2]}.${d[1]}.${d[0]}${z.godz ? " " + z.godz : ""}` : "data nieznana (sprzed portalu)"}, ${z && z.rodzic ? "rodzic: " + esc(z.rodzic) : "uczestnik"}`;
    return `<label class="ad-ro wide"><span>${esc(f.label)}</span><b>${opis}</b><small class="muted">zgodę zaznacza tylko uczestnik albo rodzic</small></label>`; }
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
    <p class="small">${t.rola ? `rola: <b>${esc(t.rola)}</b> · ` : ""}status wyjazdu: ${ME.decyduje ? statusSel(p.id, t.status) : `<b>${esc(t.status || "do ustalenia")}</b>`} · ${p.minor === true ? "<b>niepełnoletni</b>" : p.minor === false ? "dorosły" : "wiek nieznany"} · link: ${esc(t.linkWyslany || "nie wysłany")} · ostatnio w portalu: ${esc(t.ostatnie || "nigdy")}</p>
    ${p.braki.length ? `<p class="small">Brakuje: ${esc(p.braki.map(shortB).join(", "))}</p>` : ""}
    <div class="ad-actions">
      <button type="button" class="pg-btn" data-kv>Karta uczestnika</button>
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
  bindStatus(app);
  // PESEL a data urodzenia: przy niezgodności oba pola świecą na czerwono.
  const pe = document.getElementById("a-pesel"), du = document.getElementById("a-data_ur");
  if (pe) {
    const note = document.createElement("p"); note.className = "pt-pass blad"; note.hidden = true; pe.closest("label").after(note);
    const chk = () => { const m = peselInfo(pe.value, du && du.value); note.textContent = m; note.hidden = !m; pe.closest("label").classList.toggle("pt-bad", !!m); if (du) du.closest("label").classList.toggle("pt-bad", /^PESEL wskazuje/.test(m)); };
    pe.addEventListener("input", chk); if (du) du.addEventListener("change", chk); chk();
  }
  app.querySelectorAll("[data-save]").forEach((b) => b.addEventListener("click", async () => {
    const g = b.dataset.save, info = app.querySelector(`[data-saved="${g}"]`), data = {};
    app.querySelectorAll(`[data-g="${g}"] [data-k]`).forEach((el) => { data[el.dataset.k] = el.hasAttribute("data-multi") ? [...el.querySelectorAll("input:checked")].map((x) => x.value) : el.value; });
    b.disabled = true; info.textContent = "Zapisuję…";
    try { const r = await api("save", { id: p.id, data }); if (!r.ok) throw new Error(r.error); info.textContent = r.warn ? r.warn : r.changed ? `Zapisane (${r.changed}). Zmiana jest w historii z Twoim imieniem.` : "Bez zmian."; S.list = null; }
    catch (e) { info.textContent = "Nie udało się: " + e.message; }
    b.disabled = false;
  }));
  const ai = app.querySelector("[data-ainfo]");
  const kvb = app.querySelector("[data-kv]");
  if (kvb) kvb.addEventListener("click", async () => {
    kvb.disabled = true; ai.textContent = "Wczytuję kartę…";
    try {
      const K = await api("kartaDane", { id: p.id }); if (!K.ok) throw new Error(K.error);
      let foto = "";
      if (K.osoba.zdjecie) { try { const f = await api("file", { id: p.id, key: "f_zdjecie" }); if (f.ok) foto = `data:${f.mime};base64,${f.data}`; } catch (_) {} }
      ai.textContent = ""; openKartaView(K, foto, { returnFocus: kvb });
    } catch (e) { ai.textContent = "Nie udało się: " + e.message; }
    kvb.disabled = false;
  });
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
function peselInfo(p, dob) {
  const t = String(p || "").replace(/\s/g, "");
  if (!t || /^brak$/i.test(t)) return "";
  if (!/^\d{11}$/.test(t)) return "PESEL musi mieć 11 cyfr.";
  const w = [1, 3, 7, 9, 1, 3, 7, 9, 1, 3];
  if ((10 - (w.reduce((a, x, i) => a + x * Number(t[i]), 0) % 10)) % 10 !== Number(t[10])) return "Ten PESEL ma błędną cyfrę kontrolną.";
  let y = Number(t.slice(0, 2)), m = Number(t.slice(2, 4));
  if (m > 20 && m <= 32) { y += 2000; m -= 20; } else y += 1900;
  const d = `${y}-${String(m).padStart(2, "0")}-${t.slice(4, 6)}`;
  return dob && dob !== d ? `PESEL wskazuje datę urodzenia ${d}, a wpisana jest ${dob}. Sprawdź oba pola.` : "";
}
function bindBack() { const b = app.querySelector("[data-back]"); if (b) b.addEventListener("click", () => { S.person = null; if (!S.list) load(); else render(); }); }

function renderExport() {
  const ex = [["lot", "Lista dla linii lotniczej", "imiona jak w paszporcie, data urodzenia, obywatelstwo, numer i ważność paszportu"],
    ["ubezp", "Lista dla ubezpieczyciela", "PESEL, data urodzenia, adres"],
    ["alarm", "Lista alarmowa na drogę", "telefon, kontakt alarmowy, zdrowie i dieta, telefon rodzica, grupa"],
    ["pokoje", "Lista do zakwaterowania", "grupa, opiekun, pokój, niepełnoletni, dieta"],
    ["braki", "Kto czego jeszcze nie ma", "e-mail, telefon, lista braków (do obdzwonienia)"]];
  shell(`<section class="pt-card"><h2>Eksporty</h2><p class="muted small">Tylko osoby z listy Artura. Plik CSV otworzysz w Excelu albo Arkuszach. Zawiera dane wrażliwe: nie wysyłaj go mailem bez potrzeby, a po przekazaniu usuń z komputera. Każdy eksport zapisuje się w rejestrze.</p>
    <div class="pt-tile ad-karty"><h3>Karty uczestników do druku</h3>
      <p class="muted small">Zbiorczo dla osób ze statusem „jedzie”: wszyscy, jedna grupa albo podopieczni jednego opiekuna. W podglądzie przełączysz zwykłą A4 i wersję wyjazdową do złożenia.</p>
      <label>Kogo: <select data-kwho>${kartyOpcje()}</select></label>
      <label class="pt-check"><input type="checkbox" data-kfoto checked> <span>ze zdjęciami (wolniej)</span></label>
      <button type="button" class="pg-btn" data-kgo>Przygotuj karty</button> <span class="small" data-kinfo></span></div>
    <div class="pt-set ad-set" data-setbox><b>Co widzą uczestnicy w portalu:</b> <span class="muted small">wczytuję…</span></div>
    <div class="ad-ex">${ex.map(([k, t, d]) => `<div class="pt-tile"><h3>${t}</h3><p class="muted small">${d}</p><button type="button" class="pg-btn" data-ex="${k}">Pobierz CSV</button></div>`).join("")}</div><p class="small" data-exinfo></p></section>`);
  loadSettings();
  const kgo = app.querySelector("[data-kgo]");
  kgo.addEventListener("click", async () => {
    const info = app.querySelector("[data-kinfo]"), sel = app.querySelector("[data-kwho]").value, withFoto = app.querySelector("[data-kfoto]").checked;
    if (!S.list) { info.textContent = "Wczytuję listę…"; try { const r = await api("list"); if (!r.ok) throw new Error(r.error); S.list = r; } catch (e) { info.textContent = e.message; return; } }
    const on = S.list.list.filter((x) => x.naLiscie);
    const pick = sel === "all" ? on : sel.startsWith("g:") ? on.filter((x) => (x.grupa || "") === sel.slice(2)) : on.filter((x) => (x.opiekunGrupy || "") === sel.slice(2));
    if (!pick.length) { info.textContent = "Nikt nie pasuje."; return; }
    pick.sort((a, b) => (a.nazwisko || "").localeCompare(b.nazwisko || "", "pl"));
    kgo.disabled = true; info.textContent = `Wczytuję dane ${pick.length} osób…`;
    try {
      const r = await api("kartyBulk", { ids: pick.map((x) => x.id) }); if (!r.ok) throw new Error(r.error);
      const items = r.karty.map((K) => ({ K, foto: "" }));
      if (withFoto) for (let i = 0; i < items.length; i++) {
        if (!items[i].K.osoba.zdjecie) continue;
        info.textContent = `Zdjęcia: ${i + 1} z ${items.length}…`;
        try { const f = await api("file", { id: items[i].K.osoba.id, key: "f_zdjecie" }); if (f.ok) items[i].foto = `data:${f.mime};base64,${f.data}`; } catch (_) {}
      }
      info.textContent = "";
      const title = sel === "all" ? "wszyscy" : sel.slice(2);
      openKartyView(items, { returnFocus: kgo, title, note: `Kart: ${items.length} (${esc(title)}).` });
    } catch (e) { info.textContent = "Nie udało się: " + e.message; }
    kgo.disabled = false;
  });
  const info = app.querySelector("[data-exinfo]");
  app.querySelectorAll("[data-ex]").forEach((b) => b.addEventListener("click", async () => {
    b.disabled = true; info.textContent = "Przygotowuję…";
    try { const r = await api("export", { kind: b.dataset.ex }); if (!r.ok) throw new Error(r.error); download(r.name, r.data, "text/csv"); info.textContent = ""; }
    catch (e) { info.textContent = "Nie udało się: " + e.message; }
    b.disabled = false;
  }));
}

function kartyOpcje() {
  const on = S.list ? S.list.list.filter((x) => x.naLiscie) : [];
  const uniq = (k) => [...new Set(on.map((x) => x[k]).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pl"));
  return `<option value="all">wszyscy jadący${on.length ? ` (${on.length})` : ""}</option>`
    + uniq("grupa").map((g) => `<option value="g:${esc(g)}">grupa: ${esc(g)} (${on.filter((x) => x.grupa === g).length})</option>`).join("")
    + uniq("opiekunGrupy").map((o) => `<option value="o:${esc(o)}">opiekun: ${esc(o)} (${on.filter((x) => x.opiekunGrupy === o).length})</option>`).join("");
}

async function loadSettings() {
  const box = app.querySelector("[data-setbox]"); if (!box) return;
  let r; try { r = await api("settings"); } catch (_) { return; }
  if (!r.ok) { box.innerHTML = `<span class="pt-pass blad">${esc(r.error)}</span>`; return; }
  const st = r.settings || {};
  box.innerHTML = `<b>Co widzą uczestnicy w portalu:</b>
    <label class="pt-check"><input type="checkbox" data-set="pokazWplaty"${st.pokazWplaty ? " checked" : ""}> <span>swoje wpłaty</span></label>
    <label class="pt-check"><input type="checkbox" data-set="pokazCene"${st.pokazCene ? " checked" : ""}> <span>oficjalną cenę i ile zostało</span></label>
    <label class="pt-check"><input type="checkbox" data-set="pokazJadacych"${st.pokazJadacych ? " checked" : ""}> <span>„Poznaj jadących” (włącz dopiero po akceptacji zgód przez ks. Prostkę)</span></label>
    <label class="pt-setcena">Oficjalna cena na osobę (zł): <input type="text" inputmode="numeric" data-cena value="${esc(st.cenaOficjalna || "")}" placeholder="dopiero po DECYZJI"> <button type="button" class="pt-chip" data-cena-save>Zapisz</button></label>
    <span class="muted small" data-set-info></span>`;
  const info = box.querySelector("[data-set-info]");
  const save = async (key, value) => { info.textContent = "Zapisuję…"; try { const x = await api("setSetting", { key, value }); info.textContent = x.ok ? "Zapisane." : x.error; } catch (e) { info.textContent = e.message; } };
  box.querySelectorAll("[data-set]").forEach((c) => c.addEventListener("change", () => save(c.dataset.set, c.checked)));
  box.querySelector("[data-cena-save]").addEventListener("click", () => save("cenaOficjalna", box.querySelector("[data-cena]").value));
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
    ME = r.me || {}; who.textContent = r.me.name; outBtn.hidden = false;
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
