/**
 * Portal uczestnika: logowanie osobistym linkiem (#t=kod), potwierdzenie danych,
 * braki, wgrywanie plików. Dane trzyma skrypt Portal.gs w arkuszu organizatorów.
 */
import { escapeHtml } from "./util.js";
import { openKartaView } from "./karta.js";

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
  ["dane", "Twoje dane", "Imiona i nazwisko wpisz dokładnie tak jak w paszporcie, z polskimi znakami. Na ich podstawie kupujemy bilety."],
  ["paszport", "Paszport", "Przepisz z paszportu. Paszport musi być ważny co najmniej 6 miesięcy od wylotu, czyli do 1 lutego 2028."],
  ["bezp", "Bezpieczeństwo i zdrowie", "Te informacje zobaczą tylko organizatorzy i opiekunowie, żeby móc Ci pomóc."],
  ["inne", "Ubrania pielgrzymki", ""],
  ["pliki", "Pliki", "Zdjęcie możesz zrobić telefonem. Plik zapisze się w prywatnym folderze organizatorów."],
  ["zgody", "Zgody", ""],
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
      <p class="muted small">Nie podawałeś maila przy zapisach albo link nie przychodzi? Zadzwoń lub napisz do Artura Jastrzębskiego albo Jakuba Ślusarczyka, dopiszą Twój adres do listy. Możesz też wysłać zgłoszenie poniżej.</p>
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
  const req = f.req === "all" || f.req === "minor";
  const mo = f.req === "minor" ? ` data-minor${minor !== true ? " hidden" : ""}` : "";
  const star = req ? ` <span class="pt-req" title="wymagane">*</span>` : "";
  const id = "f-" + f.key;
  if (!f.edit) return `<div class="pt-ro"><span>${escapeHtml(f.label)}</span><b>${escapeHtml(v || "jeszcze brak")}</b></div>`;
  if (f.type === "file") {
    const dl = f.key === "f_zgoda" ? `<button type="button" class="pt-filebtn pt-dl" data-pdf>Pobierz szablon zgody</button>` : "";
    return `<div class="pt-file ${v ? "is-done" : ""}"${mo}>
      <div><b>${escapeHtml(f.label)}${star}</b><span>${v ? "Wgrany. Możesz wgrać nowy, jeśli trzeba." : "Jeszcze nie wgrany."}</span></div>
      ${dl}<label class="pt-filebtn">${v ? "Wgraj ponownie" : "Wgraj plik"}<input type="file" data-file="${f.key}" accept="${escapeHtml(f.accept || "image/*")}" hidden></label>
      <span class="pt-prog" data-prog="${f.key}"></span>
    </div>`;
  }
  if (f.type === "check") return `${f.key === "rodo" ? clauseHtml(minor) : ""}<label class="pt-check"><input type="checkbox" id="${id}" data-k="${f.key}"${v ? " checked" : ""}> <span>${escapeHtml(f.label)}${star}${v ? zgodaLine(STATE.zgody && STATE.zgody[f.key], "uczestnik") : ""}</span></label>`;
  if (f.type === "textarea" && f.none) {
    const isNone = String(v || "").trim().toLowerCase() === f.none;
    return `<div class="wide pt-nonewrap"${mo}><span class="pt-lab">${escapeHtml(f.label)}${star}</span>
      <label class="pt-none"><input type="checkbox" data-none-for="${f.key}"${isNone ? " checked" : ""}> <b>BRAK</b> <span>nie mam żadnych z tych rzeczy</span></label>
      <textarea id="${id}" data-k="${f.key}" data-none="${escapeHtml(f.none)}" rows="3" placeholder="Opisz: alergie, choroby, stałe leki, dieta"${isNone ? " disabled" : ""}>${isNone ? "" : escapeHtml(v || "")}</textarea></div>`;
  }
  if (f.type === "textarea") return `<label class="wide"${mo}><span>${escapeHtml(f.label)}${star}</span><textarea id="${id}" data-k="${f.key}" rows="3">${escapeHtml(v || "")}</textarea></label>`;
  if (f.type === "multi") {
    const cur = String(v || "").split(/\s*,\s*/);
    return `<fieldset class="wide pt-multi" data-k="${f.key}" data-multi><legend>${escapeHtml(f.label)}</legend>${(f.options || []).map((o) => `<label class="pt-check"><input type="checkbox" value="${escapeHtml(o)}"${cur.includes(o) ? " checked" : ""}> <span>${escapeHtml(o)}</span></label>`).join("")}</fieldset>`;
  }
  if (f.type === "pick") {
    const opts = f.options || [];
    const other = v && !opts.includes(v);
    return `<label class="pt-pick"><span>${escapeHtml(f.label)}${star}</span><select id="${id}" data-pick="${f.key}"><option value="">wybierz z listy</option>${opts.map((o) => `<option${o === v ? " selected" : ""}>${escapeHtml(o)}</option>`).join("")}<option value="__inna"${other ? " selected" : ""}>Nie ma na liście, wpiszę</option></select>
      <input type="text" data-k="${f.key}" value="${escapeHtml(v || "")}" placeholder="np. Św. Zygmunt, Warszawa"${other ? "" : " hidden"}></label>`;
  }
  if (f.type === "select") return `<label><span>${escapeHtml(f.label)}${star}</span><select id="${id}" data-k="${f.key}"><option value="">wybierz</option>${(f.options || []).map((o) => `<option${o === v ? " selected" : ""}>${escapeHtml(o)}</option>`).join("")}</select></label>`;
  const type = f.type === "date" ? "date" : f.key === "email" ? "email" : f.key === "telefon" ? "tel" : "text";
  const wide = /kontakt/.test(f.key) ? " class=\"wide\"" : "";
  const type2 = f.key === "opiekun_email" ? "email" : f.key === "opiekun_telefon" ? "tel" : type;
  return `<label${wide}${mo}><span>${escapeHtml(f.label)}${star}</span><input type="${type2}" id="${id}" data-k="${f.key}" value="${escapeHtml(v || "")}"></label>`;
}

