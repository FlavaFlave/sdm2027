// Karta uczestnika do złożenia: kartka A4 składana na cztery (4 panele A6).
// Okładka i środek są dla osoby postronnej (policja, lekarz, hotel): 4 języki.
// Tył jest dla uczestnika: po polsku numery alarmowe, ambasady, ubezpieczenie, co robić gdy się zgubisz, a noclegi z adresami w lokalnym języku.
//
// Układ do druku (A4 pionowo, jednostronnie):
//   górny wiersz: TYŁ | OKŁADKA   (obrócone o 180°)
//   dolny wiersz: ŚRODEK L | ŚRODEK P
// Składanie: 1) zegnij poziomo, górna połowa do tyłu (nadruk na zewnątrz), 2) zegnij pionowo tak, żeby środek był w środku.

const KJ = ["pl", "en", "ko", "ja"];
const L = {
  pielgrzym: ["Pielgrzym", "Pilgrim", "순례자", "巡礼者"],
  zPolski: ["z Polski", "from Poland", "폴란드", "ポーランド"],
  pomoc: ["Jeśli potrzebuję pomocy, proszę zadzwonić:", "If I need help, please call:", "도움이 필요하면 전화해 주세요:", "助けが必要な時は、お電話ください:"],
  oMnie: ["O mnie", "About me", "본인 정보", "本人について"],
  kontakty: ["Kontakty", "Contacts", "연락처", "連絡先"],
  noclegi: ["Noclegi", "Where we stay", "숙소", "宿泊先"],
  intro: [
    "Jestem uczestnikiem katolickiej pielgrzymki z Polski na ŚDM Seul 2027 (1–21.08.2027). Jeśli potrzebuję pomocy, proszę zadzwonić do opiekuna grupy lub organizatorów podanych obok.",
    "I am a member of a Catholic pilgrimage group from Poland at World Youth Day Seoul 2027 (1–21 Aug 2027). If I need help, please call my group leader or the organisers listed here.",
    "저는 2027 서울 세계청년대회(2027년 8월 1–21일)에 참가하는 폴란드 가톨릭 순례단의 일원입니다. 도움이 필요하면 여기에 적힌 그룹 인솔자나 주최자에게 전화해 주십시오.",
    "私は、2027年ソウル・ワールドユースデー（2027年8月1日〜21日）に参加するポーランドのカトリック巡礼団の一員です。助けが必要な場合は、ここに記載されたグループリーダーまたは主催者にお電話ください。",
  ],
};

const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const ml = (arr, cls = "") => `<span class="kp-ml ${cls}">${arr.map((t, i) => `<span lang="${KJ[i]}">${esc(t)}</span>`).join("")}</span>`;
const dmy = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ""); return m ? `${Number(m[3])}.${Number(m[2])}` : esc(iso); };
const miss = `<span class="kp-miss">—</span>`;
const v = (x) => (x ? esc(x) : miss);

function front(K, foto) {
  const o = K.osoba, T = K.i18n;
  const who = o.opiekun && o.opiekun.tel ? o.opiekun : K.kontakty[0] || null;
  return `<section class="kp-p kp-front">
    <div class="kp-band">${ml(L.pielgrzym, "kp-big")}<span class="kp-ev">World Youth Day · Seoul 2027</span></div>
    <div class="kp-fr">
      <div class="kp-foto">${foto ? `<img src="${foto}" alt="">` : `<span class="kp-miss">foto</span>`}</div>
      <div><p class="kp-name">${esc(o.imie)}</p><p class="kp-sub">${ml(L.zPolski)}</p>${o.niepelnoletni ? `<p class="kp-minor">${ml(T.maloletni)}</p>` : ""}</div>
    </div>
    <div class="kp-help"><p class="kp-lab">${L.pomoc.map((t, i) => `<span lang="${KJ[i]}">${esc(t)}</span>`).join("")}</p>
      ${who ? `<p class="kp-who">${esc(who.kto)}${who.rola ? `<br>${ml(who.rola, "kp-in")}` : ""}</p><p class="kp-tel">${esc(who.tel)}</p>` : `<p class="kp-miss">Telefon opiekuna pojawi się przed wyjazdem.</p>`}
    </div>
    <p class="kp-id">${esc(o.id)}</p>
  </section>`;
}

function insideL(K) {
  const o = K.osoba, T = K.i18n;
  const rows = [
    ["dataUr", v(o.dataUr)], ["obyw", v(o.obywatelstwo)],
    ["paszport", `${v(o.paszportNr)}${o.paszportDo ? ` <span class="${o.paszportWymiana ? "kp-red" : ""}">→ ${esc(o.paszportDo)}</span>` : ""}`],
    ["jezyki", esc(o.jezyki.map((j) => `${j[1]} / ${j[3]} / ${j[2]}`).join(", "))],
    ["zdrowie", o.zdrowie ? `<b class="kp-hl">${esc(o.zdrowie)}</b>` : miss],
    ["grupa", v([o.grupa, o.parafia].filter(Boolean).join(" · "))],
  ];
  return `<section class="kp-p kp-inL">
    <h3>${ml(L.oMnie)}</h3>
    <div class="kp-intro">${L.intro.map((t, i) => `<p lang="${KJ[i]}">${esc(t)}</p>`).join("")}</div>
    <table class="kp-tab">${rows.map(([k, val]) => `<tr><th>${ml(T[k])}</th><td>${val}</td></tr>`).join("")}</table>
  </section>`;
}

