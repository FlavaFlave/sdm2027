// Zakładka „Śpiewanki” w portalu jadących: mapa i lista parafii, wyszukiwarka, kto się kontaktuje, propozycje terminów.
// Dane wspólne ze stroną organizatorów (arkusz „ŚDM 2027 — Zbiórka”, przez Portal.gs).
// Jadący nie widzą kwot, tacy, darczyńców ani obecności.
import { escapeHtml } from "./util.js";

const STATUS_COLOR = { kandydat: "#4a6a8f", "do zapytania": "#5d6d88", zapytana: "#c6a15b", zgoda: "#2f7d4f", odmowa: "#a3303a", "po wydarzeniu": "#1f4e79" };
const HOME = { nazwa: "Parafia św. Zygmunta (baza grupy)", lat: 52.279486, lng: 20.946477 };
const DOW = ["niedz.", "pon.", "wt.", "śr.", "czw.", "pt.", "sob."];
const hasNdn = (v) => { const s = String(v || "").trim().toLowerCase(); return !!s && !/^(nie|brak|0|-|—)$/.test(s); };
const plDate = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ""); if (!m) return iso || ""; const d = new Date(`${m[1]}-${m[2]}-${m[3]}T12:00:00`); return `${DOW[d.getDay()]} ${Number(m[3])}.${m[2]}.${m[1]}`; };
const todayIso = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

const S = { anon: false, root: null, call: null, t: "", base: null, data: null, f: { q: "", diec: "", status: "", tryb: "", sort: "ranking" }, limit: 40, map: null, layer: null, fitted: false, open: null };

function loadLeaflet() {
  if (window.L) return Promise.resolve();
  return new Promise((res, rej) => {
    const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"; document.head.appendChild(css);
    const s = document.createElement("script"); s.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"; s.onload = res; s.onerror = () => rej(new Error("mapa się nie wczytała")); document.head.appendChild(s);
  });
}

function parafie() {
  const ov = (S.data && S.data.parafie) || {};
  const list = S.base.map((b) => {
    const o = ov[b.id] || {};
    const ndn = hasNdn(o.ndn);
    return { id: b.id, nazwa: b.nazwa, miejscowosc: b.miejscowosc, dekanat: b.dekanat, diecezja: b.diecezja, adres: b.adres, lat: b.lat, lng: b.lng,
      odl: b.odl_km, msze: b.msze, proboszcz: b.proboszcz || "", tel: b.tel || "", email: b.email || "", www: b.www || "", potencjal: b.potencjal,
      status: o.status || "kandydat", zgl: o.zgl || [], ndn, rank: Math.min(10, (b.rank_wsp || 0) + (ndn ? 3 : 0)) };
  });
  const baseIds = new Set(S.base.map((b) => b.id));
  Object.entries(ov).filter(([id]) => !baseIds.has(id)).forEach(([id, o]) => list.push({ id, nazwa: o.nazwa || id, miejscowosc: o.miejscowosc || "", diecezja: "inna", status: o.status || "kandydat", zgl: o.zgl || [], ndn: hasNdn(o.ndn), rank: 0, extra: true }));
  return list;
}
function eventsBy() {
  const m = {};
  ((S.data && S.data.wydarzenia) || []).forEach((w) => { if (w.parafiaId) (m[w.parafiaId] = m[w.parafiaId] || []).push(w); });
  return m;
}
function filtered(all) {
  const f = S.f, q = f.q.trim().toLowerCase();
  return all.filter((p) => (!f.diec || p.diecezja === f.diec) && (!f.status || p.status === f.status)
    && (f.tryb !== "wolne" || !p.zgl.length) && (f.tryb !== "moje" || p.zgl.some((z) => z.ja)) && (f.tryb !== "kontakt" || p.zgl.length)
    && (!q || [p.nazwa, p.miejscowosc, p.dekanat, p.adres, p.proboszcz].join(" ").toLowerCase().includes(q)))
    .sort((a, b) => S.f.sort === "odl" ? (a.odl ?? 999) - (b.odl ?? 999) : S.f.sort === "potencjal" ? (b.potencjal || 0) - (a.potencjal || 0) || b.rank - a.rank : b.rank - a.rank || (b.potencjal || 0) - (a.potencjal || 0));
}