// Ten sam rachunek co w Portal.gs: wiek w dniu wylotu 1.08.2027.
function minorFrom(dateStr) {
  if (!dateStr) return null;
  const b = new Date(dateStr), t = new Date("2027-08-01");
  if (isNaN(b)) return null;
  let age = t.getFullYear() - b.getFullYear();
  if (t.getMonth() < b.getMonth() || (t.getMonth() === b.getMonth() && t.getDate() < b.getDate())) age--;
  return age < 18;
}

function parentBox() {
  const p = STATE.parent || {};
  const st = p.done
    ? `<p class="pt-ok"><b>Rodzic wyraził zgody.</b> Dziękujemy.</p>`
    : p.asked
      ? `<p>Prośba wysłana ${escapeHtml(p.asked)} na <b>${escapeHtml(p.email)}</b>. Czekamy, aż rodzic kliknie link w mailu.</p>`
      : `<p>Za osobę niepełnoletnią zgody wyraża rodzic lub opiekun prawny. Wyślemy mu maila z linkiem. Najpierw wpisz i zapisz jego dane w sekcji „Bezpieczeństwo i zdrowie”.</p>`;
  return `<div class="wide">${clauseHtml(true)}${st}
    ${p.done ? "" : `<p><button class="pg-btn" type="button" data-parent>${p.asked ? "Wyślij prośbę jeszcze raz" : "Wyślij prośbę o zgodę do rodzica"}</button>${p.email ? ` <span class="muted small">na ${escapeHtml(p.email)}</span>` : ""}</p>`}
    <p class="pt-info" data-parent-info hidden></p></div>`;
}

function download(name, b64data, mime) {
  const bin = atob(b64data), arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([arr], { type: mime || "application/pdf" }));
  const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1000);
}

const SHORT = [
  [/^Przeczytałem/, "Zgoda na dane osobowe"],
  [/zdrowiu, alergiach/, "Zgoda: zdrowie i dieta"],
  [/^Zgadzam się na przekazanie/, "Zgoda: przekazanie danych"],
];
const shortB = (b) => (SHORT.find(([re]) => re.test(b)) || [0, b])[1].replace(/ \(.*\)$/, "");
const zl = (n) => n == null ? "?" : n.toLocaleString("pl-PL", { maximumFractionDigits: 0 }) + " zł";

function docsHtml(list) {
  const fmt = (d) => d ? d.split("-").reverse().join(".") : "";
  const items = list.map((d) => `<div class="pt-doc">
      <p class="pt-doc-h">${d.rodzaj ? `<span class="pt-badge ok">${escapeHtml(d.rodzaj)}</span> ` : ""}<b>${escapeHtml(d.nazwa)}</b>${d.osobisty ? ` <span class="muted small">(Twój imienny)</span>` : ""}</p>
      ${d.opis ? `<p>${escapeHtml(d.opis)}</p>` : ""}
      <ul class="pt-doc-f">
        ${d.numer ? `<li>Numer: <b>${escapeHtml(d.numer)}</b></li>` : ""}
        ${d.tel ? `<li>Telefon alarmowy: <a href="tel:${escapeHtml(d.tel.replace(/\s/g, ""))}"><b>${escapeHtml(d.tel)}</b></a></li>` : ""}
        ${d.od || d.do ? `<li>Ważne: ${fmt(d.od)}${d.do ? ` do ${fmt(d.do)}` : ""}</li>` : ""}
      </ul>
      ${d.plik ? `<button type="button" class="pg-btn" data-dok="${d.n}">Pobierz dokument</button>` : ""}
    </div>`).join("");
  return `<section class="pt-card">
      <div class="pt-gh"><h2>Dokumenty</h2></div>
      ${items || `<p class="muted">Tu pojawią się polisa ubezpieczeniowa, bilety i inne dokumenty wyjazdu, gdy je dostaniemy.</p>`}
    </section>`;
}

function cardHtml() {
  const d = STATE.data || {}, g = (STATE.moje || {}).grupa || {};
  const dash = (v) => v ? escapeHtml(v) : `<span class="pt-miss">brak</span>`;
  const full = [d.imie, d.drugie_imie, d.nazwisko].filter(Boolean).join(" ");
  const bad = STATE.paszport && STATE.paszport.level === "blad";
  const rows = [
    ["Data urodzenia", dash(d.data_ur)],
    ["Paszport", `${dash(d.paszport_nr)}<br><span class="${bad ? "pt-red" : ""}">ważny do ${dash(d.paszport_do)}${bad ? " · do wymiany" : ""}</span>`],
    ["Telefon", dash(d.telefon)],
    ["Kontakt alarmowy", dash(d.kontakt_alarmowy)],
    ["Zdrowie, dieta, leki", dash(d.dieta)],
    ["Parafia", dash([d.wspolnota, d.wspolnota_nr].filter(Boolean).join(", "))],
    ["Grupa", g.nazwa || g.opiekun ? escapeHtml([g.nazwa, g.opiekun && g.opiekun.kto].filter(Boolean).join(", ")) : `<span class="muted">przydział później</span>`],
  ];
  if (STATE.minor) rows.push(["Rodzic", dash([d.opiekun_imie, d.opiekun_nazwisko, d.opiekun_telefon].filter(Boolean).join(" "))]);
  return `<section class="pt-card pt-karta">
      <div class="pt-gh"><h2>Moja karta wyjazdowa</h2><span class="pt-badge ${STATE.braki.length ? "" : "ok"}">${STATE.braki.length ? `brakuje ${STATE.braki.length}` : "komplet"}</span></div>
      <div class="pt-karta-in">
        <div class="pt-foto" data-foto>${d.f_zdjecie ? `<span class="muted small">wczytuję zdjęcie…</span>` : `<span class="pt-miss">brak zdjęcia</span>`}</div>
        <div><p class="pt-karta-name">${escapeHtml(full)}</p><p class="muted small">${escapeHtml(STATE.id || "")}</p>
          <dl class="pt-dl2">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>
          <p class="small">Kopia paszportu: ${d.f_paszport ? "wgrana, jest w PDF" : `<span class="pt-miss">nie wgrana</span>`}</p>
        </div>
      </div>
      <p><button class="pg-btn" type="button" data-kartaview>Karta do noszenia: podgląd, druk, PDF</button> ${STATE.braki.length ? `<button type="button" class="pt-linkbtn" data-tab="form">Uzupełnij braki</button>` : ""}</p>
      <p class="muted small">Kartkę A4 składasz na cztery, wychodzi pocztówka. Okładka i środek są dla policji, lekarza i obsługi hotelu (polski, angielski, koreański, japoński): kim jesteś, z jaką grupą jedziesz i do kogo dzwonić. Tył jest dla Ciebie: noclegi z adresami dla taksówki, numery alarmowe, ambasady, ubezpieczenie. Noś ją przy sobie, zdjęcie zapisz też w telefonie.</p>
    </section>`;
}