function insideR(K) {
  const o = K.osoba, T = K.i18n;
  const item = (kto, rola, tel) => `<li><span class="kp-r">${rola ? ml(rola) : ""}</span><b>${esc(kto)}</b><span class="kp-t">${esc(tel || "—")}</span></li>`;
  const list = [];
  if (o.opiekun) list.push(item(o.opiekun.kto, o.opiekun.rola, o.opiekun.tel));
  K.kontakty.forEach((k) => list.push(item(k.kto, k.rola, k.tel)));
  const pl = [];
  if (o.rodzic) pl.push(item(o.rodzic.kto, T.rodzic, o.rodzic.tel));
  if (o.alarm) pl.push(`<li><span class="kp-r">${ml(T.alarm)}</span><b>${esc(o.alarm)}</b></li>`);
  return `<section class="kp-p kp-inR">
    <h3>${ml(L.kontakty)}</h3>
    <ul class="kp-ct">${list.length ? list.join("") : `<li class="kp-miss">Telefony kadry pojawią się przed wyjazdem. / Staff phones will be added before departure.</li>`}</ul>
    ${pl.length ? `<h4>${ml(["W Polsce", "In Poland (+48)", "폴란드 연락처", "ポーランドの連絡先"])}</h4><ul class="kp-ct">${pl.join("")}</ul>` : ""}
    <p class="kp-tel-o">${esc(o.telefon ? "☎ " + o.telefon : "")} <span class="kp-in">${o.telefon ? ml(T.telefon) : ""}</span></p>
  </section>`;
}

function back(K) {
  const nocl = K.noclegi || [];
  return `<section class="kp-p kp-back">
    <h3>${ml(L.noclegi)}</h3>
    ${nocl.length ? `<ul class="kp-noc">${nocl.map((n) => `<li><span class="kp-d">${dmy(n.od)}${n.do && n.do !== n.od ? "–" + dmy(n.do) : ""}</span><b>${esc(n.nazwa)}</b>${n.adres ? `<br><span class="kp-addr">${esc(n.adres)}</span>` : ""}${n.tel ? ` · ${esc(n.tel)}` : ""}</li>`).join("")}</ul>` : `<p class="kp-miss small">Noclegi dopiszemy, gdy będą potwierdzone.</p>`}
    <div class="kp-dla">
      <h4>Gdy się zgubisz</h4>
      <ol><li>Zostań tam, gdzie jesteś. Nie szukaj grupy na własną rękę.</li><li>Zadzwoń do opiekuna grupy (okładka).</li><li>Pokaż tę kartę policji albo obsłudze: środek jest po angielsku, japońsku i koreańsku.</li></ol>
      <h4>Numery alarmowe</h4>
      <p><b>Japonia:</b> policja 110 · pogotowie i straż 119<br><b>Korea:</b> policja 112 · pogotowie i straż 119</p>
      <p>${(K.infolinie || []).map((x) => `<b>${esc(x.kraj)}:</b> ${esc(x.nazwa)} ${esc(x.tel)}`).join("<br>")}</p>
      <h4>Ambasady RP</h4>
      <p>${K.ambasady.map((a) => `<b>${esc(a.gdzie[0])}:</b> ${esc(a.tel)} · dyżur 24 h ${esc(a.dyzur)}`).join("<br>")}</p>
      ${(K.polisy || []).length ? `<h4>Ubezpieczenie</h4><p>${K.polisy.map((x) => `${esc(x.nazwa)}${x.numer ? ", polisa " + esc(x.numer) : ""}${x.tel ? `<br>assistance 24 h: <b>${esc(x.tel)}</b>` : ""}`).join("<br>")}</p>` : ""}
    </div>
  </section>`;
}

export function kartaSheet(K, foto, mode = "a4") {
  // kolejność w DOM = kolejność czytania; układ robi CSS: .kp-a4 (zwykła kartka) albo .kp-fold (do złożenia na cztery)
  return `<div class="kp-sheet ${mode === "fold" ? "kp-fold" : "kp-a4"}">${front(K, foto)}${insideL(K)}${insideR(K)}${back(K)}</div>`;
}

function loadScript(src) {
  return new Promise((res, rej) => { if (document.querySelector(`script[src="${src}"]`)) return res(); const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = () => rej(new Error("nie wczytano biblioteki PDF")); document.head.appendChild(s); });
}