function zglHtml(p) {
  if (S.anon) return "";
  if (!p.zgl.length) return `<span class="muted small">nikt jeszcze się nie zgłosił</span>`;
  const R = S.data.rodzaje || {};
  return p.zgl.map((z) => `<span class="sp-zgl${z.ja ? " ja" : ""}"><b>${escapeHtml(z.kto)}${z.ja ? " (Ty)" : ""}</b>: ${escapeHtml(R[z.rodzaj] || z.rodzaj)}${z.notatka ? ` <i>(${escapeHtml(z.notatka)})</i>` : ""}</span>`).join("");
}
function actionsHtml(p, sel) {
  if (S.anon) return p.lat ? `<p class="sp-btns"><a class="sp-chip" href="https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}" target="_blank" rel="noopener">Dojazd</a></p>` : "";
  const mine = p.zgl.find((z) => z.ja);
  const R = S.data.rodzaje || {};
  if (S.open && S.open.id === p.id && !!S.open.sel === !!sel) {
    if (S.open.kind === "plan") return `<div class="sp-form" data-form="plan">
      <label>Data <input type="date" data-f="data" min="${todayIso()}" required></label>
      <label>Godzina Mszy <input type="time" data-f="godzina"></label>
      <label>Rodzaj <select data-f="typ">${(S.data.typy || []).map((t) => `<option>${escapeHtml(t)}</option>`).join("")}</select></label>
      <label class="wide">Uwagi dla organizatorów <input type="text" data-f="notatka" maxlength="300" placeholder="np. proboszcz zgodził się wstępnie, 11:30 suma"></label>
      <p class="sp-btns"><button type="button" class="sp-btn" data-go="plan" data-id="${escapeHtml(p.id)}">Zaproponuj termin</button> <button type="button" class="sp-link" data-cancel>anuluj</button></p>
      <p class="muted small">Termin trafi do kalendarza śpiewanek jako „planowane”. Potwierdza go organizator.</p></div>`;
    return `<div class="sp-form" data-form="zglos">
      <fieldset class="wide"><legend>Co możesz zrobić?</legend>${Object.entries(R).map(([k, v], i) => `<label class="sp-check"><input type="radio" name="sp-r" value="${k}"${(mine ? mine.rodzaj === k : i === 0) ? " checked" : ""}> <span>${escapeHtml(v)}</span></label>`).join("")}</fieldset>
      <label class="wide">Krótka notatka <input type="text" data-f="notatka" maxlength="300" value="${escapeHtml(mine ? mine.notatka : "")}" placeholder="np. znam proboszcza z oazy, zadzwonię po świętach"></label>
      <p class="sp-btns"><button type="button" class="sp-btn" data-go="zglos" data-id="${escapeHtml(p.id)}">Zapisz</button> <button type="button" class="sp-link" data-cancel>anuluj</button></p></div>`;
  }
  return `<p class="sp-btns">${mine
    ? `<button type="button" class="sp-chip" data-open="zglos" data-id="${escapeHtml(p.id)}">Zmień mój wpis</button> <button type="button" class="sp-chip" data-go="wypisz" data-id="${escapeHtml(p.id)}">Wypisz mnie</button>`
    : `<button type="button" class="sp-btn" data-open="zglos" data-id="${escapeHtml(p.id)}">Pomogę z tą parafią</button>`}
    <button type="button" class="sp-chip" data-open="plan" data-id="${escapeHtml(p.id)}">Zaproponuj termin</button>
    ${p.lat ? `<a class="sp-chip" href="https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}" target="_blank" rel="noopener">Dojazd</a>` : ""}</p>`;
}
function cardHtml(p, evs, sel) {
  return `<article class="sp-card${sel ? " sp-card-sel" : ""}" data-pid="${escapeHtml(p.id)}"${sel ? "" : ` id="sp-${escapeHtml(p.id)}"`}>
    ${sel ? `<button type="button" class="sp-x" data-unsel aria-label="Zamknij wybraną parafię">×</button>` : ""}
    <div class="sp-head"><span class="sp-rank" title="ranking 1–10">${p.rank || "·"}</span>
      <div><b>${escapeHtml(p.nazwa)}</b>${p.ndn ? ` <span class="sp-tag">wspólnoty NDN</span>` : ""}<br><span class="muted small">${escapeHtml([p.miejscowosc, p.dekanat ? "dek. " + p.dekanat : "", p.odl != null ? String(p.odl).replace(".", ",") + " km od św. Zygmunta" : ""].filter(Boolean).join(" · "))}</span></div>
      <span class="sp-status" style="background:${STATUS_COLOR[p.status] || "#8a94a6"}">${escapeHtml(p.status)}</span></div>
    <p class="small">${p.proboszcz ? `Proboszcz: ${escapeHtml(p.proboszcz)} · ` : ""}${p.tel ? `☎ <a href="tel:${escapeHtml(p.tel.replace(/[^\d+]/g, ""))}">${escapeHtml(p.tel)}</a>` : ""}${p.email ? ` · <a href="mailto:${escapeHtml(p.email)}">${escapeHtml(p.email)}</a>` : ""}${p.www ? ` · <a href="${escapeHtml(p.www)}" target="_blank" rel="noopener">strona</a>` : ""}</p>
    ${p.msze ? `<p class="small muted">Msze niedzielne: ${escapeHtml(p.msze)}</p>` : ""}
    ${evs && evs.length ? `<p class="small"><b>Terminy:</b> ${evs.map((w) => `${escapeHtml(plDate(w.data))}${w.godzina ? " " + escapeHtml(w.godzina) : ""} (${escapeHtml(w.status)})`).join(", ")}</p>` : ""}
    <div class="sp-zgls">${zglHtml(p)}</div>
    ${actionsHtml(p, sel)}
  </article>`;
}