async function loadFoto() {
  const el = app.querySelector("[data-foto]");
  if (!el || !STATE.data.f_zdjecie) return;
  if (STATE._foto) { el.innerHTML = `<img src="${STATE._foto}" alt="Twoje zdjęcie">`; return; }
  try {
    const r = await call("foto", { t: STATE.t });
    if (r.ok && r.data) { STATE._foto = `data:${r.mime};base64,${r.data}`; el.innerHTML = `<img src="${STATE._foto}" alt="Twoje zdjęcie">`; }
  } catch (_) { el.innerHTML = `<span class="muted small">nie udało się wczytać zdjęcia</span>`; }
}

/* ── lista jadących (tylko organizatorzy) ── */
function brShort(list) {
  const m = list.map(shortB).map((x) => x.replace(/^Rodzic lub opiekun prawny: /, "rodzic: ").replace(/ \(.*$/, "").replace(/^Zdrowie, alergie, dieta, stałe leki.*/, "zdrowie").replace(/^Zdjęcie lub skan strony paszportu.*/, "skan paszportu").replace(/^Zdjęcie twarzy.*/, "zdjęcie").replace(/^Imię i nazwisko.*/, "imię jak w paszporcie"));
  return m.slice(0, 4).join(", ") + (m.length > 4 ? ` i ${m.length - 4} więcej` : "");
}
function orgHtml() {
  const o = STATE._org;
  if (!o) return `<section class="pt-card"><p class="muted">Wczytuję listę jadących…</p></section>`;
  if (!o.ok) return `<section class="pt-card"><p>${escapeHtml(o.error || "Nie udało się wczytać listy.")}</p></section>`;
  const f = STATE._orgF || { q: "", tryb: "lista" };
  const L = o.list.filter((x) => x.id || x.nazwisko || x.imie);
  const onList = L.filter((x) => x.naLiscie);
  const cnt = (fn) => onList.filter(fn).length;
  const q = f.q.trim().toLowerCase();
  const pick = L.filter((x) => x.naLiscie)
    .filter((x) => f.tryb !== "braki" || x.braki.length).filter((x) => f.tryb !== "komplet" || !x.braki.length)
    .filter((x) => f.tryb !== "paszport" || x.paszportWymiana).filter((x) => f.tryb !== "nielogowani" || !x.ostatnieWejscie)
    .filter((x) => !q || `${x.imie} ${x.nazwisko} ${x.parafia} ${x.id} ${x.rola} ${x.grupa} ${x.opiekunGrupy}`.toLowerCase().includes(q))
    .sort((a, b) => (a.nazwisko || "").localeCompare(b.nazwisko || "", "pl"));
  const chip = (v, t) => `<button type="button" class="pt-chip${f.tryb === v ? " on" : ""}" data-of="${v}">${t}</button>`;
  const tel = (t) => (t ? `<a href="tel:${escapeHtml(String(t).replace(/\s/g, ""))}">${escapeHtml(t)}</a>` : "");
  const row = (x) => `<tr>
      <td><b>${escapeHtml(x.nazwisko || "")}</b> ${escapeHtml(x.imie || "")}<br><span class="muted small">${escapeHtml(x.id)}${x.rola ? " · " + escapeHtml(x.rola) : ""}</span></td>
      <td>${escapeHtml(x.parafia || "")}${x.nr ? `<br><span class="muted small">wsp. ${escapeHtml(x.nr)}</span>` : ""}</td>
      <td>${x.niepelnoletni === true ? `<span class="pt-tag">niepełnoletni</span>` : x.niepelnoletni === false ? "dorosły" : `<span class="muted">wiek ${escapeHtml(x.wiek)}</span>`}</td>
      <td>${x.braki.length ? `<span class="pt-dot">${x.braki.length}</span> <span class="small" title="${escapeHtml(x.braki.map(shortB).join(", "))}">${escapeHtml(brShort(x.braki))}</span>` : `<span class="pt-dot ok">✓</span>`}${x.paszportWymiana ? `<br><span class="pt-red small">paszport do wymiany</span>` : ""}</td>
      <td>${x.polisa ? escapeHtml(x.polisa) : `<span class="muted">brak</span>`}</td>
      <td class="small">${x.grupa ? escapeHtml(x.grupa) : `<span class="muted">bez grupy</span>`}${x.opiekunGrupy ? `<br>opiekun: <b>${escapeHtml(x.opiekunGrupy)}</b>` : ""}</td>
      <td class="small">${x.linkWyslany ? "link: " + escapeHtml(x.linkWyslany) : `<span class="muted">link nie wysłany</span>`}<br>${x.ostatnieWejscie ? "był: " + escapeHtml(x.ostatnieWejscie) : `<span class="muted">nie logował się</span>`}</td>
      <td class="small">${tel(x.telefon)}${x.email ? `<br>${escapeHtml(x.email)}` : ""}${x.niepelnoletni === true ? `<div class="pt-rodz"><b>rodzic${x.rodzicKto ? ": " + escapeHtml(x.rodzicKto) : ""}</b>${x.rodzicTel || x.rodzicEmail ? `<br>${tel(x.rodzicTel)}${x.rodzicEmail ? `<br>${escapeHtml(x.rodzicEmail)}` : ""}` : `<br><span class="pt-red">brak danych rodzica</span>`}</div>` : ""}</td>
    </tr>`;
  return `<section class="pt-card">
      <div class="pt-gh"><h2>Jadący</h2><span class="muted small">stan z ${escapeHtml(o.kiedy)}</span></div>
      <p class="muted small">Stan formalności dla organizatorów: kto czego jeszcze nie ma i jak się z nim skontaktować. Niczego nie blokuje. Wpłat i danych wrażliwych (PESEL, paszport, zdrowie, adres) tu nie ma.${o.panel ? ` Pełne dane, edycja, eksporty i ustawienia są w <a href="admin.html">panelu organizatorów</a> (logowanie kontem Google).` : ""}</p>
      <div class="pt-sum">
        <div><b>${onList.length}</b><span>jedzie</span></div>
        <div><b>${cnt((x) => !x.braki.length)}</b><span>komplet</span></div>
        <div><b>${cnt((x) => x.braki.length)}</b><span>z brakami</span></div>
        <div><b>${cnt((x) => x.paszportWymiana)}</b><span>paszport do wymiany</span></div>
        <div><b>${cnt((x) => x.niepelnoletni === true)}</b><span>niepełnoletnich</span></div>
        <div><b>${cnt((x) => x.ostatnieWejscie)}</b><span>logowało się</span></div>
        <div><b>${cnt((x) => !x.opiekunGrupy)}</b><span>bez opiekuna grupy</span></div>
      </div>
      <div class="pt-filt">
        <input type="search" placeholder="Szukaj: nazwisko, parafia, grupa, opiekun" value="${escapeHtml(f.q)}" data-oq>
        <div>${chip("lista", "Wszyscy na liście")}${chip("braki", "Z brakami")}${chip("komplet", "Komplet")}${chip("paszport", "Paszport do wymiany")}${chip("nielogowani", "Nie logowali się")}</div>
      </div>
      <p class="muted small">Pokazuję ${pick.length}.</p>
      <div class="pt-tablewrap"><table class="pt-table"><thead><tr><th>Osoba</th><th>Parafia</th><th>Wiek</th><th>Braki</th><th>Polisa</th><th>Grupa i opiekun</th><th>Portal</th><th>Kontakt</th></tr></thead><tbody>${pick.map(row).join("")}</tbody></table></div>
    </section>`;
}

function homeHtml() {
  const m = STATE.moje || { kontakty: [], grupa: {}, wplaty: { lista: [] } };
  const g = m.grupa || {}, w = m.wplaty || { lista: [] };
  const days = Math.ceil((new Date("2027-08-01T00:00:00+02:00") - new Date()) / 86400000);
  const tel = (t) => t ? `<a href="tel:${escapeHtml(t.replace(/\s/g, ""))}">${escapeHtml(t)}</a>` : "";
  const mail = (e) => e ? `<a href="mailto:${escapeHtml(e)}">${escapeHtml(e)}</a>` : "";
  const kontakty = (m.kontakty || []).map((k) => `<li><b>${escapeHtml(k.kto)}</b>${k.rola ? `, ${escapeHtml(k.rola)}` : ""}${k.kiedy ? ` <span class="muted small">(${escapeHtml(k.kiedy)})</span>` : ""}<br>${[tel(k.tel), mail(k.email)].filter(Boolean).join(" · ")}</li>`).join("");
  const op = g.opiekun;
  return `
    ${cardHtml()}
    <section class="pt-card pt-home">
      <div class="pt-gh"><h2>Moja pielgrzymka</h2><span class="pt-badge ok">${days > 0 ? `za ${days} dni` : "w drodze"}</span></div>
      <p class="muted">1–21 sierpnia 2027 · Japonia i Korea · ŚDM Seul. Plan dnia po dniu jest na <a href="index.html#plan">stronie dla jadących</a>.</p>
      ${m.rola ? `<p class="pt-rola">Twoja rola: <b>${escapeHtml(m.rola)}</b>${m.orgUrl ? ` · <a href="${escapeHtml(m.orgUrl)}">Strona organizatorów ↗</a>` : ""}</p>` : ""}
      <div class="pt-tiles">
        <div class="pt-tile"><h3>Moja grupa</h3>${g.nazwa || op ? `<p><b>${escapeHtml(g.nazwa || "")}</b></p>${op ? `<p>Opiekun: <b>${escapeHtml(op.kto)}</b><br>${[tel(op.tel), mail(op.email)].filter(Boolean).join(" · ")}</p>` : ""}${g.pokoj ? `<p class="muted small">${escapeHtml(g.pokoj)}</p>` : ""}` : `<p class="muted">Przydział do grup ogłosimy później. Zobaczysz go tutaj.</p>`}</div>
        ${m.wplaty ? `<div class="pt-tile"><h3>${w.wplacono == null ? "Cena pielgrzymki" : "Moje wpłaty"}</h3>${w.wplacono == null ? (w.cena ? `<p>Cena na osobę: <b>${zl(w.cena)}</b></p>` : "") : `<p>Wpłacone: <b>${zl(w.wplacono)}</b>${w.cena ? ` z ${zl(w.cena)}` : ""}</p>${w.cena ? `<div class="pt-progress"><div style="width:${Math.min(100, Math.round((w.wplacono / w.cena) * 100))}%"></div></div><p>${w.zostalo > 0 ? `Zostało: <b>${zl(w.zostalo)}</b>` : `<b>Opłacone w całości.</b>`}</p>` : ""}${w.lista.length ? `<ul class="pt-wpl">${w.lista.map((x) => `<li>${escapeHtml(x.data)}: ${zl(x.kwota)}${x.rata ? ` <span class="muted small">(${escapeHtml(x.rata)})</span>` : ""}</li>`).join("")}</ul>` : `<p class="muted small">Nie widzimy jeszcze żadnej wpłaty. Wpłaty księgujemy ręcznie, więc mogą pojawić się z opóźnieniem.</p>`}`}</div>` : ""}
      </div>
    </section>
    ${docsHtml(m.dokumenty || [])}
    <section class="pt-card">
      <div class="pt-gh"><h2>Kontakty</h2></div>
      ${kontakty ? `<ul class="pt-kontakty">${kontakty}</ul>` : `<p class="muted">Telefony do kadry i przewodników pojawią się tutaj przed wyjazdem.</p>`}
      <p class="muted small">W nagłym wypadku w Japonii: 110 policja, 119 pogotowie i straż. W Korei: 112 policja, 119 pogotowie i straż. Ambasady, infolinie i co robić, gdy się zgubisz: na Twojej karcie wyjazdowej i w <a href="index.html#awaryjna">pomocy na stronie dla jadących</a>.</p>
    </section>`;
}

function render() {
  const { data, fields, braki, minor } = STATE;
  if (!STATE.tab && /spiewanki/.test(location.hash + location.search)) STATE.tab = "spiew";
  if (!STATE.tab) STATE.tab = braki.length ? "form" : "home";
  try { localStorage.setItem("sdm2027-portal-b", String(braki.length)); } catch (_) {}
  const all = fields.filter((f) => f.req === "all" || (f.req === "minor" && minor === true));
  const done = all.length - braki.length;
  const pct = Math.round((done / Math.max(1, all.length)) * 100);
  const groups = GROUPS.map(([g, title, lead]) => {
    const fs = fields.filter((f) => f.group === g);
    const inner = g === "zgody" && minor === true ? parentBox()
      : g === "zgody" && minor == null ? `<p class="wide">Najpierw wpisz i zapisz datę urodzenia w sekcji „Twoje dane”. Jeśli 1 sierpnia 2027 będziesz mieć 18 lat, zgody zaznaczasz sam. Jeśli nie, wyślemy prośbę o zgodę do rodzica.</p>`
      : fs.map((f) => fieldHtml(f, data[f.key], minor)).join("");
    if (!inner.trim()) return "";
    const missing = fs.filter((f) => braki.includes(f.label)).length;
    return `<section class="pt-card" data-g="${g}">
      <div class="pt-gh"><h2>${escapeHtml(title)}</h2>${missing ? `<span class="pt-badge">brakuje ${missing}</span>` : `<span class="pt-badge ok">gotowe</span>`}</div>
      ${lead ? `<p class="muted">${escapeHtml(lead)}</p>` : ""}
      <div class="pt-grid">${inner}</div>
      ${g === "paszport" ? `<p class="pt-pass ${STATE.paszport ? STATE.paszport.level : ""}" data-passnote${STATE.paszport ? "" : " hidden"}>${STATE.paszport ? escapeHtml(STATE.paszport.text) : ""}</p>` : ""}
      ${g !== "pliki" && !(g === "zgody" && minor !== false) ? `<p class="pt-save"><button class="pg-btn" type="button" data-save="${g}">Zapisz</button> <span class="pt-saved" data-saved="${g}"></span></p>` : ""}
    </section>`;
  }).join("");
  const ro = fields.filter((f) => !f.edit && data[f.key]);
  const form = `
    <section class="pt-hello pt-hello-form">
      <div class="pt-progress"><div style="width:${pct}%"></div></div>
      <p class="pt-progtxt">${braki.length ? `Masz już <b>${done} z ${all.length}</b>. Brakuje jeszcze:` : `<b>Komplet. Dziękujemy!</b> Jeśli coś się zmieni, popraw to tutaj.`}</p>
      ${braki.length ? `<ul class="pt-braki">${braki.map((b) => `<li>${escapeHtml(shortB(b))}</li>`).join("")}</ul>` : ""}
      ${STATE.paszport && STATE.paszport.level === "blad" ? `<p class="pt-pass blad">${escapeHtml(STATE.paszport.text)}</p>` : ""}
      ${minor ? `<p class="pt-minor">W dniu wylotu będziesz mieć mniej niż 18 lat, więc potrzebujemy też danych rodzica lub opiekuna, jego zgód (przyjdą mailem do rodzica) i podpisanej zgody na wyjazd.</p>` : ""}
      ${ro.length ? `<div class="pt-ros">${ro.map((f) => fieldHtml(f, data[f.key], minor)).join("")}</div>` : ""}
    </section>
    ${groups}`;
  app.innerHTML = `
    <section class="pt-hello">
      <p class="kicker">Portal uczestnika</p>
      <h1>Cześć${data.imie ? ", " + escapeHtml(data.imie) : ""}!</h1>
      <nav class="pt-tabs" role="tablist">
        <button type="button" role="tab" data-tab="home" aria-selected="${STATE.tab === "home"}">Moja pielgrzymka</button>
        <button type="button" role="tab" data-tab="spiew" aria-selected="${STATE.tab === "spiew"}">Śpiewanki</button>
        ${STATE.moje && STATE.moje.organizator ? `<button type="button" role="tab" data-tab="org" aria-selected="${STATE.tab === "org"}">Jadący</button>` : ""}
        <button type="button" role="tab" data-tab="form" aria-selected="${STATE.tab === "form"}">Formalności${braki.length ? ` <span class="pt-dot" aria-label="brakuje ${braki.length}">${braki.length}</span>` : ` <span class="pt-dot ok">✓</span>`}</button>
      </nav>
    </section>
    ${STATE.tab === "home" ? homeHtml() : STATE.tab === "org" ? orgHtml() : STATE.tab === "spiew" ? `<div id="sp-root"></div>` : form}`;
  outBtn.hidden = false;
  app.classList.toggle("pt-wide", STATE.tab === "org" || STATE.tab === "spiew");
  app.querySelectorAll("[data-tab]").forEach((b) => b.addEventListener("click", () => { STATE.tab = b.dataset.tab; render(); window.scrollTo(0, 0); }));
  const kv = app.querySelector("[data-kartaview]");
  if (kv) kv.addEventListener("click", () => openKarta(kv));
  const kb = app.querySelector("[data-karta]");
  if (kb) kb.addEventListener("click", async () => {
    const old = kb.textContent; kb.disabled = true; kb.textContent = "Przygotowuję PDF…";
    try { const r = await call("karta", { t: STATE.t }); if (!r.ok) throw new Error(r.error); download(r.name, r.data); }
    catch (e) { alert("Nie udało się: " + e.message); }
    kb.disabled = false; kb.textContent = old;
  });
  app.querySelectorAll("[data-dok]").forEach((b) => b.addEventListener("click", async () => {
    const old = b.textContent; b.disabled = true; b.textContent = "Pobieram…";
    try { const r = await call("dok", { t: STATE.t, n: Number(b.dataset.dok) }); if (!r.ok) throw new Error(r.error); download(r.name, r.data, r.mime); }
    catch (e) { alert("Nie udało się: " + e.message); }
    b.disabled = false; b.textContent = old;
  }));
  if (STATE.tab === "home") loadFoto();
  if (STATE.tab === "spiew") import("./spiewanki.js").then((m) => m.mountSpiewanki(app.querySelector("#sp-root"), call, STATE.t));
  if (STATE.tab === "org") {
    if (!STATE._org) call("orgList", { t: STATE.t }).then((r) => { STATE._org = r; render(); }).catch(() => { STATE._org = { ok: false, error: "Brak połączenia." }; render(); });
    app.querySelectorAll("[data-of]").forEach((b) => b.addEventListener("click", () => { STATE._orgF = { ...(STATE._orgF || { q: "" }), tryb: b.dataset.of }; render(); }));
    app.querySelectorAll("[data-kid]").forEach((b) => b.addEventListener("click", async () => {
      const old = b.textContent; b.disabled = true; b.textContent = "…";
      try { const r = await call("karta", { t: STATE.t, id: b.dataset.kid }); if (!r.ok) throw new Error(r.error); download(r.name, r.data); }
      catch (e) { alert("Nie udało się: " + e.message); }
      b.disabled = false; b.textContent = old;
    }));
    const info = app.querySelector("[data-set-info]");
    const setIt = async (key, value) => { info.textContent = "Zapisuję…"; try { const r = await call("setSetting", { t: STATE.t, key, value }); if (!r.ok) throw new Error(r.error); STATE._org.settings = r.settings; info.textContent = "Zapisane. Uczestnicy zobaczą zmianę po odświeżeniu portalu."; } catch (e) { info.textContent = "Nie udało się: " + e.message; } };
    app.querySelectorAll("[data-set]").forEach((c) => c.addEventListener("change", () => setIt(c.dataset.set, c.checked)));
    const cs = app.querySelector("[data-cena-save]"); if (cs) cs.addEventListener("click", () => setIt("cenaOficjalna", app.querySelector("[data-cena]").value));
    const oq = app.querySelector("[data-oq]");
    if (oq) oq.addEventListener("input", () => { STATE._orgF = { ...(STATE._orgF || { tryb: "lista" }), q: oq.value }; clearTimeout(STATE._oqT); STATE._oqT = setTimeout(() => { render(); const n = app.querySelector("[data-oq]"); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); });
  }
  if (STATE.tab === "form") bind();
}

function collect(g) {
  const out = {};
  app.querySelectorAll(`[data-g="${g}"] [data-k]`).forEach((el) => {
    out[el.dataset.k] = el.hasAttribute("data-multi") ? [...el.querySelectorAll("input:checked")].map((x) => x.value) : el.type === "checkbox" ? el.checked : el.disabled && el.dataset.none ? el.dataset.none : el.value;
  });
  return out;
}

function passNote(d) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d || "")) return null;
  if (d < "2028-02-01") return { level: "blad", text: `Paszport jest ważny do ${d}. Musi być ważny co najmniej 6 miesięcy od wylotu, czyli do 1 lutego 2028. Musisz wymienić paszport przed wyjazdem. Gdy dostaniesz nowy, wpisz tu jego numer i datę i wgraj nowy skan.` };
  return null;
}