async function makePdf(items, mode, name, progress) {
  await loadScript("https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js");
  await loadScript("https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js");
  const pdf = new window.jspdf.jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  if (document.fonts && document.fonts.ready) await document.fonts.ready;
  for (let i = 0; i < items.length; i++) {
    if (progress) progress(i + 1, items.length);
    const host = document.createElement("div");
    host.className = "kp-pdfhost";
    host.innerHTML = kartaSheet(items[i].K, items[i].foto, mode);
    document.body.appendChild(host);
    try {
      await Promise.all([...host.querySelectorAll("img")].map((im) => (im.complete ? 0 : new Promise((r) => { im.onload = im.onerror = r; }))));
      const canvas = await window.html2canvas(host.firstElementChild, { scale: items.length > 20 ? 1.8 : 2.5, backgroundColor: "#ffffff", useCORS: true });
      if (i) pdf.addPage();
      pdf.addImage(canvas.toDataURL("image/jpeg", 0.88), "JPEG", 0, 0, 210, 297);
    } finally { host.remove(); }
  }
  pdf.save(name);
}

// items: [{ K, foto }]. Jedna osoba albo wiele (druk zbiorczy dla organizatorów).
export function openKartyView(items, opts = {}) {
  let mode = opts.mode || "a4";
  const many = items.length > 1;
  const ov = document.createElement("div");
  ov.className = "kp-ov"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "Karta uczestnika");
  const paint = () => {
    ov.innerHTML = `<div class="kp-bar"><b>${many ? `Karty uczestników (${items.length})` : "Karta uczestnika"}</b>
        <span class="kp-mode" role="group" aria-label="Wersja karty">
          <button type="button" class="pt-chip${mode === "a4" ? " on" : ""}" data-mode="a4" aria-pressed="${mode === "a4"}">Zwykła A4</button>
          <button type="button" class="pt-chip${mode === "fold" ? " on" : ""}" data-mode="fold" aria-pressed="${mode === "fold"}">Wersja wyjazdowa (do złożenia)</button>
        </span><span class="kp-sp"></span>
        <button type="button" class="pg-btn" data-kpdf>Pobierz PDF</button>
        <button type="button" class="pt-chip" data-kprint>Drukuj</button>
        <button type="button" class="pt-chip" data-kclose>Zamknij</button></div>
      <div class="kp-note small">${mode === "a4"
        ? `<p><b>Zwykła A4</b> do przeczytania i sprawdzenia. Okładka i środek są dla policji, lekarza, hotelu (polski, angielski, koreański, japoński), ostatnia część jest dla uczestnika.</p>`
        : `<p><b>Wersja wyjazdowa:</b> A4 jednostronnie, skala 100%. Złóż na pół poziomo (górna połowa do tyłu), potem na pół pionowo, okładką ze zdjęciem na wierzch. Wychodzi pocztówka A6. Górny rząd jest celowo do góry nogami.</p>`}
        ${opts.note ? `<p>${opts.note}</p>` : ""}<p class="muted">Teksty koreańskie i japońskie przejrzy przed wyjazdem osoba znająca język.</p><p class="muted" data-kprog></p></div>
      <div class="kp-stage">${items.map((x) => kartaSheet(x.K, x.foto, mode)).join("")}</div>`;
    ov.querySelectorAll("[data-mode]").forEach((b) => b.addEventListener("click", () => { mode = b.dataset.mode; paint(); }));
    ov.querySelector("[data-kclose]").addEventListener("click", close);
    ov.querySelector("[data-kprint]").addEventListener("click", () => window.print());
    const pb = ov.querySelector("[data-kpdf]"), prog = ov.querySelector("[data-kprog]");
    pb.addEventListener("click", async () => {
      const t = pb.textContent; pb.disabled = true; pb.textContent = "Przygotowuję PDF…";
      const nm = many ? `Karty uczestnikow ${opts.title || ""} ${mode === "fold" ? "do zlozenia" : "A4"}.pdf` : `Karta uczestnika ${items[0].K.osoba.id} ${items[0].K.osoba.imie}${mode === "fold" ? " do zlozenia" : ""}.pdf`;
      try { await makePdf(items, mode, nm.replace(/\s+/g, " "), (i, n) => { if (many) prog.textContent = `PDF: ${i} z ${n}…`; }); prog.textContent = ""; }
      catch (e) { alert("Nie udało się zrobić PDF: " + e.message + ". Użyj „Drukuj” i wybierz „Zapisz jako PDF”."); }
      pb.disabled = false; pb.textContent = t;
    });
  };
  const close = () => { ov.remove(); document.body.classList.remove("kp-open"); document.removeEventListener("keydown", onKey); if (opts.returnFocus) opts.returnFocus.focus(); };
  const onKey = (e) => { if (e.key === "Escape") close(); };
  document.addEventListener("keydown", onKey);
  document.body.appendChild(ov); document.body.classList.add("kp-open");
  paint();
  ov.querySelector("[data-kclose]").focus();
}

export function openKartaView(K, foto, opts = {}) { openKartyView([{ K, foto }], opts); }