function drawMap(list, evMap) {
  const el = S.root.querySelector("#sp-map");
  if (!el || !window.L) return;
  if (!S.map) {
    S.map = L.map(el, { scrollWheelZoom: true, zoomSnap: 0.5 }).setView([52.23, 21.01], 10);
    L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}", { maxZoom: 16, attribution: "Tiles &copy; Esri" }).addTo(S.map);
    L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}", { maxZoom: 16, pane: "overlayPane" }).addTo(S.map);
    L.marker([HOME.lat, HOME.lng], { icon: L.divIcon({ className: "pin2", html: `<span class="zb-home">★</span>`, iconSize: [26, 26], iconAnchor: [13, 13] }), zIndexOffset: 2000 }).bindTooltip(HOME.nazwa).addTo(S.map);
  } else { S.root.querySelector("#sp-map").replaceWith(S.map.getContainer()); S.map.invalidateSize(); }
  if (S.layer) S.map.removeLayer(S.layer);
  S.layer = L.featureGroup();
  list.filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng)).forEach((p) => {
    const evs = evMap[p.id], taken = p.zgl.length > 0;
    const bg = p.status === "kandydat" ? (taken ? "#c6a15b" : p.rank >= 7 ? "#1f4e79" : p.rank >= 5 ? "#4a6a8f" : "#8a94a6") : STATUS_COLOR[p.status] || "#8a94a6";
    const size = 18 + Math.round((p.potencjal || 30) / 100 * 10);
    const isSel = S.sel === p.id;
    L.marker([p.lat, p.lng], { icon: L.divIcon({ className: "pin2", html: `<span class="zb-pin${evs ? " has-ev" : ""}${isSel ? " is-sel" : ""}" style="background:${bg};width:${size}px;height:${size}px">${p.rank}</span>`, iconSize: [size, size], iconAnchor: [size / 2, size / 2] }), zIndexOffset: isSel ? 5000 : (p.rank || 0) * 10 })
      .bindTooltip(`${escapeHtml(p.nazwa)} · ${escapeHtml(p.miejscowosc || "")}${taken ? " · ktoś się kontaktuje" : ""}`)
      .on("click", () => select(p.id))
      .addTo(S.layer);
  });
  S.layer.addTo(S.map);
  const n = S.layer.getLayers().length, key = JSON.stringify(S.f);
  if (n && (S.fitted !== key)) { if (n > 150) S.map.setView([52.25, 21.0], 10); else S.map.fitBounds(S.layer.getBounds(), { padding: [20, 20], maxZoom: 13 }); S.fitted = key; }
}

