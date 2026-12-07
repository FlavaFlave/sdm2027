/**
 * Zakładka „Hotele i kadra”: hotele przypisane do konkretnych nocy i kadra przypisana do dni.
 * Kwoty wpisuje się z palca; od razu wchodzą do kosztu wyjazdu (js/cost.js, applyDated).
 * Zapis: w tej przeglądarce (localStorage) oraz plik .json do przekazania innym.
 */
import { escapeHtml, formatZl } from "./util.js";
import { isoRange, toZl, rates } from "./cost.js";

const NIGHTS = isoRange("2027-08-02", "2027-08-19");      // noc z 2 na 3.08 … z 19 na 20.08
const DAYS = isoRange("2027-08-02", "2027-08-20");
const CUR = [["PLN", "zł"], ["JPY", "¥ jen"], ["KRW", "₩ won"], ["USD", "$ dolar"], ["EUR", "€ euro"]];
const SYM = { PLN: "zł", JPY: "¥", KRW: "₩", USD: "$", EUR: "€" };
const STAT = [["zalozenie", "założenie z budżetu"], ["potwierdzone", "potwierdzone"], ["wstepne", "wstępnie uzgodnione"], ["niepewne", "niepewne, do negocjacji"]];
const UNIT = [["os_noc", "za osobę / noc"], ["pokoj_noc", "za pokój / noc"], ["grupa_noc", "za całą grupę / noc"]];

const dm = (iso) => `${Number(iso.slice(8, 10))}.08`;
const nightLabel = (iso) => { const n = new Date(Date.parse(iso + "T00:00:00Z") + 86400000).toISOString().slice(0, 10); return `${dm(iso)}/${dm(n)}`; };
const opt = (list, v) => list.map(([k, t]) => `<option value="${k}"${k === v ? " selected" : ""}>${escapeHtml(t)}</option>`).join("");
const dateOpts = (list, v, lab) => list.map((d) => `<option value="${d}"${d === v ? " selected" : ""}>${lab(d)}</option>`).join("");
const numVal = (v) => (v === "" || v == null ? "" : String(v));
const zl0 = (n) => formatZl(n, 0);