// „Zgoda wyrażona 8.12.2026 o 21:12 przez …”. kto = "uczestnik" (patrzy sam uczestnik) albo "rodzic" (patrzy rodzic).
function zgodaLine(z, kto) {
  if (!z) return "";
  const d = z.data ? z.data.split("-").map(Number) : null;
  const kiedy = d ? `${d[2]}.${d[1]}.${d[0]}${z.godz ? " o " + z.godz : ""}` : "przed uruchomieniem portalu (data nieznana)";
  const przez = z.rodzic ? (kto === "rodzic" ? "przez Ciebie jako rodzica lub opiekuna" : `przez rodzica lub opiekuna (${escapeHtml(z.rodzic)})`) : kto === "rodzic" ? "przez uczestnika" : "przez Ciebie";
  return `<span class="pt-zgoda">✓ Zgoda wyrażona ${kiedy} ${przez}.</span>`;
}

function peselInfo(p, dob) {
  const t = String(p || "").replace(/\s/g, "");
  if (!t || /^brak$/i.test(t)) return "";
  if (!/^\d{11}$/.test(t)) return "PESEL musi mieć 11 cyfr.";
  const w = [1, 3, 7, 9, 1, 3, 7, 9, 1, 3];
  const sum = w.reduce((a, x, i) => a + x * Number(t[i]), 0);
  if ((10 - (sum % 10)) % 10 !== Number(t[10])) return "Ten PESEL ma błędną cyfrę kontrolną.";
  let y = Number(t.slice(0, 2)), m = Number(t.slice(2, 4));
  if (m > 20 && m <= 32) { y += 2000; m -= 20; } else y += 1900;
  const d = `${y}-${String(m).padStart(2, "0")}-${t.slice(4, 6)}`;
  if (dob && dob !== d) return `PESEL wskazuje datę urodzenia ${d}, a wpisana jest ${dob}. Sprawdź oba pola i popraw to, które jest błędne.`;
  return "";
}