// Wybór parafii na mapie: nie filtruje listy ani mapy, tylko pokazuje kartę pod mapą i wyróżnia pinezkę.
function select(id) {
  S.sel = id; S.open = null;
  drawMap(S._list || [], eventsBy());
  showSel();
}
function showSel() {
  const box = S.root.querySelector("#sp-sel");
  if (!box) return;
  const p = S.sel && parafie().find((x) => x.id === S.sel);
  box.innerHTML = p ? cardHtml(p, eventsBy()[p.id], true) : `<p class="muted small sp-hint">Kliknij pinezkę na mapie, żeby zobaczyć parafię tutaj. Mapę możesz przybliżać i przesuwać, pozostałe parafie zostają widoczne.</p>`;
  bind(box);
}

function render() {
  const d = S.data;
  if (d.off && !S.anon) { S.root.innerHTML = `<section class="sp-box"><h2>Śpiewanki</h2><p>Ta zakładka ruszy, gdy organizatorzy podłączą listę parafii. Zajrzyj tu wkrótce.</p></section>`; return; }
  const all = parafie(), list = filtered(all), evMap = eventsBy();
  const up = (d.wydarzenia || []).filter((w) => w.data >= todayIso());
  const taken = all.filter((p) => p.zgl.length).length, mine = all.filter((p) => p.zgl.some((z) => z.ja));
  const chip = (v, t) => `<button type="button" class="sp-chip${S.f.tryb === v ? " on" : ""}" data-tryb="${v}">${t}</button>`;
  const next = up[0];
  S.root.innerHTML = `<section class="sp-box">
      <div class="sp-gh"><h2>Śpiewanki</h2><button type="button" class="sp-link" data-reload>odśwież</button></div>
      ${S.stale ? `<p class="sp-login"><b>Ta przeglądarka ma zapisany Twój stary link, który już nie działa.</b> Otwórz <a href="portal.html">Moje sprawy</a> i poproś o nowy link e-mailem, albo otwórz najnowszy link z maila. Potem zgłoszenia przy parafiach zadziałają.</p>` : S.anon ? `<p class="sp-login">Żeby zapisać się przy parafii i zobaczyć, kto już się kontaktuje, wejdź raz na stronę przez <b>swój osobisty link z maila</b> (ten od Moich spraw). Potem wystarczy kliknąć „Śpiewanki”.</p>` : ""}
      ${next ? `<p class="sp-next">Najbliżej: <b>${escapeHtml(plDate(next.data))}${next.godzina ? ", " + escapeHtml(next.godzina) : ""}</b> · ${escapeHtml(next.parafia)}${next.miejscowosc ? ", " + escapeHtml(next.miejscowosc) : ""}</p>` : ""}
      <div class="sp-filt"><input type="search" placeholder="Znajdź parafię: nazwa, miejscowość, dekanat, ulica, proboszcz" value="${escapeHtml(S.f.q)}" data-q>
        <div>${chip("", "Wszystkie")}${S.anon ? "" : chip("wolne", "Nikt się nie zgłosił") + chip("kontakt", "Ktoś się kontaktuje") + chip("moje", "Moje")}
          <select data-diec><option value="">obie diecezje</option><option value="warszawska"${S.f.diec === "warszawska" ? " selected" : ""}>warszawska</option><option value="warszawsko-praska"${S.f.diec === "warszawsko-praska" ? " selected" : ""}>warszawsko-praska</option></select>
          <select data-sort><option value="ranking">najwyższy ranking</option><option value="odl"${S.f.sort === "odl" ? " selected" : ""}>najbliżej św. Zygmunta</option><option value="potencjal"${S.f.sort === "potencjal" ? " selected" : ""}>potencjał zbiórki</option></select></div></div>
      <div class="sp-map" id="sp-map"></div>
      <div id="sp-sel" class="sp-sel"></div>
      <p class="muted small">Pokazuję ${Math.min(list.length, S.limit)} z ${list.length}. Na mapie: złote = ktoś się kontaktuje, ★ = św. Zygmunta, obwódka = jest termin.</p>
      <div class="sp-list">${list.slice(0, S.limit).map((p) => cardHtml(p, evMap[p.id])).join("") || `<p class="muted">Nic nie pasuje do wyszukiwania.</p>`}</div>
      ${list.length > S.limit ? `<p><button type="button" class="sp-chip" data-more>Pokaż kolejne 40</button></p>` : ""}
    </section>
    <section class="sp-box">
      <h3>O co chodzi</h3>
      <p class="muted">Szukamy parafii, w których zaśpiewamy na Mszy i opowiemy o pielgrzymce. Jeśli znasz proboszcza, kogoś ze wspólnoty albo możesz zadzwonić, kliknij „Pomogę z tą parafią”. Inni zobaczą, że ktoś już się tym zajmuje. Te same dane widzą organizatorzy.</p>
      <div class="sp-sum"><div><b>${up.length}</b><span>najbliższych terminów</span></div><div><b>${taken}</b><span>parafii z kontaktem</span></div>${S.anon ? "" : `<div><b>${mine.length}</b><span>moich parafii</span></div>`}<div><b>${all.length}</b><span>parafii na liście</span></div></div>
      ${up.length ? `<h3>Kalendarz śpiewanek</h3><ul class="sp-cal">${up.slice(0, 12).map((w) => `<li><b>${escapeHtml(plDate(w.data))}${w.godzina ? ", " + escapeHtml(w.godzina) : ""}</b> · ${escapeHtml(w.parafia)}${w.miejscowosc ? ", " + escapeHtml(w.miejscowosc) : ""} <span class="muted small">${escapeHtml(w.typ)} · ${escapeHtml(w.status)}</span>${w.notatka ? `<br><span class="small">${escapeHtml(w.notatka)}</span>` : ""}</li>`).join("")}</ul>` : ""}
    </section>`;
  S._list = list;
  drawMap(list, evMap);
  bind(S.root);
  showSel();
}