export function renderKalendarz(root, ctx) {
  if (!root) return;
  const { cost, model, days, dated, deltaPerOs, onChange } = ctx;
  const D = cost.dated || { nights: {}, kadraRows: [], kadraTotal: 0, kadraBefore: 0, changedLines: new Set() };
  const dayByIso = Object.fromEntries((days || []).map((d) => [d.data, d]));
  const n = cost.n;

  // wiersze: wpisy zmienione przez organizatorów + założenia z budżetu dla pozostałych nocy
  const runs = [];
  NIGHTS.forEach((d) => {
    const x = D.nights[d];
    if (!x || x.src !== "budżet") return;
    const last = runs[runs.length - 1];
    const prev = last && isoRange(last.do, d).length === 2 && last.line === x.line && Math.abs(last.zl - x.zl) < 0.01;
    if (prev) last.do = d; else runs.push({ od: d, do: d, line: x.line, zl: x.zl });
  });
  const assumed = runs.map((r) => ({
    od: r.od, do: r.do, nazwa: String((dayByIso[r.od] && dayByIso[r.od].nocleg) || "").replace(/\s*\d\/\d\s*$/, ""),
    kwota: Math.round(r.zl * 100) / 100, waluta: "PLN", jednostka: "os_noc", uwagi: "", _zal: true,
  }));
  const all = [...(dated.hotele || []).map((h, i) => ({ ...h, _i: i })), ...assumed.map((h, j) => ({ ...h, _j: j }))].sort((a, b) => a.od.localeCompare(b.od));
  const hotelRows = all.map((h) => {
    const nn = isoRange(h.od, h.do).length;
    const zl = toZl(h.kwota, h.waluta, model);
    const per = h.jednostka === "grupa_noc" ? zl / Math.max(1, n) : h.jednostka === "pokoj_noc" ? zl / Math.max(1, Number(h.osob_w_pokoju) || 1) : zl;
    const key = h._zal ? `data-hz="${h._j}"` : `data-h="${h._i}"`;
    return `<tr ${key} class="${h._zal ? "kl-zal" : "kl-own"}">
      <td><select data-f="od" aria-label="Od nocy">${dateOpts(NIGHTS, h.od, nightLabel)}</select></td>
      <td><select data-f="do" aria-label="Do nocy">${dateOpts(NIGHTS, h.do, nightLabel)}</select></td>
      <td><input data-f="nazwa" value="${escapeHtml(h.nazwa || "")}" placeholder="np. NIYE Isahaya" aria-label="Hotel"></td>
      <td><input data-f="kwota" type="number" min="0" step="any" value="${numVal(h.kwota)}" aria-label="Cena">${(h.waluta || "PLN") !== "PLN" && h.kwota !== "" ? `<span class="kl-conv">= ${zl0(zl)}</span>` : ""}</td>
      <td><select data-f="waluta" aria-label="Waluta">${opt(CUR, h.waluta || "PLN")}</select></td>
      <td><select data-f="jednostka" aria-label="Za co">${opt(UNIT, h.jednostka || "os_noc")}</select>
        ${h.jednostka === "pokoj_noc" ? `<label class="kl-mini">osób w pokoju <input data-f="osob_w_pokoju" type="number" min="1" step="1" value="${numVal(h.osob_w_pokoju || 2)}"></label>` : ""}</td>
      <td><input data-f="uwagi" value="${escapeHtml(h.uwagi || "")}" placeholder="z wyżywieniem? link, kontakt" aria-label="Uwagi"></td>
      <td class="num">${zl0(per)}</td>
      <td class="num">${nn}</td>
      <td class="num">${zl0(per * nn * n)}</td>
      <td>${h._zal ? `<span class="kl-tag">założenie z budżetu</span>` : `<span class="kl-tag on">zmienione</span> <button type="button" class="btn-link" data-del-h="${h._i}" title="Wróć do założenia z budżetu">cofnij</button>`}</td>
    </tr>`;
  }).join("");

  const nightRows = NIGHTS.map((d) => {
    const x = D.nights[d];
    const plan = (dayByIso[d] && dayByIso[d].nocleg) || "";
    const src = x ? (x.src === "kalendarz" ? `<span class="kl-tag on">${escapeHtml(x.hotel.nazwa || "hotel z kalendarza")}</span>` : `<span class="kl-tag">budżet</span>`) : `<span class="kl-tag off">poza budżetem noclegów</span>`;
    return `<tr><td>${nightLabel(d)}</td><td>${escapeHtml(plan)}</td><td>${src}</td><td class="num">${x ? zl0(x.zl) : "–"}</td></tr>`;
  }).join("");

  const changedK = (dated.kadra || []).length > 0;
  const seeds = (ctx.seedKadra || []);
  const kRows = changedK ? (D.kadraRows || []) : (ctx.seedRows || []);
  const kadraCards = kRows.map((r, i) => `
    <div class="kl-card${changedK ? "" : " kl-zal"}" data-k="${i}">
      <div class="kl-grid">
        <label>Osoba<input data-f="osoba" value="${escapeHtml(r.osoba || "")}" placeholder="np. Dorota Hałasa"></label>
        <label>Rola<input data-f="rola" value="${escapeHtml(r.rola || "")}" placeholder="przewodnik, pilot, tłumacz"></label>
        <label>Od dnia<select data-f="od">${dateOpts(DAYS, r.od, dm)}</select></label>
        <label>Do dnia<select data-f="do">${dateOpts(DAYS, r.do, dm)}</select></label>
        <label>Honorarium<input data-f="honorarium" type="number" min="0" step="any" value="${numVal(r.honorarium)}"></label>
        <label>Waluta<select data-f="waluta">${opt(CUR, r.waluta || "PLN")}</select></label>
        <label>Honorarium liczone<select data-f="honorarium_typ">${opt([["dzien", "za każdy dzień"], ["calosc", "za całość"]], r.honorarium_typ || "dzien")}</select></label>
        <label>Nocleg<select data-f="nocleg">${opt([["jak_grupa", "w hotelu grupy (cena z kalendarza)"], ["wlasny", "własna kwota za noc"], ["brak", "nie potrzebuje noclegu"]], r.nocleg || "jak_grupa")}</select></label>
        ${r.nocleg === "wlasny" ? `<label>Nocleg za noc<input data-f="nocleg_kwota" type="number" min="0" step="any" value="${numVal(r.nocleg_kwota)}"></label>
        <label>Waluta noclegu<select data-f="waluta_noc">${opt(CUR, r.waluta_noc || "PLN")}</select></label>` : ""}
        <label>Liczba nocy<input data-f="noce" type="number" min="0" step="1" value="${numVal(r.noce)}" placeholder="auto: ${Math.max(0, r.nDays - 1)}"></label>
        <label>Wyżywienie zł / dzień<input data-f="wyzywienie" type="number" min="0" step="any" value="${numVal(r.wyzywienie)}" placeholder="${Number(model.wyzywienie_kadry_dzien) || 112.5}"></label>
        <label>Inne (dojazdy, przygotowanie)<input data-f="inne" type="number" min="0" step="any" value="${numVal(r.inne)}"></label>
        <label>Waluta „inne”<select data-f="waluta_inne">${opt(CUR, r.waluta_inne || "PLN")}</select></label>
        <label>Status honorarium<select data-f="status_hon" class="st-${r.status_hon || "zalozenie"}">${opt(STAT, r.status_hon || (changedK ? "wstepne" : "zalozenie"))}</select></label>
        <label>Telefon<input data-f="telefon" type="tel" value="${escapeHtml(r.telefon || "")}" placeholder="+81 90-…"></label>
        <label>E-mail<input data-f="email" type="email" value="${escapeHtml(r.email || "")}" placeholder="adres@…"></label>
        <label class="kl-wide">Notatka dla zespołu<textarea data-f="notatka" rows="2" class="${r.notatka ? "has-note" : ""}" placeholder="np. honorarium do potwierdzenia po rozmowie 12.12; mówi po japońsku i angielsku">${escapeHtml(r.notatka || "")}</textarea></label>
        <label class="kl-check"><input type="checkbox" data-f="awaryjny"${r.awaryjny ? " checked" : ""}> pokaż jadącym jako kontakt awaryjny (${dm(r.od)}–${dm(r.do)})</label>
      </div>
      <p class="kl-sum">${r.status_hon && r.status_hon !== "zalozenie" && r.status_hon !== "potwierdzone" ? `<span class="kl-tag warn">${r.status_hon === "niepewne" ? "honorarium niepewne" : "honorarium wstępne"}</span> ` : r.status_hon === "potwierdzone" ? `<span class="kl-tag ok">potwierdzone</span> ` : ""}${r.nDays} ${r.nDays === 1 ? "dzień" : "dni"}, ${r.nNights} ${r.nNights === 1 ? "noc" : "nocy"}:
        honorarium <b>${zl0(r.honor)}</b> · noclegi <b>${zl0(r.noc)}</b> · wyżywienie <b>${zl0(r.jedzenie)}</b> · inne <b>${zl0(r.inneZl)}</b>
        = <b class="kl-total">${zl0(r.total)}</b>
        ${changedK ? `<button type="button" class="btn-link" data-del-k="${i}">usuń</button>` : `<span class="kl-tag">założenie z budżetu</span>`}</p>
    </div>`).join("");

  const listSum = kRows.reduce((a, r) => a + (r.total || 0), 0);
  const kadraNote = changedK
    ? `Kadra liczy się teraz z tej listy: <b>${zl0(D.kadraTotal)}</b>. Założenie z budżetu wynosiło ${zl0(D.kadraBefore)}.`
    : `Poniżej rozbicie założenia z budżetu (${zl0(D.kadraBefore)}${Math.abs(listSum - D.kadraBefore) > 1 ? `; przy obecnych decyzjach budżet liczy ${zl0(D.kadraBefore)}, a rozbicie ${zl0(listSum)}` : ""}). Dopóki niczego nie zmienisz, koszt się nie rusza. Zmiana dowolnego pola przełącza kadrę na tę listę.`;

  const R = rates(model);
  const contacts = kRows.filter((r) => r.awaryjny && (r.telefon || r.email));
  const sign = deltaPerOs > 0.5 ? "+" : "";
  root.innerHTML = `
    <div class="kl-summary">
      <div><span class="kl-big">${zl0(cost.total)}</span><span class="muted">na płacącego (${cost.payers} os.)</span></div>
      <div><span class="kl-big">${zl0(cost.grandGroup)}</span><span class="muted">cały wyjazd</span></div>
      <div><span class="kl-big ${deltaPerOs > 0.5 ? "up" : deltaPerOs < -0.5 ? "down" : ""}">${Math.abs(deltaPerOs) < 0.5 ? "0 zł" : sign + zl0(deltaPerOs)}</span><span class="muted">tyle zmieniają wpisy z tej zakładki (na płacącego)</span></div>
    </div>

    <div class="kl-rates">
      <b>Kursy walut</b> <span class="muted small">wpisy z tej zakładki przeliczają się na złotówki i wchodzą do budżetu (pozostałe pozycje budżetu są już w zł)</span>
      ${["JPY", "KRW", "USD", "EUR"].map((c) => `<label>1 ${SYM[c]} =<input data-rate="${c}" type="number" min="0" step="any" value="${R[c]}"> zł${(dated.kursy || {})[c] ? ` <button type="button" class="btn-link" data-rate-reset="${c}">z budżetu</button>` : ""}</label>`).join("")}
    </div>

    <h3>Hotele według nocy</h3>
    <p class="muted small">Tabela startuje od założeń z budżetu. Zmień cenę, hotel albo daty w dowolnym wierszu, a ta zmiana od razu przeliczy koszt; noce, których nie ruszasz, dalej liczą się z budżetu. Cenę wpisujesz w walucie hotelu (zł, ¥, ₩, $, €), a strona przelicza ją na złotówki po kursach powyżej. Kolumna „zł/os/noc” liczy już cenę pokoju lub grupy na jedną osobę (${n} os.).</p>
    <div class="table-scroll"><table class="sheet-table kl-table">
      <thead><tr><th>Od nocy</th><th>Do nocy</th><th>Hotel</th><th>Cena</th><th>Waluta</th><th>Za co</th><th>Uwagi</th><th>zł/os/noc</th><th>Noce</th><th>Razem (grupa)</th><th></th></tr></thead>
      <tbody>${hotelRows || `<tr><td colspan="11" class="muted">Brak wpisów. Dodaj pierwszy hotel.</td></tr>`}</tbody>
    </table></div>
    <p><button type="button" class="btn btn-gold" data-add-h>+ Dodaj hotel</button></p>
    <details class="kl-nights"><summary>Podgląd wszystkich nocy: skąd bierze się cena</summary>
      <div class="table-scroll"><table class="sheet-table compact"><thead><tr><th>Noc</th><th>Nocleg w planie</th><th>Źródło ceny</th><th>zł/os</th></tr></thead><tbody>${nightRows}</tbody></table></div>
      <p class="muted small">Noce 6–9.08 są w pakiecie ŚDM, a 11/12.08 na promie, więc budżet noclegów ich nie liczy. Wpis hotelu na te noce doliczy się jako osobna pozycja.</p>
    </details>

    <h3>Przewodnicy i kadra według dni</h3>
    <p class="muted small">${kadraNote} Przy pobycie dłuższym niż jeden dzień osoba potrzebuje noclegów (domyślnie o jeden mniej niż dni) i wyżywienia (domyślnie ${String(Number(model.wyzywienie_kadry_dzien) || 112.5).replace(".", ",")} zł dziennie, jak dla grupy). Honorarium, dojazdy i inne koszty wpisujesz z palca.</p>
    ${kadraCards || ""}
    <p><button type="button" class="btn btn-gold" data-add-k>+ Dodaj osobę</button>
${changedK ? ` <button type="button" class="btn-link" data-reset-k>wróć do założenia z budżetu</button>` : ""}</p>

    <div class="kl-contacts">
      <h3>Kontakty awaryjne dla jadących</h3>
      ${contacts.length ? `<ul>${contacts.map((r) => `<li><b>${escapeHtml(r.osoba || "")}</b>${r.rola ? ", " + escapeHtml(r.rola) : ""}: ${escapeHtml(r.telefon || "")}${r.email ? " · " + escapeHtml(r.email) : ""} <span class="muted">(${dm(r.od)}–${dm(r.do)})</span></li>`).join("")}</ul>` : `<p class="muted small">Nikt nie jest jeszcze zaznaczony. Zaznacz „pokaż jadącym jako kontakt awaryjny” przy osobie z telefonem.</p>`}
      <p class="muted small">Te numery trafią na kartę awaryjną na stronie jadących dopiero po przesłaniu pliku z wpisami i wgraniu paczki. Strona jadących jest publiczna, więc zaznaczaj tylko osoby, które się na to zgodziły.</p>
    </div>

    <div class="kl-io">
      <p class="muted small">Wpisy zapisują się tylko w tej przeglądarce. Żeby przekazać je komuś (albo do strony dla wszystkich), pobierz plik i wyślij.</p>
      <button type="button" class="btn" data-export>Pobierz plik z wpisami</button>
      <label class="btn">Wczytaj plik<input type="file" accept="application/json,.json" data-import hidden></label>
      <button type="button" class="btn" data-clear>Przywróć wszystkie założenia z budżetu</button>
    </div>`;

  const save = (next) => onChange(next);
  root.querySelectorAll("[data-rate]").forEach((el) => el.addEventListener("change", () => {
    const d = JSON.parse(JSON.stringify(dated)); d.kursy = { ...(d.kursy || {}) };
    if (el.value === "" || !(Number(el.value) > 0)) delete d.kursy[el.dataset.rate]; else d.kursy[el.dataset.rate] = Number(el.value);
    save(d);
  }));
  root.querySelectorAll("[data-rate-reset]").forEach((b) => b.addEventListener("click", () => {
    const d = JSON.parse(JSON.stringify(dated)); d.kursy = { ...(d.kursy || {}) }; delete d.kursy[b.dataset.rateReset]; save(d);
  }));
  const cur = () => JSON.parse(JSON.stringify(dated));

  root.querySelectorAll("[data-h] [data-f]").forEach((el) => el.addEventListener("change", () => {
    const d = cur(); const i = Number(el.closest("[data-h]").dataset.h); const f = el.dataset.f;
    d.hotele[i][f] = el.type === "number" ? (el.value === "" ? "" : Number(el.value)) : el.value;
    if (f === "od" && d.hotele[i].do < d.hotele[i].od) d.hotele[i].do = d.hotele[i].od;
    if (f === "do" && d.hotele[i].do < d.hotele[i].od) d.hotele[i].od = d.hotele[i].do;
    save(d);
  }));
  root.querySelectorAll("[data-hz] [data-f]").forEach((el) => el.addEventListener("change", () => {
    const d = cur(); const a = { ...assumed[Number(el.closest("[data-hz]").dataset.hz)] }; delete a._zal; const f = el.dataset.f;
    a[f] = el.type === "number" ? (el.value === "" ? "" : Number(el.value)) : el.value;
    if (a.do < a.od) { if (f === "od") a.do = a.od; else a.od = a.do; }
    d.hotele.push(a); save(d);
  }));
  root.querySelectorAll("[data-k] [data-f]").forEach((el) => el.addEventListener("change", () => {
    const d = cur(); if (!d.kadra.length) d.kadra = JSON.parse(JSON.stringify(seeds));
    const i = Number(el.closest("[data-k]").dataset.k); const f = el.dataset.f;
    d.kadra[i][f] = el.type === "checkbox" ? el.checked : el.type === "number" ? (el.value === "" ? "" : Number(el.value)) : el.value;
    if (f === "od" && d.kadra[i].do < d.kadra[i].od) d.kadra[i].do = d.kadra[i].od;
    if (f === "do" && d.kadra[i].do < d.kadra[i].od) d.kadra[i].od = d.kadra[i].do;
    save(d);
  }));
  root.querySelectorAll("[data-del-h]").forEach((b) => b.addEventListener("click", () => { const d = cur(); d.hotele.splice(Number(b.dataset.delH), 1); save(d); }));
  root.querySelectorAll("[data-del-k]").forEach((b) => b.addEventListener("click", () => { const d = cur(); d.kadra.splice(Number(b.dataset.delK), 1); save(d); }));
  root.querySelector("[data-add-h]").addEventListener("click", () => {
    const d = cur(); const last = d.hotele[d.hotele.length - 1];
    const start = last ? NIGHTS[Math.min(NIGHTS.length - 1, NIGHTS.indexOf(last.do) + 1)] : NIGHTS[0];
    d.hotele.push({ od: start, do: start, nazwa: "", kwota: "", waluta: "JPY", jednostka: "os_noc", uwagi: "" }); save(d);
  });
  root.querySelector("[data-add-k]").addEventListener("click", () => {
    const d = cur(); if (!d.kadra.length) d.kadra = JSON.parse(JSON.stringify(seeds)); d.kadra.push({ osoba: "", rola: "przewodnik", od: "2027-08-03", do: "2027-08-05", honorarium: "", waluta: "JPY", honorarium_typ: "dzien", nocleg: "jak_grupa", noce: "", wyzywienie: "", inne: "", waluta_inne: "JPY" }); save(d);
  });
  const rk = root.querySelector("[data-reset-k]");
  if (rk) rk.addEventListener("click", () => { const d = cur(); d.kadra = []; save(d); });
  root.querySelector("[data-export]").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify({ typ: "sdm2027-kalendarz", zapisano: new Date().toISOString(), ...dated }, null, 2)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "hotele-i-kadra.json"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });
  root.querySelector("[data-import]").addEventListener("change", async (e) => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    try { const j = JSON.parse(await f.text()); save({ hotele: j.hotele || [], kadra: j.kadra || [], kadra_zastepuje: j.kadra_zastepuje !== false, kursy: j.kursy || {} }); }
    catch (_) { alert("To nie jest plik z wpisami hoteli i kadry."); }
  });
  root.querySelector("[data-clear]").addEventListener("click", () => {
    if (confirm("Przywrócić wszystkie założenia z budżetu? Twoje zmiany w hotelach i kadrze znikną z tej przeglądarki.")) save({ hotele: [], kadra: [], kadra_zastepuje: true });
  });
}
