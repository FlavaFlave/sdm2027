// Widok „Koordynacja” na stronie jadących (#koordynacja): stan formalności grupy dla osób z rolą organizatora.
// Dane daje Portal.gs (akcja orgList) po sprawdzeniu tokenu i roli na serwerze. Bez roli nic nie zobaczysz.
import { escapeHtml } from "./util.js";

const SHORT = [
  [/^Przeczytałem/, "Zgoda na dane osobowe"],
  [/zdrowiu, alergiach/, "Zgoda: zdrowie i dieta"],
  [/^Zgadzam się na przekazanie/, "Zgoda: przekazanie danych"],
];
const shortB = (b) => (SHORT.find(([re]) => re.test(b)) || [0, b])[1].replace(/ \(.*\)$/, "");
function brShort(list) {
  const m = list.map(shortB).map((x) => x.replace(/^Rodzic lub opiekun prawny: /, "rodzic: ").replace(/ \(.*$/, "").replace(/^Zdrowie, alergie, dieta, stałe leki.*/, "zdrowie").replace(/^Zdjęcie lub skan strony paszportu.*/, "skan paszportu").replace(/^Zdjęcie twarzy.*/, "zdjęcie").replace(/^Imię i nazwisko.*/, "imię jak w paszporcie"));
  return m.slice(0, 4).join(", ") + (m.length > 4 ? ` i ${m.length - 4} więcej` : "");
}

export function mountKoordynacja(root, call, t) {
  if (!document.querySelector('link[href="css/portal.css"]')) { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "css/portal.css"; document.head.appendChild(l); }
  const S = { o: null, f: { q: "", tryb: "lista" }, timer: 0 };
  let orgUrl = ""; try { orgUrl = localStorage.getItem("sdm2027-org-url") || ""; } catch (_) {}

  const head = (inner) => `<section class="pt-card ko-card"><p class="kicker">Koordynacja · tylko dla osób z rolą</p>${inner}</section>`;

  function html() {
    const o = S.o;
    if (!t) return head(`<h1>Koordynacja</h1><p>Wejdź najpierw do zakładki <a href="portal.html">Moje sprawy</a> swoim osobistym linkiem z maila. Ta część otwiera się tylko osobom, którym organizatorzy przydzielili rolę.</p>`);
    if (!o) return head(`<h1>Koordynacja</h1><p class="muted">Wczytuję stan grupy…</p>`);
    if (!o.ok && o.need === "deklaracja") return head(`<h1>Deklaracja poufności</h1><p>Zanim zobaczysz dane kontaktowe uczestników, potwierdź raz tę deklarację. Zapisze się z datą.</p>
      <p class="ko-dekl">${escapeHtml(o.tekst || "")}</p>
      <label class="pt-check"><input type="checkbox" data-dekl> <span>Akceptuję deklarację poufności</span></label>
      <p><button class="pg-btn" type="button" data-dekl-ok disabled>Potwierdzam</button> <span class="muted small" data-dekl-info></span></p>`);
    if (!o.ok) return head(`<h1>Koordynacja</h1><p>${escapeHtml(o.error || "Nie udało się wczytać.")}</p>`);
    const f = S.f, q = f.q.trim().toLowerCase();
    const onList = o.list.filter((x) => (x.id || x.nazwisko || x.imie) && x.naLiscie);
    const cnt = (fn) => onList.filter(fn).length;
    const pick = onList
      .filter((x) => f.tryb !== "braki" || x.braki.length).filter((x) => f.tryb !== "komplet" || !x.braki.length)
      .filter((x) => f.tryb !== "paszport" || x.paszportWymiana).filter((x) => f.tryb !== "nielogowani" || !x.ostatnieWejscie)
      .filter((x) => !q || `${x.imie} ${x.nazwisko} ${x.parafia} ${x.id} ${x.rola} ${x.grupa} ${x.opiekunGrupy}`.toLowerCase().includes(q))
      .sort((a, b) => (a.nazwisko || "").localeCompare(b.nazwisko || "", "pl"));
    const chip = (v, txt) => `<button type="button" class="pt-chip${f.tryb === v ? " on" : ""}" data-of="${v}">${txt}</button>`;
    const tel = (x) => (x ? `<a href="tel:${escapeHtml(String(x).replace(/\s/g, ""))}">${escapeHtml(x)}</a>` : "");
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
    return head(`
      <div class="pt-gh"><h1>Koordynacja</h1><span class="muted small">stan z ${escapeHtml(o.kiedy)}</span></div>
      <p class="muted small">Formalności grupy: kto czego jeszcze nie ma i jak się z nim skontaktować. Wpłat i danych wrażliwych (PESEL, paszport, zdrowie, adres) tu nie ma.${o.panel ? ` Pełne dane, edycja i eksporty są w <a href="admin.html">Administracji</a> (logowanie kontem Google).` : ""}${orgUrl ? ` Budżet, checklista i zbiórka są na razie na <a href="${escapeHtml(orgUrl)}">dawnej stronie organizatorów</a>.` : ""}</p>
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
        <div>${chip("lista", "Wszyscy")}${chip("braki", "Z brakami")}${chip("komplet", "Komplet")}${chip("paszport", "Paszport do wymiany")}${chip("nielogowani", "Nie logowali się")}</div>
      </div>
      <p class="muted small">Pokazuję ${pick.length}.</p>
      <div class="pt-tablewrap"><table class="pt-table"><thead><tr><th>Osoba</th><th>Parafia</th><th>Wiek</th><th>Braki</th><th>Polisa</th><th>Grupa i opiekun</th><th>Moje sprawy</th><th>Kontakt</th></tr></thead><tbody>${pick.map(row).join("")}</tbody></table></div>`);
  }

  function render() {
    root.innerHTML = html();
    const dk = root.querySelector("[data-dekl]"), dkb = root.querySelector("[data-dekl-ok]");
    if (dk) dk.addEventListener("change", () => { dkb.disabled = !dk.checked; });
    if (dkb) dkb.addEventListener("click", async () => {
      dkb.disabled = true; const info = root.querySelector("[data-dekl-info]"); info.textContent = "Zapisuję…";
      try { const r = await call("orgDeklaracja", { t, akceptuje: true }); if (!r.ok) { info.textContent = r.error; dkb.disabled = false; return; } S.o = null; render(); load(); }
      catch (_) { info.textContent = "Brak połączenia. Spróbuj za chwilę."; dkb.disabled = false; }
    });
    root.querySelectorAll("[data-of]").forEach((b) => b.addEventListener("click", () => { S.f.tryb = b.dataset.of; render(); }));
    const oq = root.querySelector("[data-oq]");
    if (oq) oq.addEventListener("input", () => { S.f.q = oq.value; clearTimeout(S.timer); S.timer = setTimeout(() => { render(); const n = root.querySelector("[data-oq]"); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); });
  }

  function load() {
    call("orgList", { t }).then((r) => {
      S.o = r;
      if (!r.ok && /tylko dla organizatorów|nieznany link/.test(r.error || "")) { try { localStorage.removeItem("sdm2027-org"); } catch (_) {} }
      render();
    }).catch(() => { S.o = { ok: false, error: "Brak połączenia. Sprawdź internet i odśwież stronę." }; render(); });
  }
  render();
  if (t) load();
}