function bind(R) {
  const once = (el) => { if (el.dataset.b) return false; el.dataset.b = "1"; return true; };
  const q = R.querySelector("[data-q]");
  if (q && once(q)) q.addEventListener("input", () => { S.f.q = q.value; S.limit = 40; clearTimeout(S._t); S._t = setTimeout(() => { render(); const n = S.root.querySelector("[data-q]"); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 300); });
  const dz = R.querySelector("[data-diec]"); if (dz && once(dz)) dz.addEventListener("change", (e) => { S.f.diec = e.target.value; render(); });
  const so = R.querySelector("[data-sort]"); if (so && once(so)) so.addEventListener("change", (e) => { S.f.sort = e.target.value; render(); });
  R.querySelectorAll("[data-tryb]").forEach((b) => once(b) && b.addEventListener("click", () => { S.f.tryb = b.dataset.tryb; S.limit = 40; render(); }));
  const more = R.querySelector("[data-more]"); if (more && once(more)) more.addEventListener("click", () => { S.limit += 40; render(); });
  const rl = R.querySelector("[data-reload]"); if (rl && once(rl)) rl.addEventListener("click", () => load(true));
  R.querySelectorAll("[data-unsel]").forEach((b) => once(b) && b.addEventListener("click", () => { S.sel = null; S.open = null; drawMap(S._list || [], eventsBy()); showSel(); }));
  R.querySelectorAll("[data-open]").forEach((b) => once(b) && b.addEventListener("click", () => { S.open = { id: b.dataset.id, kind: b.dataset.open, sel: !!b.closest(".sp-card-sel") }; rerenderCard(b.dataset.id); }));
  R.querySelectorAll("[data-cancel]").forEach((b) => once(b) && b.addEventListener("click", () => { const id = S.open && S.open.id; S.open = null; if (id) rerenderCard(id); }));
  R.querySelectorAll("[data-go]").forEach((b) => once(b) && b.addEventListener("click", () => act(b)));
}
function rerenderCard(id) {
  const p = parafie().find((x) => x.id === id);
  if (!p) return render();
  S.root.querySelectorAll(`.sp-card[data-pid="${CSS.escape(id)}"]`).forEach((el) => {
    el.outerHTML = cardHtml(p, eventsBy()[id], el.classList.contains("sp-card-sel"));
  });
  bind(S.root);
  const f = S.root.querySelector(".sp-form input, .sp-form select"); if (f) f.focus();
}
async function act(b) {
  const id = b.dataset.id, p = parafie().find((x) => x.id === id), card = b.closest(".sp-card");
  const val = (k) => { const el = card.querySelector(`[data-f="${k}"]`); return el ? el.value.trim() : ""; };
  const ref = { id, nazwa: p.nazwa, miejscowosc: p.miejscowosc, diecezja: p.diecezja };
  let body;
  if (b.dataset.go === "zglos") { const r = card.querySelector('input[name="sp-r"]:checked'); body = ["spiewZglos", { ...ref, rodzaj: r ? r.value : "dzwonie", notatka: val("notatka") }]; }
  else if (b.dataset.go === "plan") { if (!val("data")) { alert("Wybierz datę."); return; } body = ["spiewPlan", { ...ref, data: val("data"), godzina: val("godzina"), typ: val("typ"), notatka: val("notatka") }]; }
  else body = ["spiewWypisz", ref];
  b.disabled = true; const t = b.textContent; b.textContent = "Zapisuję…";
  try { const r = await S.call(body[0], { t: S.t, ...body[1] }); if (!r.ok) throw new Error(r.error); S.open = null; await load(true); }
  catch (e) { alert("Nie udało się: " + e.message); b.disabled = false; b.textContent = t; }
}

async function load(quiet) {
  if (!quiet) S.root.innerHTML = `<section class="sp-box"><p class="muted">Wczytuję parafie…</p></section>`;
  try {
    const [base, data] = await Promise.all([
      S.base ? Promise.resolve(S.base) : fetch("data/parafie.json", { cache: "no-cache" }).then((r) => r.json()).then((j) => j.parafie || []),
      S.t ? S.call("spiew", { t: S.t }) : Promise.resolve({ ok: true, anon: true, parafie: {}, wydarzenia: [], rodzaje: {}, typy: [] }),
    ]);
    S.base = base;
    if (!data.ok && /nieznany link/.test(data.error || "")) { S.t = ""; S.stale = true; return load(quiet); }
    if (!data.ok) throw new Error(data.error);
    S.anon = !!data.anon;
    S.data = data;
    await loadLeaflet().catch(() => {});
    render();
  } catch (e) { S.root.innerHTML = `<section class="sp-box"><p class="sp-err">Nie udało się wczytać śpiewanek: ${escapeHtml(e.message)}</p></section>`; }
}

export function mountSpiewanki(root, call, t) {
  if (S.root === root && S.data) { render(); return; }
  S.root = root; S.call = call; S.t = t;
  load();
}