function bind() {
  const pe = app.querySelector('[data-k="pesel"]'), du2 = app.querySelector('[data-k="data_ur"]');
  if (pe) {
    const note = document.createElement("p"); note.className = "pt-pass blad"; note.hidden = true; pe.closest("label").after(note);
    const chk = () => {
      const m = peselInfo(pe.value, du2 && du2.value); note.textContent = m; note.hidden = !m; pe.closest("label").classList.toggle("pt-bad", !!m);
      if (du2) du2.closest("label").classList.toggle("pt-bad", /^PESEL wskazuje/.test(m)); // niezgodność: świeci też data urodzenia
    };
    pe.addEventListener("input", chk); if (du2) du2.addEventListener("change", chk); chk();
  }
  app.querySelectorAll("[data-pick]").forEach((sel) => {
    const inp = sel.parentElement.querySelector("input[data-k]");
    sel.addEventListener("change", () => {
      if (sel.value === "__inna") { inp.hidden = false; inp.value = ""; inp.focus(); }
      else { inp.hidden = true; inp.value = sel.value; }
    });
  });
  const pd = app.querySelector('[data-k="paszport_do"]'), pnEl = app.querySelector("[data-passnote]");
  if (pd && STATE.paszport && STATE.paszport.level === "blad") pd.closest("label").classList.add("pt-bad");
  if (pd && pnEl) pd.addEventListener("change", () => {
    const n = passNote(pd.value);
    pnEl.hidden = !n; pnEl.className = "pt-pass " + (n ? n.level : ""); pnEl.textContent = n ? n.text : "";
    pd.closest("label").classList.toggle("pt-bad", !!n);
  });
  const du = app.querySelector('[data-k="data_ur"]');
  if (du) du.addEventListener("change", () => {
    const m = minorFrom(du.value);
    app.querySelectorAll("[data-minor]").forEach((el) => (el.hidden = m !== true));
  });
  const pb = app.querySelector("[data-parent]");
  if (pb) pb.addEventListener("click", async () => {
    const info = app.querySelector("[data-parent-info]"); pb.disabled = true;
    try {
      const r = await call("parentAsk", { t: STATE.t });
      info.textContent = r.ok ? r.info : r.error;
      if (r.ok) { const me = await call("me", { t: STATE.t }); if (me.ok) { STATE = { t: STATE.t, tab: STATE.tab, ...me }; render(); const i2 = app.querySelector("[data-parent-info]"); if (i2) { i2.textContent = r.info; i2.hidden = false; } return; } }
    } catch (_) { info.textContent = "Nie udało się połączyć. Spróbuj za chwilę."; }
    info.hidden = false; pb.disabled = false;
  });
  app.querySelectorAll("[data-pdf]").forEach((b) => b.addEventListener("click", async () => {
    const old = b.textContent; b.disabled = true; b.textContent = "Przygotowuję PDF…";
    try {
      const r = await call("consentPdf", STATE.t ? { t: STATE.t } : { r: STATE.r });
      if (!r.ok) throw new Error(r.error);
      download(r.name, r.data);
    } catch (e) { alert("Nie udało się: " + e.message); }
    b.disabled = false; b.textContent = old;
  }));
  app.querySelectorAll("[data-save]").forEach((b) => b.addEventListener("click", async () => {
    const g = b.dataset.save, s = app.querySelector(`[data-saved="${g}"]`);
    b.disabled = true; s.textContent = "Zapisuję…";
    const data = collect(g);
    try {
      const r = await call("save", { t: STATE.t, data });
      if (!r.ok) throw new Error(r.error);
      if (r.warn) { alert(r.warn); delete data.pesel; }
      Object.assign(STATE.data, data); if (r.zgody) STATE.zgody = r.zgody; STATE.braki = r.braki; STATE.minor = r.minor; if (r.parent) STATE.parent = r.parent; STATE.paszport = r.paszport || null;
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

/* ── rodzic: zgody z linku w mailu (#r=kod) ── */
async function renderParent(r) {
  app.innerHTML = `<p class="muted">Sprawdzam link…</p>`;
  let d;
  try { d = await call("parentMe", { r }); } catch (_) { app.innerHTML = `<section class="pt-card"><h1>Brak połączenia</h1><p>Odśwież stronę za chwilę.</p></section>`; return; }
  if (!d.ok) { app.innerHTML = `<section class="pt-card"><h1>Link nieaktualny</h1><p>Poproście dziecko, żeby w portalu wysłało prośbę jeszcze raz.</p></section>`; return; }
  STATE = { r, t: "" };
  const kid = escapeHtml(`${d.kid.imie || ""} ${d.kid.nazwisko || ""}`.trim());
  const all = Object.values(d.consents).every(Boolean);
  app.innerHTML = `
    <section class="pt-hello">
      <p class="kicker">Zgoda rodzica</p>
      <h1>${kid}</h1>
      <p>Pielgrzymka do Japonii i Korei na ŚDM Seul 2027, 1–21 sierpnia 2027.</p>
      ${all ? `<p class="pt-ok"><b>Zgody są zapisane.</b> Dziękujemy. Możecie je tu w każdej chwili wycofać.</p>` : ""}
    </section>
    <section class="pt-card">
      <h2>Zgody na dane osobowe</h2>
      ${clauseHtml(false).replace(" open>", ">")}
      <div class="pt-grid">${Object.keys(d.consents).map((k) => `<label class="pt-check wide"><input type="checkbox" data-c="${k}"${d.consents[k] ? " checked" : ""}> <span>${escapeHtml(d.labels[k])} <i>(w imieniu dziecka: ${kid})</i>${d.consents[k] ? zgodaLine(d.zgody && d.zgody[k], "rodzic") : ""}</span></label>`).join("")}</div>
      <p class="pt-save"><button class="pg-btn" type="button" id="pc-save">Zapisz zgody</button> <span class="pt-saved" id="pc-info"></span></p>
    </section>
    <section class="pt-card">
      <h2>Zgoda na wyjazd</h2>
      <p>1. Pobierzcie zgodę z danymi dziecka. 2. Podpiszcie ją odręcznie (potem zdjęcie albo skan) albo elektronicznie: podpisem zaufanym na gov.pl lub kwalifikowanym (wtedy wgrywacie podpisany PDF). 3. Wgrajcie ją tutaj.</p>
      <p><button type="button" class="pg-btn" data-pdf>Pobierz zgodę do podpisu (PDF)</button></p>
      <p>${d.zgodaPlik ? `<b>Zgoda jest już wgrana.</b> ` : ""}<label class="pt-filebtn">${d.zgodaPlik ? "Wgraj ponownie" : "Wgraj podpisaną zgodę"}<input type="file" id="pc-file" accept="image/*,application/pdf" hidden></label> <span class="pt-prog" id="pc-prog"></span></p>
    </section>`;
  document.getElementById("pc-save").addEventListener("click", async (e) => {
    const b = e.target, info = document.getElementById("pc-info"); b.disabled = true; info.textContent = "Zapisuję…";
    const consents = {}; app.querySelectorAll("[data-c]").forEach((x) => (consents[x.dataset.c] = x.checked));
    try {
      const res = await call("parentConsent", { r, consents }); info.textContent = res.ok ? (res.changed ? "Zapisane. Dziękujemy!" : "Bez zmian.") : res.error;
      if (res.ok && res.zgody) app.querySelectorAll("[data-c]").forEach((x) => { const sp = x.parentElement.querySelector(".pt-zgoda"); if (sp) sp.remove(); if (x.checked) x.nextElementSibling.insertAdjacentHTML("beforeend", zgodaLine(res.zgody[x.dataset.c], "rodzic")); });
    }
    catch (_) { info.textContent = "Nie udało się połączyć."; }
    b.disabled = false;
  });
  document.getElementById("pc-file").addEventListener("change", async (e) => {
    const file = e.target.files && e.target.files[0]; if (!file) return;
    const prog = document.getElementById("pc-prog"); prog.textContent = "Wysyłam…";
    try { const { data, mime } = await prepare(file); const res = await call("upload", { r, key: "f_zgoda", mime, data }); if (!res.ok) throw new Error(res.error); prog.textContent = "Wgrane. Dziękujemy!"; }
    catch (err) { prog.textContent = "Nie udało się: " + err.message; }
  });
  app.querySelectorAll("[data-pdf]").forEach((b) => b.addEventListener("click", async () => {
    const old = b.textContent; b.disabled = true; b.textContent = "Przygotowuję PDF…";
    try { const res = await call("consentPdf", { r }); if (!res.ok) throw new Error(res.error); download(res.name, res.data); }
    catch (err) { alert("Nie udało się: " + err.message); }
    b.disabled = false; b.textContent = old;
  }));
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
  const pr = location.hash.match(/r=([A-Za-z0-9]{20,})/);
  if (pr) return renderParent(pr[1]);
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

// Pole z guzikiem BRAK: zaznaczony = pole tekstowe wygaszone i zapisuje się „brak”.
document.addEventListener("change", (e) => {
  const cb = e.target.closest && e.target.closest("[data-none-for]");
  if (!cb) return;
  const ta = document.getElementById("f-" + cb.dataset.noneFor);
  if (!ta) return;
  ta.disabled = cb.checked;
  if (cb.checked) ta.value = ""; else ta.focus();
});

/* ── Karta do noszenia (do złożenia na cztery): podgląd, druk, PDF ── */
async function openKarta(btn) {
  const old = btn.textContent; btn.disabled = true; btn.textContent = "Wczytuję kartę…";
  let K;
  try { K = await call("kartaDane", { t: STATE.t }); if (!K.ok) throw new Error(K.error); }
  catch (e) { alert("Nie udało się: " + e.message); btn.disabled = false; btn.textContent = old; return; }
  btn.disabled = false; btn.textContent = old;
  const img = app.querySelector("[data-foto] img");
  openKartaView(K, img ? img.src : "", { returnFocus: btn, note: "Kopię paszportu pobierzesz osobno w zakładce Formalności." });
}
